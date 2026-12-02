from datetime import datetime
from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, Index
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database import Base


class Disease(Base):
    """
    Disease entity from medical knowledge base.
    Stores disease information with CUI identifiers and multilingual support.
    """
    __tablename__ = "diseases"

    id = Column(Integer, primary_key=True, autoincrement=True)
    cui = Column(String(8), nullable=False, index=True)  # Format: C\d{7}
    name = Column(String(256), nullable=False)
    language = Column(String(2), nullable=False, default="en")  # ISO 639-1 language code
    created_at = Column(DateTime, server_default=func.now(), nullable=False)

    # Relationships
    disease_symptoms = relationship("DiseaseSymptom", back_populates="disease", cascade="all, delete-orphan")
    predictions = relationship("DiagnosticPrediction", back_populates="disease", cascade="all, delete-orphan")

    __table_args__ = (
        Index("ix_diseases_cui_language", "cui", "language"),
    )

    def __repr__(self):
        return f"<Disease(cui={self.cui}, name={self.name}, language={self.language})>"


class Symptom(Base):
    """
    Symptom entity from medical knowledge base.
    Stores symptom information with CUI identifiers.
    """
    __tablename__ = "symptoms"

    id = Column(Integer, primary_key=True, autoincrement=True)
    cui = Column(String(8), nullable=False, unique=True, index=True)  # Format: C\d{7}
    name = Column(String(256), nullable=False)
    language = Column(String(2), nullable=False, default="en")  # ISO 639-1 language code
    created_at = Column(DateTime, server_default=func.now(), nullable=False)

    # Relationships
    disease_symptoms = relationship("DiseaseSymptom", back_populates="symptom", cascade="all, delete-orphan")

    def __repr__(self):
        return f"<Symptom(cui={self.cui}, name={self.name})>"


class DiseaseSymptom(Base):
    """
    Association table linking diseases to symptoms with association scores.
    Represents the strength of association between a disease and symptom.
    """
    __tablename__ = "disease_symptoms"

    id = Column(Integer, primary_key=True, autoincrement=True)
    disease_id = Column(Integer, ForeignKey("diseases.id", ondelete="CASCADE"), nullable=False, index=True)
    symptom_id = Column(Integer, ForeignKey("symptoms.id", ondelete="CASCADE"), nullable=False, index=True)
    association_score = Column(Float, nullable=False)  # Range: 0.0-1.0
    created_at = Column(DateTime, server_default=func.now(), nullable=False)

    # Relationships
    disease = relationship("Disease", back_populates="disease_symptoms")
    symptom = relationship("Symptom", back_populates="disease_symptoms")

    __table_args__ = (
        Index("ix_disease_symptoms_disease_symptom", "disease_id", "symptom_id"),
    )

    def __repr__(self):
        return f"<DiseaseSymptom(disease_id={self.disease_id}, symptom_id={self.symptom_id}, score={self.association_score})>"


class EmbeddingMetadata(Base):
    """
    Metadata for vector embeddings stored in external binary files.
    Maps CUI identifiers to their positions in embedding files.
    """
    __tablename__ = "embedding_metadata"

    id = Column(Integer, primary_key=True, autoincrement=True)
    cui = Column(String(8), nullable=False, unique=True, index=True)  # Format: C\d{7}
    offset = Column(Integer, nullable=False)  # Byte offset in embedding file
    dimension = Column(Integer, nullable=False)  # Embedding vector dimension
    created_at = Column(DateTime, server_default=func.now(), nullable=False)

    def __repr__(self):
        return f"<EmbeddingMetadata(cui={self.cui}, offset={self.offset}, dimension={self.dimension})>"


class DiagnosticPrediction(Base):
    """
    Stores diagnostic predictions made by the AI model for patients.
    Links to both Patient and Disease entities.
    """
    __tablename__ = "diagnostic_predictions"

    id = Column(Integer, primary_key=True, autoincrement=True)
    patient_id = Column(String(64), ForeignKey("patients.id", ondelete="CASCADE"), nullable=False, index=True)
    disease_id = Column(Integer, ForeignKey("diseases.id", ondelete="CASCADE"), nullable=False)
    disease_cui = Column(String(8), nullable=False)  # Denormalized for quick access
    disease_name = Column(String(256), nullable=False)  # Denormalized for quick access
    confidence_score = Column(Float, nullable=False)  # Range: 0.0-100.0
    created_at = Column(DateTime, server_default=func.now(), nullable=False, index=True)

    # Relationships
    patient = relationship("Patient")
    disease = relationship("Disease", back_populates="predictions")

    __table_args__ = (
        Index("ix_diagnostic_predictions_patient_created", "patient_id", "created_at"),
    )

    def __repr__(self):
        return f"<DiagnosticPrediction(patient_id={self.patient_id}, disease={self.disease_name}, confidence={self.confidence_score})>"
