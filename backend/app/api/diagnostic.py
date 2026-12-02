"""
Diagnostic API Endpoints

Provides REST API endpoints for disease prediction and diagnostic assistant features.

Endpoints:
- POST /api/diagnostic/predict - Generate disease predictions from symptoms
- GET /api/diagnostic/predictions/{patient_id} - Retrieve patient predictions
"""

import time
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import desc

from app.database import get_db
from app.models.diagnostic import DiagnosticPrediction as DiagnosticPredictionModel
from app.schemas.diagnostic import (
    PredictionRequest,
    PredictionResponse,
    DiagnosticPrediction,
    PredictionCreate
)
from app.services.prediction_service import get_prediction_service


router = APIRouter(prefix="/diagnostic", tags=["diagnostic"])


@router.post("/predict", response_model=PredictionResponse)
def predict_diseases(
    request: PredictionRequest,
    db: Session = Depends(get_db)
) -> PredictionResponse:
    """
    Generate disease predictions based on symptoms
    
    Args:
        request: Prediction request with symptom CUIs and optional patient_id
        db: Database session
        
    Returns:
        PredictionResponse with predictions and timing information
        
    Raises:
        400: Invalid CUI format or empty symptom list
        422: Validation error (Pydantic)
        500: Internal server error
    """
    try:
        start_time = time.time()
        
        # Validate symptom CUIs (Pydantic already validates format)
        if not request.symptom_cuis:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Symptom CUIs list cannot be empty"
            )
        
        # Get prediction service
        prediction_service = get_prediction_service()
        
        # Generate predictions
        predictions = prediction_service.predict_diseases(
            symptom_cuis=request.symptom_cuis,
            top_k=5,
            confidence_threshold=15.0
        )
        
        # Calculate prediction time
        prediction_time_ms = int((time.time() - start_time) * 1000)
        
        # Store predictions in database if patient_id provided
        if request.patient_id and predictions:
            try:
                for pred in predictions:
                    db_prediction = DiagnosticPredictionModel(
                        patient_id=request.patient_id,
                        disease_id=None,  # We don''t have disease_id from prediction
                        disease_cui=pred.disease_cui,
                        disease_name=pred.disease_name,
                        confidence_score=pred.confidence_score
                    )
                    db.add(db_prediction)
                db.commit()
            except Exception as e:
                db.rollback()
                print(f"Warning: Failed to store predictions: {e}")
                # Don''t fail the request if storage fails
        
        # Check performance requirement (<2 seconds)
        if prediction_time_ms > 2000:
            print(f"Warning: Prediction time {prediction_time_ms}ms exceeds 2000ms target")
        
        return PredictionResponse(
            predictions=predictions,
            prediction_time_ms=prediction_time_ms,
            success=True,
            message=f"Generated {len(predictions)} predictions successfully"
        )
    
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Prediction generation failed: {str(e)}"
        )


@router.get("/predictions/{patient_id}", response_model=PredictionResponse)
def get_patient_predictions(
    patient_id: str,
    db: Session = Depends(get_db)
) -> PredictionResponse:
    """
    Retrieve latest predictions for a patient
    
    Args:
        patient_id: Patient identifier
        db: Database session
        
    Returns:
        PredictionResponse with stored predictions
        
    Raises:
        404: No predictions found for patient
        500: Internal server error
    """
    try:
        start_time = time.time()
        
        # Query latest predictions for patient (most recent created_at)
        db_predictions = db.query(DiagnosticPredictionModel).filter(
            DiagnosticPredictionModel.patient_id == patient_id
        ).order_by(
            desc(DiagnosticPredictionModel.created_at)
        ).limit(5).all()
        
        if not db_predictions:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"No predictions found for patient {patient_id}"
            )
        
        # Convert to response schema
        predictions = [
            DiagnosticPrediction(
                disease_cui=pred.disease_cui,
                disease_name=pred.disease_name,
                confidence_score=pred.confidence_score
            )
            for pred in db_predictions
        ]
        
        retrieval_time_ms = int((time.time() - start_time) * 1000)
        
        return PredictionResponse(
            predictions=predictions,
            prediction_time_ms=retrieval_time_ms,
            success=True,
            message=f"Retrieved {len(predictions)} predictions"
        )
    
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to retrieve predictions: {str(e)}"
        )
