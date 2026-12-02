# Requirements Document

## Introduction

The Diagnostic Assistant feature integrates Sytora's UMLS-based symptom-disease classifier into the Arundhathi Institute of Medical Sciences & Hospital (AIMS) platform. The feature provides clinical staff with disease predictions based on patient symptoms entered during triage, displaying top differential diagnoses with confidence scores alongside existing patient data. The integration uses Multinomial Naive Bayes classification with CUI2Vec embeddings on UMLS-coded medical terminology to generate predictions automatically when triage data is complete.

## Glossary

- **Diagnostic_Assistant**: The integrated system component that generates and displays disease predictions
- **Sytora**: The external UMLS-coded symptom-disease classifier using Naive Bayes and CUI2Vec embeddings
- **UMLS**: Unified Medical Language System - standardized medical terminology system
- **CUI**: Concept Unique Identifier - UMLS standard identifier for medical concepts
- **CUI2Vec**: Pre-trained embedding model for medical concepts in vector space
- **Triage_Engine**: Existing AIMS component that collects patient symptoms and severity assessment
- **Patient_Record**: The complete data structure containing demographics, triage data, and diagnostic predictions
- **Confidence_Score**: Percentage value (0-100%) indicating prediction certainty
- **Prediction_Request**: API request containing patient symptoms in UMLS-coded format
- **Prediction_Response**: API response containing ranked disease predictions with confidence scores
- **Disease_Index**: SQLite database containing UMLS diseases, symptoms, and their relationships
- **Clinical_Staff**: Healthcare providers using AIMS to assess and treat patients

## Requirements

### Requirement 1: Automated Prediction Generation

**User Story:** As a clinical staff member, I want disease predictions to generate automatically when triage is complete, so that I can review potential diagnoses without additional steps.

#### Acceptance Criteria

1.1. WHEN a patient triage record is marked complete, THE Diagnostic_Assistant SHALL generate disease predictions within 2 seconds

1.2. WHEN generating predictions, THE Diagnostic_Assistant SHALL use all UMLS-coded symptoms from the triage record

1.3. WHEN triage data is incomplete or contains no symptoms, THE Diagnostic_Assistant SHALL return an empty prediction set without error

1.4. WHEN prediction generation fails due to service unavailability, THE Diagnostic_Assistant SHALL log the error and return an empty prediction set

1.5. THE Diagnostic_Assistant SHALL generate predictions using the Multinomial Naive Bayes classifier trained on UMLS disease-symptom relationships

### Requirement 2: Prediction Result Filtering and Ranking

**User Story:** As a clinical staff member, I want to see only high-confidence predictions ranked by likelihood, so that I can focus on the most probable diagnoses.

#### Acceptance Criteria

2.1. THE Diagnostic_Assistant SHALL return at most 5 disease predictions per patient

2.2. THE Diagnostic_Assistant SHALL exclude predictions with confidence scores below 15 percent

2.3. THE Diagnostic_Assistant SHALL order predictions by confidence score in descending order

2.4. WHEN fewer than 5 predictions exceed the 15 percent threshold, THE Diagnostic_Assistant SHALL return only those predictions that meet the threshold

2.5. THE Diagnostic_Assistant SHALL include both the UMLS CUI and human-readable disease name for each prediction

### Requirement 3: Disease Knowledge Base

**User Story:** As a system administrator, I want the full UMLS disease dataset available for predictions, so that the system can recognize a comprehensive range of conditions.

#### Acceptance Criteria

3.1. THE Disease_Index SHALL contain all diseases from the UMLS Metathesaurus

3.2. THE Disease_Index SHALL contain all symptoms from the UMLS Metathesaurus

3.3. THE Disease_Index SHALL maintain disease-symptom relationships with association frequencies

3.4. THE Disease_Index SHALL store data in SQLite tables: diseases, symptoms, and disease_symptoms

3.5. WHEN the Disease_Index is queried, THE Diagnostic_Assistant SHALL retrieve results within 500 milliseconds

3.6. THE system SHALL provide a conversion script that transforms Sytora CSV data into the Disease_Index schema

### Requirement 4: CUI2Vec Embedding Integration

**User Story:** As a system architect, I want CUI2Vec embeddings stored efficiently, so that the system balances query performance with storage overhead.

#### Acceptance Criteria

4.1. THE system SHALL store CUI2Vec embedding metadata in SQLite with references to embedding vectors

4.2. THE system SHALL store actual embedding vectors in a separate binary file format

4.3. WHEN loading embeddings, THE Diagnostic_Assistant SHALL use the SQLite index to locate vectors in the binary file

4.4. THE system SHALL support embedding dimensionality of 500 dimensions per CUI

4.5. WHEN embeddings for a CUI are unavailable, THE Diagnostic_Assistant SHALL fall back to term-frequency-based similarity

### Requirement 5: Frontend Display Integration

**User Story:** As a clinical staff member, I want to see disease predictions in the patient drawer, so that I can review diagnoses while viewing other patient information.

#### Acceptance Criteria

5.1. WHEN a patient record is opened, THE system SHALL display disease predictions in a "Diagnostic Assistant" section within the Patient_Drawer component

5.2. THE Diagnostic_Assistant display SHALL show each prediction's disease name and confidence score as a percentage

5.3. THE Diagnostic_Assistant display SHALL visually distinguish predictions by confidence level using color coding

5.4. WHEN no predictions are available, THE Diagnostic_Assistant display SHALL show a message indicating no predictions were generated

5.5. THE Diagnostic_Assistant display SHALL appear below the triage snapshot section in the Patient_Drawer

5.6. THE Diagnostic_Assistant display SHALL include a disclaimer stating predictions are advisory only and require clinical validation

### Requirement 6: Backend API Endpoints

**User Story:** As a frontend developer, I want REST API endpoints for prediction operations, so that I can retrieve and display diagnostic predictions.

#### Acceptance Criteria

6.1. THE system SHALL provide a GET endpoint at `/api/diagnostic/predictions/{patient_id}` that returns predictions for a specific patient

6.2. THE system SHALL provide a POST endpoint at `/api/diagnostic/predict` that accepts symptom lists and returns predictions

6.3. WHEN the GET endpoint is called with a valid patient ID, THE system SHALL return the most recent prediction set for that patient

6.4. WHEN the GET endpoint is called with an invalid patient ID, THE system SHALL return HTTP 404 status

6.5. WHEN the POST endpoint receives a prediction request, THE system SHALL validate that symptoms are UMLS CUIs

6.6. WHEN the POST endpoint receives invalid CUIs, THE system SHALL return HTTP 400 status with error details

### Requirement 7: Data Persistence

**User Story:** As a clinical staff member, I want diagnostic predictions saved with patient records, so that I can review historical predictions and track diagnostic reasoning over time.

#### Acceptance Criteria

7.1. THE system SHALL create a diagnostic_predictions table in SQLite with fields: id, patient_id, predicted_cui, disease_name, confidence_score, created_at

7.2. WHEN predictions are generated, THE system SHALL store all predictions meeting the confidence threshold in the diagnostic_predictions table

7.3. WHEN storing predictions, THE system SHALL associate them with the patient_id and timestamp

7.4. THE system SHALL retain all historical predictions for audit and review purposes

7.5. WHEN retrieving predictions via API, THE system SHALL return only the most recent prediction set by default

### Requirement 8: Type Safety and Schema Validation

**User Story:** As a developer, I want TypeScript types and Pydantic schemas for diagnostic data, so that the system prevents type errors and validates data at API boundaries.

#### Acceptance Criteria

8.1. THE system SHALL define a DiagnosticPrediction TypeScript interface containing: cui, diseaseName, confidenceScore, createdAt

8.2. THE system SHALL add a diagnosticPredictions field to the Patient TypeScript interface

8.3. THE system SHALL define Pydantic schemas for prediction request and response in `backend/app/schemas/diagnostic.py`

8.4. WHEN API requests are received, THE system SHALL validate request bodies against Pydantic schemas

8.5. WHEN validation fails, THE system SHALL return HTTP 422 status with validation error details

### Requirement 9: Non-Intrusive Integration

**User Story:** As a system maintainer, I want diagnostic predictions to integrate without modifying the triage engine, so that existing functionality remains stable and testable.

#### Acceptance Criteria

9.1. THE Diagnostic_Assistant SHALL NOT modify existing Triage_Engine code

9.2. THE Diagnostic_Assistant SHALL retrieve triage data through read-only database queries

9.3. WHEN the Diagnostic_Assistant service is unavailable, THE Triage_Engine SHALL continue normal operation

9.4. THE system SHALL implement diagnostic predictions as a separate API module in `backend/app/api/diagnostic.py`

9.5. THE system SHALL implement diagnostic models as a separate module in `backend/app/models/diagnostic.py`

### Requirement 10: Multilingual Support Foundation

**User Story:** As a product manager, I want the system architecture to support future multilingual disease names, so that we can serve non-English speaking clinical staff.

#### Acceptance Criteria

10.1. THE Disease_Index schema SHALL include a language_code field in the diseases table

10.2. THE system SHALL initially populate disease names in English only

10.3. THE Disease_Index schema SHALL support multiple translations of the same CUI

10.4. THE API endpoints SHALL accept an optional language parameter for future use

10.5. WHEN no translation exists for the requested language, THE system SHALL fall back to English

### Requirement 11: UMLS Licensing Compliance

**User Story:** As a legal compliance officer, I want UMLS usage documented, so that the organization meets licensing requirements.

#### Acceptance Criteria

11.1. THE system SHALL include documentation in README.md stating that UMLS data requires a UMLS license

11.2. THE documentation SHALL provide a link to the UMLS license agreement at https://uts.nlm.nih.gov/uts/

11.3. THE documentation SHALL state that users must obtain their own UMLS license before using the diagnostic assistant

11.4. THE repository SHALL NOT include UMLS data files directly

11.5. THE conversion script SHALL check for the presence of Sytora CSV files and display license requirements if files are missing

### Requirement 12: Testing and Validation

**User Story:** As a quality assurance engineer, I want automated tests for prediction accuracy and integration, so that I can verify the diagnostic assistant works correctly.

#### Acceptance Criteria

12.1. THE system SHALL include backend unit tests for the prediction algorithm in `backend/tests/test_diagnostic.py`

12.2. THE system SHALL include backend integration tests that verify end-to-end prediction flow from API request to database storage

12.3. THE system SHALL include frontend component tests for DiagnosticAssistant display logic

12.4. THE tests SHALL verify that predictions meet the 2-second performance requirement

12.5. THE tests SHALL use mock UMLS data to avoid licensing issues in the test suite
