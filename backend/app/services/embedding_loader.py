"""
CUI2Vec Embedding Loader Service

This module provides efficient loading and caching of CUI2Vec medical concept embeddings
from the hybrid storage system (SQLite index + binary file).

Key features:
- LRU cache for frequently accessed embeddings (max 1000 entries)
- Lazy loading on first use
- Graceful fallback when embeddings unavailable
- Semantic similarity computation using cosine similarity
"""

import struct
import numpy as np
from pathlib import Path
from typing import Optional, List, Dict
from functools import lru_cache
from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.models.diagnostic import EmbeddingMetadata


# Constants
EMBEDDING_DIMENSION = 500
FLOAT32_SIZE = 4
BYTES_PER_EMBEDDING = EMBEDDING_DIMENSION * FLOAT32_SIZE  # 2000 bytes


class EmbeddingLoader:
    """
    Efficient loader for CUI2Vec embeddings with LRU caching
    
    Usage:
        loader = EmbeddingLoader()
        embedding = loader.load_embedding("C0001234")
        similarity = loader.compute_semantic_similarity(["C0001234", "C0005678"], "C0009876")
    """
    
    def __init__(self, binary_path: Optional[Path] = None):
        """
        Initialize embedding loader
        
        Args:
            binary_path: Path to cui2vec_embeddings.bin file. 
                        Defaults to backend/data/cui2vec_embeddings.bin
        """
        if binary_path is None:
            # Default path: backend/data/cui2vec_embeddings.bin
            backend_dir = Path(__file__).parent.parent.parent
            binary_path = backend_dir / "data" / "cui2vec_embeddings.bin"
        
        self.binary_path = binary_path
        self._binary_file = None
        self._metadata_cache: Dict[str, tuple] = {}  # CUI -> (offset, dimension)
        
    def _load_metadata_index(self, db: Session) -> Dict[str, tuple]:
        """
        Load embedding metadata index from database
        
        Returns:
            Dictionary mapping CUI -> (offset, dimension)
        """
        if self._metadata_cache:
            return self._metadata_cache
        
        metadata_records = db.query(EmbeddingMetadata).all()
        
        for record in metadata_records:
            self._metadata_cache[record.cui] = (record.offset, record.dimension)
        
        return self._metadata_cache
    
    @lru_cache(maxsize=1000)
    def load_embedding(self, cui: str) -> Optional[np.ndarray]:
        """
        Load embedding vector for a CUI with LRU caching
        
        Args:
            cui: CUI identifier (e.g., "C0001234")
            
        Returns:
            numpy array of shape (500,) or None if embedding not found
        """
        try:
            # Check if binary file exists
            if not self.binary_path.exists():
                return None
            
            # Get metadata from database
            db = SessionLocal()
            try:
                metadata_index = self._load_metadata_index(db)
                
                if cui not in metadata_index:
                    return None
                
                offset, dimension = metadata_index[cui]
                
                # Validate dimension
                if dimension != EMBEDDING_DIMENSION:
                    print(f"Warning: CUI {cui} has unexpected dimension {dimension}")
                    return None
                
                # Open binary file and seek to offset
                with open(self.binary_path, ''rb'') as f:
                    f.seek(offset)
                    
                    # Read 500 float32 values (2000 bytes)
                    bytes_data = f.read(BYTES_PER_EMBEDDING)
                    
                    if len(bytes_data) != BYTES_PER_EMBEDDING:
                        print(f"Warning: Incomplete embedding data for CUI {cui}")
                        return None
                    
                    # Unpack float32 values
                    embedding = struct.unpack(f''{EMBEDDING_DIMENSION}f'', bytes_data)
                    
                    return np.array(embedding, dtype=np.float32)
            
            finally:
                db.close()
        
        except Exception as e:
            print(f"Error loading embedding for CUI {cui}: {e}")
            return None
    
    def compute_semantic_similarity(
        self, 
        symptom_cuis: List[str], 
        disease_cui: str
    ) -> float:
        """
        Compute semantic similarity between symptoms and disease using CUI2Vec embeddings
        
        Uses cosine similarity between averaged symptom embeddings and disease embedding.
        
        Args:
            symptom_cuis: List of symptom CUI identifiers
            disease_cui: Disease CUI identifier
            
        Returns:
            Cosine similarity score (0.0-1.0), or 0.0 if embeddings unavailable
        """
        try:
            # Load disease embedding
            disease_emb = self.load_embedding(disease_cui)
            if disease_emb is None:
                return 0.0
            
            # Load symptom embeddings
            symptom_embs = []
            for cui in symptom_cuis:
                emb = self.load_embedding(cui)
                if emb is not None:
                    symptom_embs.append(emb)
            
            if not symptom_embs:
                return 0.0
            
            # Average symptom embeddings
            avg_symptom_emb = np.mean(symptom_embs, axis=0)
            
            # Compute cosine similarity
            dot_product = np.dot(avg_symptom_emb, disease_emb)
            norm_symptom = np.linalg.norm(avg_symptom_emb)
            norm_disease = np.linalg.norm(disease_emb)
            
            if norm_symptom == 0 or norm_disease == 0:
                return 0.0
            
            similarity = dot_product / (norm_symptom * norm_disease)
            
            # Normalize to 0-1 range (cosine similarity is -1 to 1)
            similarity = (similarity + 1.0) / 2.0
            
            return float(similarity)
        
        except Exception as e:
            print(f"Error computing semantic similarity: {e}")
            return 0.0


# Global singleton instance
_embedding_loader: Optional[EmbeddingLoader] = None


def get_embedding_loader() -> EmbeddingLoader:
    """
    Get global embedding loader singleton
    
    Returns:
        EmbeddingLoader instance
    """
    global _embedding_loader
    if _embedding_loader is None:
        _embedding_loader = EmbeddingLoader()
    return _embedding_loader
