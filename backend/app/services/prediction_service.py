"""
Diagnostic Prediction Service

Implements Multinomial Naive Bayes classifier for disease prediction based on symptoms.
Enhanced with CUI2Vec semantic similarity when embeddings are available.

Algorithm:
1. Load disease priors (uniform distribution initially)
2. Compute symptom likelihoods from disease-symptom associations
3. Apply Laplace smoothing for unseen symptom-disease pairs
4. Enhance with CUI2Vec semantic similarity
5. Compute posterior probabilities using Bayes theorem
6. Normalize confidence scores to sum to 100%
"""

import time
from typing import List, Dict, Optional, Tuple
from collections import defaultdict
import numpy as np
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.database import SessionLocal
from app.models.diagnostic import Disease, Symptom, DiseaseSymptom
from app.services.embedding_loader import get_embedding_loader
from app.schemas.diagnostic import DiagnosticPrediction


# Laplace smoothing parameter
ALPHA = 1.0


class PredictionService:
    """
    Disease prediction service using Multinomial Naive Bayes with CUI2Vec enhancement
    
    Usage:
        service = PredictionService()
        predictions = service.predict_diseases(["C0001234", "C0005678", "C0009876"])
    """
    
    def __init__(self):
        """Initialize prediction service"""
        self.embedding_loader = get_embedding_loader()
        self._disease_priors: Optional[Dict[str, float]] = None
        self._symptom_likelihoods: Optional[Dict[str, Dict[str, float]]] = None
        self._disease_id_to_cui: Optional[Dict[int, str]] = None
        self._total_symptoms: Optional[int] = None
    
    def _load_disease_priors(self, db: Session) -> Dict[str, float]:
        """
        Load disease prior probabilities (uniform distribution initially)
        
        Returns:
            Dictionary mapping disease_cui -> prior probability
        """
        if self._disease_priors is not None:
            return self._disease_priors
        
        # Count total diseases
        disease_count = db.query(func.count(Disease.id)).scalar()
        
        if disease_count == 0:
            return {}
        
        # Uniform prior (all diseases equally likely initially)
        uniform_prior = 1.0 / disease_count
        
        diseases = db.query(Disease.cui).distinct().all()
        priors = {cui[0]: uniform_prior for cui in diseases}
        
        self._disease_priors = priors
        return priors
    
    def _load_symptom_likelihoods(self, db: Session) -> Dict[str, Dict[str, float]]:
        """
        Load symptom likelihoods from disease-symptom associations
        
        Returns:
            Dictionary: disease_cui -> {symptom_cui -> likelihood}
        """
        if self._symptom_likelihoods is not None:
            return self._symptom_likelihoods
        
        # Query all disease-symptom associations
        associations = db.query(
            Disease.cui.label(''disease_cui''),
            Symptom.cui.label(''symptom_cui''),
            DiseaseSymptom.association_score
        ).join(
            Disease, DiseaseSymptom.disease_id == Disease.id
        ).join(
            Symptom, DiseaseSymptom.symptom_id == Symptom.id
        ).all()
        
        # Build likelihood dictionary
        likelihoods = defaultdict(dict)
        disease_symptom_counts = defaultdict(int)
        
        for disease_cui, symptom_cui, score in associations:
            likelihoods[disease_cui][symptom_cui] = score
            disease_symptom_counts[disease_cui] += 1
        
        # Normalize to probabilities
        for disease_cui in likelihoods:
            total = sum(likelihoods[disease_cui].values())
            if total > 0:
                for symptom_cui in likelihoods[disease_cui]:
                    likelihoods[disease_cui][symptom_cui] /= total
        
        self._symptom_likelihoods = dict(likelihoods)
        
        # Cache total unique symptoms for Laplace smoothing
        self._total_symptoms = db.query(func.count(Symptom.cui.distinct())).scalar()
        
        return self._symptom_likelihoods
    
    def _compute_disease_score(
        self,
        disease_cui: str,
        symptom_cuis: List[str],
        priors: Dict[str, float],
        likelihoods: Dict[str, Dict[str, float]]
    ) -> float:
        """
        Compute disease score using Naive Bayes with Laplace smoothing
        
        Args:
            disease_cui: Disease CUI identifier
            symptom_cuis: List of symptom CUIs
            priors: Disease prior probabilities
            likelihoods: Symptom likelihood dictionary
            
        Returns:
            Log probability score
        """
        # Start with prior
        log_prob = np.log(priors.get(disease_cui, 1e-10))
        
        disease_likelihoods = likelihoods.get(disease_cui, {})
        vocab_size = self._total_symptoms or 1
        
        for symptom_cui in symptom_cuis:
            # Get likelihood with Laplace smoothing
            likelihood = disease_likelihoods.get(symptom_cui, 0.0)
            
            # Apply Laplace smoothing: (count + alpha) / (total + alpha * vocab_size)
            smoothed_likelihood = (likelihood + ALPHA) / (1.0 + ALPHA * vocab_size)
            
            log_prob += np.log(smoothed_likelihood)
        
        # Enhance with CUI2Vec semantic similarity if available
        try:
            semantic_sim = self.embedding_loader.compute_semantic_similarity(
                symptom_cuis, disease_cui
            )
            if semantic_sim > 0:
                # Boost score by semantic similarity (weighted by 0.3)
                log_prob += 0.3 * np.log(semantic_sim + 1e-10)
        except Exception as e:
            # Gracefully fall back if embeddings unavailable
            pass
        
        return log_prob
    
    def predict_diseases(
        self,
        symptom_cuis: List[str],
        top_k: int = 5,
        confidence_threshold: float = 15.0
    ) -> List[DiagnosticPrediction]:
        """
        Predict diseases based on symptoms using Multinomial Naive Bayes
        
        Args:
            symptom_cuis: List of symptom CUI identifiers
            top_k: Maximum number of predictions to return (default: 5)
            confidence_threshold: Minimum confidence percentage (default: 15.0)
            
        Returns:
            List of DiagnosticPrediction objects, ordered by confidence descending
        """
        if not symptom_cuis:
            return []
        
        db = SessionLocal()
        try:
            # Load priors and likelihoods
            priors = self._load_disease_priors(db)
            likelihoods = self._load_symptom_likelihoods(db)
            
            if not priors or not likelihoods:
                return []
            
            # Compute scores for all diseases
            disease_scores = {}
            
            for disease_cui in priors.keys():
                score = self._compute_disease_score(
                    disease_cui, symptom_cuis, priors, likelihoods
                )
                disease_scores[disease_cui] = score
            
            # Convert log probabilities to normalized probabilities
            max_score = max(disease_scores.values())
            exp_scores = {
                cui: np.exp(score - max_score) 
                for cui, score in disease_scores.items()
            }
            
            total_exp = sum(exp_scores.values())
            probabilities = {
                cui: (exp_score / total_exp) * 100.0  # Convert to percentage
                for cui, exp_score in exp_scores.items()
            }
            
            # Filter by confidence threshold
            filtered = {
                cui: conf for cui, conf in probabilities.items() 
                if conf >= confidence_threshold
            }
            
            # Sort by confidence descending and take top k
            sorted_predictions = sorted(
                filtered.items(), 
                key=lambda x: x[1], 
                reverse=True
            )[:top_k]
            
            # Build prediction objects with disease names
            predictions = []
            for disease_cui, confidence in sorted_predictions:
                # Get disease name from database
                disease = db.query(Disease).filter(
                    Disease.cui == disease_cui
                ).first()
                
                if disease:
                    predictions.append(DiagnosticPrediction(
                        disease_cui=disease_cui,
                        disease_name=disease.name,
                        confidence_score=round(confidence, 1)
                    ))
            
            return predictions
        
        finally:
            db.close()


# Global singleton instance
_prediction_service: Optional[PredictionService] = None


def get_prediction_service() -> PredictionService:
    """
    Get global prediction service singleton
    
    Returns:
        PredictionService instance
    """
    global _prediction_service
    if _prediction_service is None:
        _prediction_service = PredictionService()
    return _prediction_service
