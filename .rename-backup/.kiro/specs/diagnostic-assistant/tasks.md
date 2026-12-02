# Implementation Plan: Diagnostic Assistant Integration

## Overview

This implementation plan integrates Sytora's UMLS-based diagnostic predictions into AIMS. The plan follows a bottom-up approach: first establishing the data layer (database schema and conversion script), then building the backend prediction service and API endpoints, and finally creating the frontend display component. Each task builds incrementally with checkpoints to ensure stability.

## Tasks

- [x] 1. Set up database schema and SQLAlchemy models
  - Create `backend/app/models/diagnostic.py` with Disease, Symptom, DiseaseSymptom, EmbeddingMetadata, and DiagnosticPredictionModel classes
  - Add tables: diseases, symptoms, disease_symptoms, embedding_metadata, diagnostic_predictions
  - Create indexes for performance: disease CUI+language, symptom CUI, disease-symptom junction, patient+timestamp
  - Add migration script in `backend/migrations/add_diagnostic_tables.sql`
  - _Requirements: 3.4, 7.1, 10.1_

- [x] 2. Create Pydantic schemas for API validation
  - Create `backend/app/schemas/diagnostic.py` with PredictionRequest, DiagnosticPrediction, PredictionResponse, and PredictionCreate schemas
  - Implement CUI format validation (regex: `^C\d{7}$`)
  - Add field validation for confidence scores (0-100 range)
  - _Requirements: 8.3, 8.4, 6.5_

- [x] 3. Implement data conversion script
  - [x] 3.1 Create conversion script skeleton in `backend/scripts/convert_sytora_to_sqlite.py`
    - Implement CSV parser for diseases.csv, symptoms.csv, disease_symptoms.csv
    - Add UMLS license check and display requirements if files missing
    - Implement progress logging for conversion steps
    - _Requirements: 3.6, 11.5_
  
  - [ ]* 3.2 Write property test for CSV conversion correctness
    - **Property 6: CSV Conversion Correctness**
    - **Validates: Requirements 3.6**
    - For any valid CSV row, verify all fields are preserved and correctly typed in database records
  
  - [x] 3.3 Implement CUI2Vec embedding conversion
    - Parse cui2vec.txt embeddings file
    - Create binary embedding file (cui2vec_embeddings.bin) with contiguous float32 vectors
    - Populate embedding_metadata table with CUI → (offset, dimension) mappings
    - Verify 500-dimension vector format
    - _Requirements: 4.1, 4.2, 4.4_
  
  - [ ]* 3.4 Write property test for embedding dimensionality
    - **Property 7: Embedding Dimensionality**
    - **Validates: Requirements 4.4**
    - For any loaded embedding, verify vector length equals 500 dimensions

- [x] 4. Checkpoint - Verify data layer setup
  - Run migration script and verify tables created
  - Test conversion script with sample CSV files
  - Verify database schema correctness and indexes exist
  - Ensure all tests pass, ask the user if questions arise.

- [x] 5. Implement CUI2Vec embedding loader
  - [x] 5.1 Create embedding loader class in `backend/app/services/embedding_loader.py`
    - Implement `load_embedding(cui: str)` with SQLite index lookup and binary file read
    - Add LRU cache for frequently accessed embeddings (max 1000 entries)
    - Implement fallback return None when embeddings unavailable
    - _Requirements: 4.3, 4.5_
  
  - [x] 5.2 Implement semantic similarity computation
    - Create `compute_semantic_similarity(symptom_cuis, disease_cui)` function
    - Calculate cosine similarity between averaged symptom embeddings and disease embedding
    - Handle missing embeddings gracefully (return 0.0)
    - _Requirements: 4.5_
  
  - [ ]* 5.3 Write unit tests for embedding loader
    - Test successful embedding load with valid CUI
    - Test fallback behavior when CUI not found
    - Test cache effectiveness
    - Test binary file reading at correct offsets

- [x] 6. Implement Multinomial Naive Bayes prediction algorithm
  - [x] 6.1 Create prediction service in `backend/app/services/prediction_service.py`
    - Implement `predict_diseases(symptom_cuis: List[str])` function
    - Load disease priors (initially uniform distribution)
    - Compute likelihoods from disease_symptoms frequencies
    - Apply Laplace smoothing for unseen symptom-disease pairs
    - Enhance with CUI2Vec semantic similarity when available
    - Compute posterior probabilities using Bayes' theorem
    - Normalize confidence scores to sum to 100%
    - _Requirements: 1.2, 1.5, 2.5_
  
  - [ ]* 6.2 Write property test for symptom inclusion
    - **Property 1: All Symptoms Included in Prediction Input**
    - **Validates: Requirements 1.2**
    - For any symptom list, verify all symptoms are passed to classifier without modification
  
  - [x] 6.3 Implement confidence filtering and ranking
    - Filter predictions with confidence < 15%
    - Sort predictions by confidence score descending
    - Limit results to top 5 predictions
    - _Requirements: 2.1, 2.2, 2.3, 2.4_
  
  - [ ]* 6.4 Write property tests for prediction constraints
    - **Property 2: Maximum Five Predictions** - verify len(predictions) <= 5
    - **Property 3: Minimum Confidence Threshold** - verify all scores >= 15%
    - **Property 4: Descending Confidence Order** - verify scores are sorted descending
    - **Property 5: Complete Prediction Structure** - verify CUI and diseaseName present
    - **Validates: Requirements 2.1, 2.2, 2.3, 2.5**
  
  - [ ]* 6.5 Write unit tests for prediction algorithm
    - Test with various symptom combinations (1, 3, 10 symptoms)
    - Test with symptoms that have no disease associations
    - Test performance with realistic dataset (measure <2 second target)
    - Test prediction accuracy with known symptom-disease pairs
    - _Requirements: 1.1, 12.4_

- [x] 7. Checkpoint - Verify prediction engine works
  - Test prediction service with mock data
  - Verify performance meets <2 second requirement
  - Verify confidence filtering and ranking correctness
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 8. Implement database service for prediction storage
  - Create `backend/app/services/database_service.py` with DatabaseService class
  - Implement `save_predictions(patient_id, predictions)` to store prediction sets with timestamps
  - Implement `get_latest_predictions(patient_id)` to retrieve most recent predictions
  - Implement `query_disease_symptoms(disease_cui)` for disease-symptom relationships
  - Implement `query_symptom_diseases(symptom_cuis)` for symptom-disease lookups
  - _Requirements: 7.2, 7.3, 7.5, 6.3_
  
  - [ ]* 8.1 Write property tests for prediction persistence
    - **Property 10: Prediction Persistence** - verify all predictions stored in database
    - **Property 11: Prediction Metadata Completeness** - verify patient_id and created_at present
    - **Validates: Requirements 7.2, 7.3**
  
  - [ ]* 8.2 Write integration tests for database service
    - Test save and retrieve round-trip
    - Test retrieving latest predictions when multiple sets exist
    - Test database query performance (<500ms requirement)
    - _Requirements: 3.5_

- [x] 9. Implement diagnostic API endpoints
  - [x] 9.1 Create API router in `backend/app/api/diagnostic.py`
    - Implement GET `/api/diagnostic/predictions/{patient_id}` endpoint
    - Implement POST `/api/diagnostic/predict` endpoint
    - Add input validation using Pydantic schemas
    - Add error handling for 404, 400, 422, 500 status codes
    - Measure and return prediction_time_ms in response
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 8.5_
  
  - [x] 9.2 Register diagnostic router in main API aggregator
    - Import diagnostic router in `backend/app/api/api.py`
    - Add router with `/diagnostic` prefix
    - Ensure proper error handling propagation
    - _Requirements: 9.4_
  
  - [ ]* 9.3 Write integration tests for API endpoints
    - Test GET endpoint with valid patient ID
    - Test GET endpoint with invalid patient ID (verify 404)
    - Test POST endpoint with valid symptom CUIs
    - Test POST endpoint with invalid CUI format (verify 400)
    - Test POST endpoint with missing fields (verify 422)
    - Test end-to-end flow: POST prediction → verify database storage → GET prediction
    - _Requirements: 12.2_

- [x] 10. Checkpoint - Verify backend API complete
  - Test all API endpoints with curl or Postman
  - Verify predictions are stored and retrieved correctly
  - Check error handling for all edge cases
  - Ensure all tests pass, ask the user if questions arise.

- [x] 11. Add TypeScript types for diagnostic predictions
  - Extend `src/types/index.ts` with DiagnosticPrediction interface
  - Add diagnosticPredictions field to Patient interface
  - Add PredictionRequestPayload and PredictionResponsePayload interfaces
  - _Requirements: 8.1, 8.2_

- [x] 12. Implement DiagnosticAssistant frontend component
  - [x] 12.1 Create DiagnosticAssistant component in `src/components/common/DiagnosticAssistant.tsx`
    - Implement useEffect hook to fetch predictions on patient ID change
    - Add loading, error, and empty states
    - Fetch predictions from `/api/diagnostic/predictions/{patient_id}`
    - Handle 404 responses gracefully (show empty state)
    - Display disclaimer about advisory nature of predictions
    - _Requirements: 5.1, 5.4, 5.6_
  
  - [x] 12.2 Create PredictionCard subcomponent
    - Display disease name and confidence score formatted as percentage with one decimal
    - Apply color-coded CSS classes based on confidence level (high: >=50%, medium: >=30%, low: >=15%)
    - Display CUI code for reference
    - _Requirements: 5.2, 5.3_
  
  - [ ]* 12.3 Write property tests for prediction display
    - **Property 8: Prediction Display Completeness** - verify disease name and percentage in rendered HTML
    - **Property 9: Confidence Level Styling** - verify CSS class matches confidence thresholds
    - **Validates: Requirements 5.2, 5.3**
  
  - [ ]* 12.4 Write component tests for DiagnosticAssistant
    - Test rendering with predictions (mock API response)
    - Test empty state when no predictions available
    - Test loading state during fetch
    - Test error state when API fails
    - Test confidence level color coding for all thresholds
    - _Requirements: 12.3_

- [x] 13. Integrate DiagnosticAssistant into PatientDrawer
  - Open `src/components/common/PatientDrawer.tsx`
  - Import DiagnosticAssistant component
  - Add DiagnosticAssistant below TriageSnapshot section
  - Pass patientId prop from PatientDrawer context
  - Ensure no modifications to existing triage engine code
  - _Requirements: 5.5, 9.1, 9.3_

- [x] 14. Add CSS styling for diagnostic components
  - Create styles for prediction cards with confidence color coding
  - Add green border for high confidence (>=50%)
  - Add yellow border for medium confidence (>=30%)
  - Add orange border for low confidence (>=15%)
  - Style disclaimer banner
  - Ensure responsive design for mobile screens (>=320px)
  - Support light and dark mode color schemes
  - _Requirements: 5.3_

- [x] 15. Checkpoint - Verify frontend integration
  - Test DiagnosticAssistant renders correctly in PatientDrawer
  - Verify predictions display with correct styling
  - Test loading, error, and empty states
  - Verify responsive design on mobile
  - Test dark mode compatibility
  - Ensure all tests pass, ask the user if questions arise.

- [x] 16. Add UMLS licensing documentation
  - Update `README.md` with UMLS licensing section
  - State that UMLS data requires license from NLM
  - Provide link to https://uts.nlm.nih.gov/uts/
  - Explain that users must obtain their own license
  - Document data conversion process steps
  - Add UMLS data files to `.gitignore`
  - _Requirements: 11.1, 11.2, 11.3, 11.4_

- [x] 17. Add environment configuration
  - Create example config in `backend/.env.example`
  - Add variables: DIAGNOSTIC_ENABLED, CUI2VEC_PATH, PREDICTION_TIMEOUT_SECONDS, CONFIDENCE_THRESHOLD, MAX_PREDICTIONS
  - Document configuration options in README
  - Implement config loading in `backend/app/config.py`

- [x] 18. Final integration testing and validation
  - [x] 18.1 Run full conversion pipeline with real Sytora data
    - Obtain UMLS license and download Sytora dataset
    - Run conversion script and verify all data imported
    - Check disease count, symptom count, relationship count
    - Verify embedding file created and indexed
  
  - [x] 18.2 End-to-end testing
    - Start backend server and verify `/api/diagnostic` endpoints respond
    - Start frontend dev server and open PatientDrawer
    - Create test patient with triage symptoms
    - Verify predictions generate and display correctly
    - Test prediction performance (<2 seconds)
    - Verify predictions persist in database
  
  - [ ]* 18.3 Run full test suite
    - Execute backend unit tests: `pytest backend/tests/test_diagnostic.py`
    - Execute backend integration tests
    - Execute frontend component tests
    - Execute property-based tests
    - Verify all tests pass and coverage is adequate
    - _Requirements: 12.1, 12.2, 12.3, 12.5_

- [x] 19. Final checkpoint - Complete feature validation
  - Verify all requirements are implemented
  - Verify all correctness properties are tested
  - Review code for security issues (input validation, SQL injection prevention)
  - Verify performance requirements met (<2s prediction, <500ms queries)
  - Test on multiple browsers and screen sizes
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP (though strongly recommended for production)
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation and early detection of issues
- Property-based tests validate universal correctness properties across random inputs
- Integration tests verify end-to-end data flow
- The implementation does NOT modify existing triage engine code (non-intrusive integration)
- UMLS data files must be obtained separately due to licensing requirements
- Use mock UMLS data in tests to avoid license issues in CI/CD pipeline

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1", "2"] },
    { "id": 1, "tasks": ["3.1"] },
    { "id": 2, "tasks": ["3.2", "3.3"] },
    { "id": 3, "tasks": ["3.4"] },
    { "id": 4, "tasks": ["4"] },
    { "id": 5, "tasks": ["5.1", "5.2"] },
    { "id": 6, "tasks": ["5.3"] },
    { "id": 7, "tasks": ["6.1"] },
    { "id": 8, "tasks": ["6.2", "6.3"] },
    { "id": 9, "tasks": ["6.4", "6.5"] },
    { "id": 10, "tasks": ["7"] },
    { "id": 11, "tasks": ["8.1", "8.2"] },
    { "id": 12, "tasks": ["9.1"] },
    { "id": 13, "tasks": ["9.2"] },
    { "id": 14, "tasks": ["9.3"] },
    { "id": 15, "tasks": ["10"] },
    { "id": 16, "tasks": ["11"] },
    { "id": 17, "tasks": ["12.1", "12.2"] },
    { "id": 18, "tasks": ["12.3", "12.4"] },
    { "id": 19, "tasks": ["13", "14"] },
    { "id": 20, "tasks": ["15"] },
    { "id": 21, "tasks": ["16", "17"] },
    { "id": 22, "tasks": ["18.1"] },
    { "id": 23, "tasks": ["18.2"] },
    { "id": 24, "tasks": ["18.3"] },
    { "id": 25, "tasks": ["19"] }
  ]
}
```
