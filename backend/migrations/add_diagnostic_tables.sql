-- Migration: Add Diagnostic Assistant Tables
-- Description: Creates tables for diseases, symptoms, disease-symptom associations,
--              embedding metadata, and diagnostic predictions
-- Author: Diagnostic Assistant Feature Team
-- Date: 2024

-- ============================================================================
-- Table: diseases
-- Purpose: Store disease entities with CUI identifiers and multilingual support
-- ============================================================================
CREATE TABLE IF NOT EXISTS diseases (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    cui VARCHAR(8) NOT NULL,
    name VARCHAR(256) NOT NULL,
    language VARCHAR(2) NOT NULL DEFAULT 'en',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- Table: symptoms
-- Purpose: Store symptom entities with CUI identifiers
-- ============================================================================
CREATE TABLE IF NOT EXISTS symptoms (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    cui VARCHAR(8) NOT NULL UNIQUE,
    name VARCHAR(256) NOT NULL,
    language VARCHAR(2) NOT NULL DEFAULT 'en',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- Table: disease_symptoms
-- Purpose: Association table linking diseases to symptoms with scores
-- ============================================================================
CREATE TABLE IF NOT EXISTS disease_symptoms (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    disease_id INTEGER NOT NULL,
    symptom_id INTEGER NOT NULL,
    association_score REAL NOT NULL CHECK (association_score >= 0.0 AND association_score <= 1.0),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (disease_id) REFERENCES diseases(id) ON DELETE CASCADE,
    FOREIGN KEY (symptom_id) REFERENCES symptoms(id) ON DELETE CASCADE
);

-- ============================================================================
-- Table: embedding_metadata
-- Purpose: Metadata for vector embeddings stored in external binary files
-- ============================================================================
CREATE TABLE IF NOT EXISTS embedding_metadata (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    cui VARCHAR(8) NOT NULL UNIQUE,
    offset INTEGER NOT NULL,
    dimension INTEGER NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- Table: diagnostic_predictions
-- Purpose: Store AI diagnostic predictions for patients
-- ============================================================================
CREATE TABLE IF NOT EXISTS diagnostic_predictions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    patient_id VARCHAR(64) NOT NULL,
    disease_id INTEGER NOT NULL,
    disease_cui VARCHAR(8) NOT NULL,
    disease_name VARCHAR(256) NOT NULL,
    confidence_score REAL NOT NULL CHECK (confidence_score >= 0.0 AND confidence_score <= 100.0),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE,
    FOREIGN KEY (disease_id) REFERENCES diseases(id) ON DELETE CASCADE
);

-- ============================================================================
-- Indexes for Performance Optimization
-- ============================================================================

-- Disease indexes
CREATE INDEX IF NOT EXISTS ix_diseases_cui ON diseases(cui);
CREATE INDEX IF NOT EXISTS ix_diseases_cui_language ON diseases(cui, language);

-- Symptom indexes
CREATE INDEX IF NOT EXISTS ix_symptoms_cui ON symptoms(cui);

-- DiseaseSymptom indexes
CREATE INDEX IF NOT EXISTS ix_disease_symptoms_disease_id ON disease_symptoms(disease_id);
CREATE INDEX IF NOT EXISTS ix_disease_symptoms_symptom_id ON disease_symptoms(symptom_id);
CREATE INDEX IF NOT EXISTS ix_disease_symptoms_disease_symptom ON disease_symptoms(disease_id, symptom_id);

-- EmbeddingMetadata indexes
CREATE INDEX IF NOT EXISTS ix_embedding_metadata_cui ON embedding_metadata(cui);

-- DiagnosticPrediction indexes
CREATE INDEX IF NOT EXISTS ix_diagnostic_predictions_patient_id ON diagnostic_predictions(patient_id);
CREATE INDEX IF NOT EXISTS ix_diagnostic_predictions_created_at ON diagnostic_predictions(created_at);
CREATE INDEX IF NOT EXISTS ix_diagnostic_predictions_patient_created ON diagnostic_predictions(patient_id, created_at);

-- ============================================================================
-- Data Validation Comments
-- ============================================================================

-- CUI Format: C\d{7} (7-digit number with 'C' prefix, e.g., C0001175)
-- Association scores: Range 0.0-1.0 representing strength of disease-symptom relationship
-- Confidence scores: Range 0.0-100.0 representing prediction confidence percentage
-- Language codes: ISO 639-1 two-letter codes (e.g., 'en', 'es', 'fr')

-- ============================================================================
-- Migration Complete
-- ============================================================================
