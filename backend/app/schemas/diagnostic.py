from typing import List, Optional
from datetime import datetime
from pydantic import BaseModel, Field, field_validator, model_validator
import re

class PredictionRequest(BaseModel):
    """Input schema for diagnostic prediction endpoint"""
    symptom_cuis: List[str] = Field(..., min_length=1, description="List of UMLS CUI codes for symptoms")
    patient_id: Optional[str] = Field(None, description="Optional patient identifier")

    @field_validator('symptom_cuis')
    @classmethod
    def validate_cui_format(cls, v: List[str]) -> List[str]:
        """Validate that each CUI matches the format C followed by 7 digits"""
        cui_pattern = re.compile(r'^C\d{7}$')
        for cui in v:
            if not cui_pattern.match(cui):
                raise ValueError(f"Invalid CUI format: {cui}. Must match pattern C followed by 7 digits (e.g., C0001234)")
        return v

class DiagnosticPrediction(BaseModel):
    """Single diagnostic prediction result"""
    disease_cui: str = Field(..., description="UMLS CUI code for the predicted disease")
    disease_name: str = Field(..., min_length=1, description="Human-readable disease name")
    confidence_score: float = Field(..., ge=0.0, le=100.0, description="Confidence score between 0.0 and 100.0")

    @field_validator('disease_cui')
    @classmethod
    def validate_disease_cui_format(cls, v: str) -> str:
        """Validate that disease CUI matches the format C followed by 7 digits"""
        cui_pattern = re.compile(r'^C\d{7}$')
        if not cui_pattern.match(v):
            raise ValueError(f"Invalid CUI format: {v}. Must match pattern C followed by 7 digits (e.g., C0001234)")
        return v

class PredictionResponse(BaseModel):
    """API response wrapper for diagnostic predictions"""
    predictions: List[DiagnosticPrediction] = Field(default_factory=list, description="List of diagnostic predictions")
    prediction_time_ms: int = Field(..., ge=0, description="Time taken for prediction in milliseconds")
    success: bool = Field(..., description="Whether the prediction was successful")
    message: Optional[str] = Field(None, description="Optional message or error description")

class PredictionCreate(BaseModel):
    """Schema for storing prediction in database"""
    patient_id: str = Field(..., min_length=1, description="Patient identifier")
    disease_cui: str = Field(..., description="UMLS CUI code for the predicted disease")
    disease_name: str = Field(..., min_length=1, description="Human-readable disease name")
    confidence_score: float = Field(..., ge=0.0, le=100.0, description="Confidence score between 0.0 and 100.0")
    created_at: Optional[datetime] = Field(default_factory=datetime.utcnow, description="Timestamp of prediction creation")

    @field_validator('disease_cui')
    @classmethod
    def validate_disease_cui_format(cls, v: str) -> str:
        """Validate that disease CUI matches the format C followed by 7 digits"""
        cui_pattern = re.compile(r'^C\d{7}$')
        if not cui_pattern.match(v):
            raise ValueError(f"Invalid CUI format: {v}. Must match pattern C followed by 7 digits (e.g., C0001234)")
        return v
