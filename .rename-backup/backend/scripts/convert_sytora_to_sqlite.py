#!/usr/bin/env python3
"""
Convert Sytora CSV datasets to SQLite database

This script converts UMLS-based Sytora medical knowledge base CSV files
into the SQLite database schema used by AIMS diagnostic system.

IMPORTANT: This script requires UMLS-licensed data from Sytora.
You must obtain a UMLS license from: https://uts.nlm.nih.gov/uts/

Expected CSV files:
- diseases.csv: Disease entities (CUI, name, language)
- symptoms.csv: Symptom entities (CUI, name, language)
- disease_symptoms.csv: Disease-symptom associations (disease_cui, symptom_cui, score)
- cui2vec.txt: CUI2Vec embeddings (optional) - CUI followed by 500 float values

Usage:
    python scripts/convert_sytora_to_sqlite.py <data_directory>

Example:
    python scripts/convert_sytora_to_sqlite.py ./sytora_data

CUI2Vec Embeddings:
    If cui2vec.txt is present, embeddings are stored in hybrid format:
    - Binary file: backend/data/cui2vec_embeddings.bin (contiguous float32 vectors)
    - SQLite index: embedding_metadata table (CUI -> byte offset mapping)
    Format: Each line is "CUI dim1 dim2 ... dim500" (500 dimensions required)
"""

import csv
import sys
import struct
from pathlib import Path
from typing import Dict, List, Tuple, Optional
from datetime import datetime

# Add parent directory to path to import app modules
sys.path.insert(0, str(Path(__file__).parent.parent))

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, Session
from app.config import settings
from app.database import Base
from app.models.diagnostic import Disease, Symptom, DiseaseSymptom, EmbeddingMetadata


# Configuration
BATCH_SIZE = 1000  # Commit every 1000 rows for performance
EMBEDDING_DIMENSION = 500  # CUI2Vec embedding dimension
FLOAT32_SIZE = 4  # bytes per float32
EXPECTED_FILES = {
    'diseases': 'diseases.csv',
    'symptoms': 'symptoms.csv',
    'disease_symptoms': 'disease_symptoms.csv',
    'cui2vec': 'cui2vec.txt'  # Optional
}


class ConversionStats:
    """Track conversion statistics"""
    def __init__(self):
        self.diseases_total = 0
        self.diseases_inserted = 0
        self.diseases_errors = 0
        self.symptoms_total = 0
        self.symptoms_inserted = 0
        self.symptoms_errors = 0
        self.associations_total = 0
        self.associations_inserted = 0
        self.associations_errors = 0
        self.embeddings_total = 0
        self.embeddings_inserted = 0
        self.embeddings_errors = 0
        self.embeddings_binary_size = 0
        self.start_time = datetime.now()

    def print_summary(self):
        """Print conversion summary"""
        duration = (datetime.now() - self.start_time).total_seconds()
        print("\n" + "=" * 60)
        print("CONVERSION SUMMARY")
        print("=" * 60)
        print(f"Duration: {duration:.2f} seconds")
        print(f"\nDiseases:")
        print(f"  Total rows: {self.diseases_total}")
        print(f"  Inserted: {self.diseases_inserted}")
        print(f"  Errors: {self.diseases_errors}")
        print(f"\nSymptoms:")
        print(f"  Total rows: {self.symptoms_total}")
        print(f"  Inserted: {self.symptoms_inserted}")
        print(f"  Errors: {self.symptoms_errors}")
        print(f"\nDisease-Symptom Associations:")
        print(f"  Total rows: {self.associations_total}")
        print(f"  Inserted: {self.associations_inserted}")
        print(f"  Errors: {self.associations_errors}")
        print(f"\nCUI2Vec Embeddings:")
        print(f"  Total rows: {self.embeddings_total}")
        print(f"  Inserted: {self.embeddings_inserted}")
        print(f"  Errors: {self.embeddings_errors}")
        if self.embeddings_binary_size > 0:
            print(f"  Binary file size: {self.embeddings_binary_size:,} bytes ({self.embeddings_binary_size / 1024 / 1024:.2f} MB)")
        print("=" * 60)


def print_license_notice():
    """Display UMLS license requirements and notice"""
    notice = """
╔════════════════════════════════════════════════════════════════════════════╗
║                         UMLS LICENSE REQUIRED                              ║
╚════════════════════════════════════════════════════════════════════════════╝

This script processes medical knowledge data from the Sytora dataset, which
is derived from the Unified Medical Language System (UMLS).

UMLS LICENSE REQUIREMENTS:
-------------------------
• You MUST obtain a UMLS license before using this data
• Visit: https://uts.nlm.nih.gov/uts/
• The UMLS license is FREE for research and clinical use
• Commercial use requires additional licensing

SYTORA DATASET:
--------------
• Sytora provides symptom-disease associations from UMLS
• Repository: https://github.com/w-is-h/sytora
• The dataset is licensed under UMLS terms

By using this script, you acknowledge that:
1. You have obtained a valid UMLS license
2. You will comply with all UMLS license terms
3. You understand UMLS data restrictions

"""
    print(notice)


def check_data_files(data_dir: Path) -> bool:
    """
    Check if all required CSV files exist in the data directory
    
    Args:
        data_dir: Path to directory containing CSV files
        
    Returns:
        True if all files exist, False otherwise
    """
    missing_files = []
    
    for file_type, filename in EXPECTED_FILES.items():
        # cui2vec is optional
        if file_type == 'cui2vec':
            continue
        
        file_path = data_dir / filename
        if not file_path.exists():
            missing_files.append(filename)
    
    if missing_files:
        print(f"\n❌ ERROR: Missing required CSV files in '{data_dir}':")
        for filename in missing_files:
            print(f"   • {filename}")
        print(f"\nExpected files:")
        for file_type, filename in EXPECTED_FILES.items():
            if file_type == 'cui2vec':
                print(f"   • {filename} (optional)")
            else:
                print(f"   • {filename}")
        return False
    
    return True


def parse_diseases_csv(csv_path: Path, stats: ConversionStats) -> List[Dict]:
    """
    Parse diseases.csv file
    
    Expected columns: cui, name, language (optional)
    
    Args:
        csv_path: Path to diseases.csv
        stats: Statistics tracker
        
    Returns:
        List of disease dictionaries
    """
    diseases = []
    
    print(f"\n📖 Parsing diseases from: {csv_path}")
    
    try:
        with open(csv_path, 'r', encoding='utf-8') as f:
            reader = csv.DictReader(f)
            
            for row_num, row in enumerate(reader, start=2):  # Start at 2 (header is row 1)
                stats.diseases_total += 1
                
                try:
                    cui = row.get('cui', '').strip()
                    name = row.get('name', '').strip()
                    language = row.get('language', 'en').strip()
                    
                    # Validation
                    if not cui or not name:
                        raise ValueError("Missing required field: cui or name")
                    
                    if len(cui) > 8:
                        raise ValueError(f"CUI too long: {cui}")
                    
                    if len(name) > 256:
                        raise ValueError(f"Name too long (max 256 chars): {name[:50]}...")
                    
                    if len(language) > 2:
                        raise ValueError(f"Invalid language code: {language}")
                    
                    diseases.append({
                        'cui': cui,
                        'name': name,
                        'language': language
                    })
                    
                    # Progress indicator
                    if stats.diseases_total % 1000 == 0:
                        print(f"  Parsed {stats.diseases_total} diseases...", end='\r')
                
                except Exception as e:
                    stats.diseases_errors += 1
                    print(f"\n⚠️  Error at row {row_num}: {e}")
                    print(f"    Row data: {row}")
                    continue
        
        print(f"  Parsed {stats.diseases_total} diseases (Total)        ")
        return diseases
    
    except Exception as e:
        print(f"\n❌ Failed to parse diseases CSV: {e}")
        raise


def parse_symptoms_csv(csv_path: Path, stats: ConversionStats) -> List[Dict]:
    """
    Parse symptoms.csv file
    
    Expected columns: cui, name, language (optional)
    
    Args:
        csv_path: Path to symptoms.csv
        stats: Statistics tracker
        
    Returns:
        List of symptom dictionaries
    """
    symptoms = []
    
    print(f"\n📖 Parsing symptoms from: {csv_path}")
    
    try:
        with open(csv_path, 'r', encoding='utf-8') as f:
            reader = csv.DictReader(f)
            
            for row_num, row in enumerate(reader, start=2):
                stats.symptoms_total += 1
                
                try:
                    cui = row.get('cui', '').strip()
                    name = row.get('name', '').strip()
                    language = row.get('language', 'en').strip()
                    
                    # Validation
                    if not cui or not name:
                        raise ValueError("Missing required field: cui or name")
                    
                    if len(cui) > 8:
                        raise ValueError(f"CUI too long: {cui}")
                    
                    if len(name) > 256:
                        raise ValueError(f"Name too long (max 256 chars): {name[:50]}...")
                    
                    if len(language) > 2:
                        raise ValueError(f"Invalid language code: {language}")
                    
                    symptoms.append({
                        'cui': cui,
                        'name': name,
                        'language': language
                    })
                    
                    # Progress indicator
                    if stats.symptoms_total % 1000 == 0:
                        print(f"  Parsed {stats.symptoms_total} symptoms...", end='\r')
                
                except Exception as e:
                    stats.symptoms_errors += 1
                    print(f"\n⚠️  Error at row {row_num}: {e}")
                    print(f"    Row data: {row}")
                    continue
        
        print(f"  Parsed {stats.symptoms_total} symptoms (Total)        ")
        return symptoms
    
    except Exception as e:
        print(f"\n❌ Failed to parse symptoms CSV: {e}")
        raise


def parse_disease_symptoms_csv(csv_path: Path, stats: ConversionStats) -> List[Dict]:
    """
    Parse disease_symptoms.csv file
    
    Expected columns: disease_cui, symptom_cui, association_score
    
    Args:
        csv_path: Path to disease_symptoms.csv
        stats: Statistics tracker
        
    Returns:
        List of association dictionaries
    """
    associations = []
    
    print(f"\n📖 Parsing disease-symptom associations from: {csv_path}")
    
    try:
        with open(csv_path, 'r', encoding='utf-8') as f:
            reader = csv.DictReader(f)
            
            for row_num, row in enumerate(reader, start=2):
                stats.associations_total += 1
                
                try:
                    disease_cui = row.get('disease_cui', '').strip()
                    symptom_cui = row.get('symptom_cui', '').strip()
                    score_str = row.get('association_score', '').strip()
                    
                    # Validation
                    if not disease_cui or not symptom_cui or not score_str:
                        raise ValueError("Missing required field")
                    
                    try:
                        score = float(score_str)
                    except ValueError:
                        raise ValueError(f"Invalid score: {score_str}")
                    
                    if not (0.0 <= score <= 1.0):
                        raise ValueError(f"Score out of range [0.0, 1.0]: {score}")
                    
                    associations.append({
                        'disease_cui': disease_cui,
                        'symptom_cui': symptom_cui,
                        'association_score': score
                    })
                    
                    # Progress indicator
                    if stats.associations_total % 5000 == 0:
                        print(f"  Parsed {stats.associations_total} associations...", end='\r')
                
                except Exception as e:
                    stats.associations_errors += 1
                    print(f"\n⚠️  Error at row {row_num}: {e}")
                    print(f"    Row data: {row}")
                    continue
        
        print(f"  Parsed {stats.associations_total} associations (Total)        ")
        return associations
    
    except Exception as e:
        print(f"\n❌ Failed to parse disease-symptoms CSV: {e}")
        raise


def insert_diseases(session: Session, diseases: List[Dict], stats: ConversionStats):
    """
    Insert diseases into database with batch commits
    
    Args:
        session: SQLAlchemy session
        diseases: List of disease dictionaries
        stats: Statistics tracker
    """
    print(f"\n💾 Inserting {len(diseases)} diseases into database...")
    
    batch = []
    for idx, disease_data in enumerate(diseases, start=1):
        try:
            disease = Disease(**disease_data)
            batch.append(disease)
            
            # Batch commit
            if len(batch) >= BATCH_SIZE:
                session.bulk_save_objects(batch)
                session.commit()
                stats.diseases_inserted += len(batch)
                print(f"  Inserted {stats.diseases_inserted} diseases...", end='\r')
                batch = []
        
        except Exception as e:
            stats.diseases_errors += 1
            print(f"\n⚠️  Error inserting disease: {e}")
            print(f"    Data: {disease_data}")
            session.rollback()
            continue
    
    # Insert remaining batch
    if batch:
        try:
            session.bulk_save_objects(batch)
            session.commit()
            stats.diseases_inserted += len(batch)
        except Exception as e:
            print(f"\n⚠️  Error inserting final disease batch: {e}")
            session.rollback()
    
    print(f"  Inserted {stats.diseases_inserted} diseases (Complete)        ")


def insert_symptoms(session: Session, symptoms: List[Dict], stats: ConversionStats):
    """
    Insert symptoms into database with batch commits
    
    Args:
        session: SQLAlchemy session
        symptoms: List of symptom dictionaries
        stats: Statistics tracker
    """
    print(f"\n💾 Inserting {len(symptoms)} symptoms into database...")
    
    batch = []
    for idx, symptom_data in enumerate(symptoms, start=1):
        try:
            symptom = Symptom(**symptom_data)
            batch.append(symptom)
            
            # Batch commit
            if len(batch) >= BATCH_SIZE:
                session.bulk_save_objects(batch)
                session.commit()
                stats.symptoms_inserted += len(batch)
                print(f"  Inserted {stats.symptoms_inserted} symptoms...", end='\r')
                batch = []
        
        except Exception as e:
            stats.symptoms_errors += 1
            print(f"\n⚠️  Error inserting symptom: {e}")
            print(f"    Data: {symptom_data}")
            session.rollback()
            continue
    
    # Insert remaining batch
    if batch:
        try:
            session.bulk_save_objects(batch)
            session.commit()
            stats.symptoms_inserted += len(batch)
        except Exception as e:
            print(f"\n⚠️  Error inserting final symptom batch: {e}")
            session.rollback()
    
    print(f"  Inserted {stats.symptoms_inserted} symptoms (Complete)        ")


def insert_disease_symptoms(session: Session, associations: List[Dict], stats: ConversionStats):
    """
    Insert disease-symptom associations into database with batch commits
    
    Args:
        session: SQLAlchemy session
        associations: List of association dictionaries
        stats: Statistics tracker
    """
    print(f"\n💾 Inserting {len(associations)} disease-symptom associations...")
    print("  Building CUI lookup maps...")
    
    # Build lookup maps for CUI -> ID
    disease_cui_map = {}
    symptom_cui_map = {}
    
    for disease in session.query(Disease).all():
        disease_cui_map[disease.cui] = disease.id
    
    for symptom in session.query(Symptom).all():
        symptom_cui_map[symptom.cui] = symptom.id
    
    print(f"  Found {len(disease_cui_map)} diseases and {len(symptom_cui_map)} symptoms in database")
    
    batch = []
    for idx, assoc_data in enumerate(associations, start=1):
        try:
            disease_cui = assoc_data['disease_cui']
            symptom_cui = assoc_data['symptom_cui']
            
            # Lookup IDs
            disease_id = disease_cui_map.get(disease_cui)
            symptom_id = symptom_cui_map.get(symptom_cui)
            
            if disease_id is None:
                raise ValueError(f"Disease CUI not found: {disease_cui}")
            
            if symptom_id is None:
                raise ValueError(f"Symptom CUI not found: {symptom_cui}")
            
            assoc = DiseaseSymptom(
                disease_id=disease_id,
                symptom_id=symptom_id,
                association_score=assoc_data['association_score']
            )
            batch.append(assoc)
            
            # Batch commit
            if len(batch) >= BATCH_SIZE:
                session.bulk_save_objects(batch)
                session.commit()
                stats.associations_inserted += len(batch)
                print(f"  Inserted {stats.associations_inserted} associations...", end='\r')
                batch = []
        
        except Exception as e:
            stats.associations_errors += 1
            print(f"\n⚠️  Error inserting association: {e}")
            print(f"    Data: {assoc_data}")
            session.rollback()
            continue
    
    # Insert remaining batch
    if batch:
        try:
            session.bulk_save_objects(batch)
            session.commit()
            stats.associations_inserted += len(batch)
        except Exception as e:
            print(f"\n⚠️  Error inserting final association batch: {e}")
            session.rollback()
    
    print(f"  Inserted {stats.associations_inserted} associations (Complete)        ")


def parse_cui2vec_txt(txt_path: Path, stats: ConversionStats) -> List[Tuple[str, List[float]]]:
    """
    Parse cui2vec.txt file containing CUI embeddings
    
    Expected format: Each line is "CUI dim1 dim2 ... dim500"
    Example: "C0001234 0.123 -0.456 0.789 ... (500 values)"
    
    Args:
        txt_path: Path to cui2vec.txt
        stats: Statistics tracker
        
    Returns:
        List of tuples (cui, embedding_vector)
    """
    embeddings = []
    
    print(f"\n📖 Parsing CUI2Vec embeddings from: {txt_path}")
    
    try:
        with open(txt_path, 'r', encoding='utf-8') as f:
            for line_num, line in enumerate(f, start=1):
                stats.embeddings_total += 1
                
                try:
                    line = line.strip()
                    if not line:
                        continue
                    
                    parts = line.split()
                    
                    # First part is CUI, rest are float values
                    if len(parts) < 2:
                        raise ValueError(f"Invalid format: expected CUI and embedding values")
                    
                    cui = parts[0].strip()
                    
                    # Parse embedding values
                    try:
                        embedding = [float(val) for val in parts[1:]]
                    except ValueError as e:
                        raise ValueError(f"Failed to parse embedding values: {e}")
                    
                    # Validate dimension
                    if len(embedding) != EMBEDDING_DIMENSION:
                        raise ValueError(
                            f"Invalid embedding dimension: expected {EMBEDDING_DIMENSION}, got {len(embedding)}"
                        )
                    
                    # Validate CUI format
                    if len(cui) > 8:
                        raise ValueError(f"CUI too long: {cui}")
                    
                    embeddings.append((cui, embedding))
                    
                    # Progress indicator
                    if stats.embeddings_total % 1000 == 0:
                        print(f"  Parsed {stats.embeddings_total} embeddings...", end='\r')
                
                except Exception as e:
                    stats.embeddings_errors += 1
                    print(f"\n⚠️  Error at line {line_num}: {e}")
                    print(f"    Line preview: {line[:100]}...")
                    continue
        
        print(f"  Parsed {stats.embeddings_total} embeddings (Total)        ")
        return embeddings
    
    except Exception as e:
        print(f"\n❌ Failed to parse cui2vec.txt: {e}")
        raise


def write_embedding_binary(embeddings: List[Tuple[str, List[float]]], binary_path: Path, stats: ConversionStats) -> int:
    """
    Write embeddings to binary file as contiguous float32 vectors
    
    Format: Each embedding is 500 float32 values (2000 bytes)
    Offset calculation: offset = index * 2000
    
    Args:
        embeddings: List of (cui, embedding_vector) tuples
        binary_path: Path to output binary file
        stats: Statistics tracker
        
    Returns:
        Number of embeddings written
    """
    print(f"\n💾 Writing {len(embeddings)} embeddings to binary file: {binary_path}")
    
    # Ensure parent directory exists
    binary_path.parent.mkdir(parents=True, exist_ok=True)
    
    embeddings_written = 0
    
    try:
        with open(binary_path, 'wb') as f:
            for cui, embedding in embeddings:
                try:
                    # Validate embedding dimension
                    if len(embedding) != EMBEDDING_DIMENSION:
                        raise ValueError(
                            f"CUI {cui}: Invalid dimension {len(embedding)}, expected {EMBEDDING_DIMENSION}"
                        )
                    
                    # Pack each float as float32 (4 bytes)
                    for value in embedding:
                        f.write(struct.pack('f', value))
                    
                    embeddings_written += 1
                    
                    # Progress indicator
                    if embeddings_written % 1000 == 0:
                        print(f"  Written {embeddings_written} embeddings...", end='\r')
                
                except Exception as e:
                    print(f"\n⚠️  Error writing embedding for CUI {cui}: {e}")
                    stats.embeddings_errors += 1
                    continue
        
        # Get file size
        file_size = binary_path.stat().st_size
        stats.embeddings_binary_size = file_size
        
        # Verify file size
        expected_size = embeddings_written * EMBEDDING_DIMENSION * FLOAT32_SIZE
        if file_size != expected_size:
            print(f"\n⚠️  Warning: File size mismatch!")
            print(f"    Expected: {expected_size:,} bytes")
            print(f"    Actual: {file_size:,} bytes")
        
        print(f"  Written {embeddings_written} embeddings to binary file        ")
        print(f"  File size: {file_size:,} bytes ({file_size / 1024 / 1024:.2f} MB)")
        
        return embeddings_written
    
    except Exception as e:
        print(f"\n❌ Failed to write binary file: {e}")
        raise


def insert_embedding_metadata(session: Session, embeddings: List[Tuple[str, List[float]]], stats: ConversionStats):
    """
    Insert embedding metadata into database with batch commits
    
    Each metadata entry contains:
    - cui: The CUI identifier
    - offset: Byte offset in binary file (index * 2000)
    - dimension: Embedding dimension (500)
    
    Args:
        session: SQLAlchemy session
        embeddings: List of (cui, embedding_vector) tuples
        stats: Statistics tracker
    """
    print(f"\n💾 Inserting {len(embeddings)} embedding metadata records...")
    
    batch = []
    bytes_per_embedding = EMBEDDING_DIMENSION * FLOAT32_SIZE
    
    for idx, (cui, embedding) in enumerate(embeddings):
        try:
            # Calculate byte offset
            offset = idx * bytes_per_embedding
            
            metadata = EmbeddingMetadata(
                cui=cui,
                offset=offset,
                dimension=EMBEDDING_DIMENSION
            )
            batch.append(metadata)
            
            # Batch commit
            if len(batch) >= BATCH_SIZE:
                session.bulk_save_objects(batch)
                session.commit()
                stats.embeddings_inserted += len(batch)
                print(f"  Inserted {stats.embeddings_inserted} metadata records...", end='\r')
                batch = []
        
        except Exception as e:
            stats.embeddings_errors += 1
            print(f"\n⚠️  Error inserting metadata for CUI {cui}: {e}")
            session.rollback()
            continue
    
    # Insert remaining batch
    if batch:
        try:
            session.bulk_save_objects(batch)
            session.commit()
            stats.embeddings_inserted += len(batch)
        except Exception as e:
            print(f"\n⚠️  Error inserting final metadata batch: {e}")
            session.rollback()
    
    print(f"  Inserted {stats.embeddings_inserted} metadata records (Complete)        ")


def setup_database() -> Session:
    """
    Setup database connection using existing configuration
    
    Returns:
        SQLAlchemy session
    """
    print("\n🔧 Setting up database connection...")
    print(f"   Database URL: {settings.DATABASE_URL}")
    
    # Create engine with same config as main app
    connect_args = {"check_same_thread": False} if settings.DATABASE_URL.startswith("sqlite") else {}
    engine = create_engine(settings.DATABASE_URL, connect_args=connect_args)
    
    # Ensure tables exist
    Base.metadata.create_all(bind=engine)
    
    # Create session
    SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    return SessionLocal()


def main():
    """Main conversion workflow"""
    print("\n" + "=" * 60)
    print("SYTORA TO SQLITE CONVERTER")
    print("=" * 60)
    
    # Display license notice
    print_license_notice()
    
    # Check command line arguments
    if len(sys.argv) < 2:
        print("❌ ERROR: Missing data directory argument\n")
        print("Usage:")
        print("  python scripts/convert_sytora_to_sqlite.py <data_directory>")
        print("\nExample:")
        print("  python scripts/convert_sytora_to_sqlite.py ./sytora_data")
        sys.exit(1)
    
    data_dir = Path(sys.argv[1])
    
    # Validate data directory
    if not data_dir.exists():
        print(f"❌ ERROR: Data directory does not exist: {data_dir}")
        sys.exit(1)
    
    if not data_dir.is_dir():
        print(f"❌ ERROR: Path is not a directory: {data_dir}")
        sys.exit(1)
    
    # Check for required CSV files
    if not check_data_files(data_dir):
        sys.exit(1)
    
    print(f"\n✅ All required CSV files found in: {data_dir}")
    
    # Check for optional cui2vec.txt
    cui2vec_path = data_dir / EXPECTED_FILES['cui2vec']
    has_cui2vec = cui2vec_path.exists()
    
    if has_cui2vec:
        print(f"✅ Found optional cui2vec.txt file")
    else:
        print(f"ℹ️  cui2vec.txt not found (optional) - will use term-frequency similarity fallback")
    
    # Initialize statistics
    stats = ConversionStats()
    
    try:
        # Parse CSV files
        diseases = parse_diseases_csv(data_dir / EXPECTED_FILES['diseases'], stats)
        symptoms = parse_symptoms_csv(data_dir / EXPECTED_FILES['symptoms'], stats)
        associations = parse_disease_symptoms_csv(data_dir / EXPECTED_FILES['disease_symptoms'], stats)
        
        # Setup database
        session = setup_database()
        
        # Insert data
        insert_diseases(session, diseases, stats)
        insert_symptoms(session, symptoms, stats)
        insert_disease_symptoms(session, associations, stats)
        
        # Process CUI2Vec embeddings if available
        if has_cui2vec:
            try:
                # Parse embeddings
                embeddings = parse_cui2vec_txt(cui2vec_path, stats)
                
                if embeddings:
                    # Determine binary file path (backend/data/)
                    backend_dir = Path(__file__).parent.parent
                    binary_path = backend_dir / "data" / "cui2vec_embeddings.bin"
                    
                    # Write binary file
                    written_count = write_embedding_binary(embeddings, binary_path, stats)
                    
                    # Insert metadata
                    if written_count > 0:
                        insert_embedding_metadata(session, embeddings, stats)
                    else:
                        print("\n⚠️  No embeddings written to binary file, skipping metadata insertion")
                else:
                    print("\n⚠️  No valid embeddings parsed from cui2vec.txt")
            
            except Exception as e:
                print(f"\n⚠️  Failed to process CUI2Vec embeddings: {e}")
                print("   Continuing without embeddings - will use term-frequency similarity fallback")
                import traceback
                traceback.print_exc()
        
        # Close session
        session.close()
        
        # Print summary
        stats.print_summary()
        
        print("\n✅ Conversion completed successfully!")
        
    except KeyboardInterrupt:
        print("\n\n⚠️  Conversion interrupted by user")
        stats.print_summary()
        sys.exit(1)
    
    except Exception as e:
        print(f"\n\n❌ Conversion failed: {e}")
        import traceback
        traceback.print_exc()
        stats.print_summary()
        sys.exit(1)


if __name__ == "__main__":
    main()
