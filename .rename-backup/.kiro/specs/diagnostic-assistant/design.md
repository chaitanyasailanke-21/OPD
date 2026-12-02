# Design Document

## Overview

The Diagnostic Assistant integrates Sytora's UMLS-based disease prediction system into AIMS without modifying the existing triage engine. The design follows a layered architecture: a backend prediction service using Multinomial Naive Bayes with CUI2Vec embeddings, a SQLite-based disease knowledge base, REST API endpoints for prediction requests, and a React frontend component that displays ranked differential diagnoses in the patient drawer.

## Architecture

### High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     Frontend (React + TS)                    │
├─────────────────────────────────────────────────────────────┤
│  PatientDrawer                                               │
│    ├─── TriageSnapshot (existing)                           │
│    └─── DiagnosticAssistant (new)                          │
│            └─── PredictionCard[] (displays ranked diseases)  │
└─────────────────────────────────────────────────────────────┘
                            │
                            │ HTTP REST API
                            ▼
┌─────────────────────────────────────────────────────────────┐
│              Backend API (FastAPI + Python)                  │
├─────────────────────────────────────────────────────────────┤
│  /api/diagnostic/                                            │
│    ├─── GET /predictions/{patient_id}                       │
│    └─── POST /predict                                        │
│           │                                                   │
│           ├──▶ PredictionService                            │
│           │     ├─── MultinomialNBClassifier                │
│           │     ├─── CUI2VecEmbedding                       │
│           │     └─── ConfidenceFilter                       │
│           │                                                   │
│           └──▶ DatabaseService                              │
│                 ├─── save_predictions()                      │
│                 └─── get_latest_predictions()               │
└─────────────────────────────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                   Data Layer (SQLite)                        │
├─────────────────────────────────────────────────────────────┤
│  Tables:                                                     │
│    ├─── diseases (id, cui, name, language_code)            │
│    ├─── symptoms (id, cui, name)                           │
│    ├─── disease_symptoms (disease_id, symptom_id, freq)    │
│    ├─── embedding_metadata (cui, offset, dimension)        │
│    └─── diagnostic_predictions (id, patient_id, cui,       │
│                                  disease_name, confidence,   │
│                                  created_at)                 │
│                                                              │
│  Binary File:                                                │
│    └─── cui2vec_embeddings.bin (500-dim vectors)           │
└─────────────────────────────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                  Data Conversion Script                      │
├─────────────────────────────────────────────────────────────┤
│  convert_sytora_to_sqlite.py                                │
│    ├─── parse_disease_csv()                                 │
│    ├─── parse_symptom_csv()                                 │
│    ├─── parse_embeddings()                                  │
│    └─── populate_database()                                 │
└─────────────────────────────────────────────────────────────┘
```

## Components and Interfaces

### Component Responsibilities

**DiagnosticAssistant Component (Frontend)**
- Displays disease predictions within PatientDrawer
- Fetches predictions from `/api/diagnostic/predictions/{patient_id}`
- Renders prediction cards with disease names and confidence scores
- Color-codes predictions by confidence level (high: green, medium: yellow, low: orange)
- Shows disclaimer about advisory nature of predictions
- Handles loading states and error messages

**Diagnostic API Module (Backend)**
- `GET /api/diagnostic/predictions/{patient_id}`: Returns latest predictions for a patient
- `POST /api/diagnostic/predict`: Generates predictions from symptom list
- Validates input (patient exists, CUIs are valid)
- Calls PredictionService for classification
- Stores predictions in database
- Returns HTTP 404 for invalid patient IDs, 400 for invalid CUIs, 422 for validation errors

**PredictionService**
- Core prediction logic using Multinomial Naive Bayes
- Accepts list of UMLS CUI codes representing symptoms
- Loads disease-symptom probabilities from Disease_Index
- Retrieves CUI2Vec embeddings for semantic similarity
- Computes posterior probabilities for all diseases
- Filters predictions by 15% confidence threshold
- Ranks predictions by confidence score
- Returns top 5 predictions
- Performance target: <2 seconds per prediction

**CUI2VecEmbedding Module**
- Loads embedding metadata from SQLite
- Reads 500-dimensional vectors from binary file
- Uses SQLite index to locate vector offsets
- Falls back to term-frequency similarity when embeddings unavailable
- Caches frequently accessed embeddings in memory

**DatabaseService**
- `save_predictions(patient_id, predictions)`: Stores prediction set with timestamp
- `get_latest_predictions(patient_id)`: Retrieves most recent predictions
- `query_disease_symptoms(disease_cui)`: Gets symptoms for a disease with frequencies
- `query_symptom_diseases(symptom_cuis)`: Gets diseases associated with symptoms
- Uses SQLAlchemy ORM for type-safe database access

**Data Conversion Script**
- Reads Sytora CSV files: diseases.csv, symptoms.csv, disease_symptoms.csv, cui2vec.txt
- Validates CSV structure and data types
- Transforms to SQLite schema
- Writes CUI2Vec embeddings to binary file with index
- Checks for UMLS license and displays requirements if files missing
- Logs conversion progress and errors

## Data Models

### TypeScript Types (Frontend)

```typescript
// src/types/index.ts additions

interface DiagnosticPrediction {
  cui: string;                    // UMLS Concept Unique Identifier
  diseaseName: string;            // Human-readable disease name
  confidenceScore: number;        // Percentage (0-100)
  createdAt: string;              // ISO 8601 timestamp
}

// Add to existing Patient interface
interface Patient {
  // ... existing fields
  diagnosticPredictions?: DiagnosticPrediction[];
}

interface PredictionRequestPayload {
  symptomCuis: string[];          // List of UMLS CUIs for symptoms
  patientId?: number;             // Optional patient ID for storage
}

interface PredictionResponsePayload {
  predictions: DiagnosticPrediction[];
  generatedAt: string;
  predictionTimeMs: number;       // Performance metric
}
```

### Pydantic Schemas (Backend)

```python
# backend/app/schemas/diagnostic.py

from pydantic import BaseModel, Field, validator
from typing import List, Optional
from datetime import datetime

class PredictionRequest(BaseModel):
    symptom_cuis: List[str] = Field(..., min_items=1, max_items=50)
    patient_id: Optional[int] = None
    
    @validator('symptom_cuis')
    def validate_cuis(cls, v):
        # Validate UMLS CUI format: C + 7 digits
        import re
        cui_pattern = re.compile(r'^C\d{7}$')
        for cui in v:
            if not cui_pattern.match(cui):
                raise ValueError(f'Invalid CUI format: {cui}')
        return v

class DiagnosticPrediction(BaseModel):
    cui: str
    disease_name: str
    confidence_score: float = Field(..., ge=0.0, le=100.0)
    created_at: datetime

class PredictionResponse(BaseModel):
    predictions: List[DiagnosticPrediction]
    generated_at: datetime
    prediction_time_ms: int

class PredictionCreate(BaseModel):
    patient_id: int
    predicted_cui: str
    disease_name: str
    confidence_score: float
```

### SQLAlchemy Models (Backend)

```python
# backend/app/models/diagnostic.py

from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, Index
from sqlalchemy.orm import relationship
from app.database import Base
from datetime import datetime

class Disease(Base):
    __tablename__ = "diseases"
    
    id = Column(Integer, primary_key=True, index=True)
    cui = Column(String, unique=False, index=True)  # Not unique - same CUI, multiple languages
    name = Column(String, nullable=False)
    language_code = Column(String(2), default='en', nullable=False)
    
    __table_args__ = (
        Index('idx_disease_cui_lang', 'cui', 'language_code'),
    )

class Symptom(Base):
    __tablename__ = "symptoms"
    
    id = Column(Integer, primary_key=True, index=True)
    cui = Column(String, unique=True, index=True, nullable=False)
    name = Column(String, nullable=False)

class DiseaseSymptom(Base):
    __tablename__ = "disease_symptoms"
    
    id = Column(Integer, primary_key=True)
    disease_id = Column(Integer, ForeignKey('diseases.id'), nullable=False)
    symptom_id = Column(Integer, ForeignKey('symptoms.id'), nullable=False)
    frequency = Column(Float, nullable=False)  # Association frequency (0.0-1.0)
    
    __table_args__ = (
        Index('idx_disease_symptom', 'disease_id', 'symptom_id'),
    )

class EmbeddingMetadata(Base):
    __tablename__ = "embedding_metadata"
    
    id = Column(Integer, primary_key=True)
    cui = Column(String, unique=True, index=True, nullable=False)
    offset = Column(Integer, nullable=False)      # Byte offset in binary file
    dimension = Column(Integer, default=500)       # Vector dimensionality

class DiagnosticPredictionModel(Base):
    __tablename__ = "diagnostic_predictions"
    
    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey('patients.id'), nullable=False)
    predicted_cui = Column(String, nullable=False)
    disease_name = Column(String, nullable=False)
    confidence_score = Column(Float, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    
    __table_args__ = (
        Index('idx_patient_created', 'patient_id', 'created_at'),
    )
```

### Database Schema

```sql
-- diseases table
CREATE TABLE diseases (
    id INTEGER PRIMARY KEY,
    cui TEXT NOT NULL,
    name TEXT NOT NULL,
    language_code TEXT DEFAULT 'en' NOT NULL
);
CREATE INDEX idx_disease_cui_lang ON diseases(cui, language_code);

-- symptoms table
CREATE TABLE symptoms (
    id INTEGER PRIMARY KEY,
    cui TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL
);
CREATE INDEX idx_symptom_cui ON symptoms(cui);

-- disease_symptoms junction table
CREATE TABLE disease_symptoms (
    id INTEGER PRIMARY KEY,
    disease_id INTEGER NOT NULL,
    symptom_id INTEGER NOT NULL,
    frequency REAL NOT NULL,
    FOREIGN KEY (disease_id) REFERENCES diseases(id),
    FOREIGN KEY (symptom_id) REFERENCES symptoms(id)
);
CREATE INDEX idx_disease_symptom ON disease_symptoms(disease_id, symptom_id);

-- embedding_metadata table
CREATE TABLE embedding_metadata (
    id INTEGER PRIMARY KEY,
    cui TEXT UNIQUE NOT NULL,
    offset INTEGER NOT NULL,
    dimension INTEGER DEFAULT 500
);
CREATE INDEX idx_embedding_cui ON embedding_metadata(cui);

-- diagnostic_predictions table
CREATE TABLE diagnostic_predictions (
    id INTEGER PRIMARY KEY,
    patient_id INTEGER NOT NULL,
    predicted_cui TEXT NOT NULL,
    disease_name TEXT NOT NULL,
    confidence_score REAL NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
    FOREIGN KEY (patient_id) REFERENCES patients(id)
);
CREATE INDEX idx_patient_created ON diagnostic_predictions(patient_id, created_at);
```

## Prediction Algorithm

### Multinomial Naive Bayes Classification

The classifier computes posterior probability P(disease|symptoms) using Bayes' theorem:

```
P(D|S) = P(S|D) * P(D) / P(S)

Where:
- D = disease (CUI)
- S = set of symptoms (CUIs)
- P(S|D) = likelihood of symptoms given disease (from disease_symptoms frequencies)
- P(D) = prior probability of disease (uniform or from prevalence data)
- P(S) = marginal probability of symptoms (normalization constant)
```

### Algorithm Steps

1. **Input Validation**: Verify all symptom CUIs exist in symptoms table
2. **Load Priors**: Get disease prior probabilities (initially uniform)
3. **Compute Likelihoods**: For each disease D:
   - Query disease_symptoms for P(S_i|D) for each symptom S_i
   - Apply Laplace smoothing for unseen symptom-disease pairs
   - Compute joint likelihood: P(S|D) = ∏ P(S_i|D)
4. **Semantic Enhancement** (if CUI2Vec available):
   - Load embeddings for input symptoms and disease-associated symptoms
   - Compute cosine similarity between symptom embeddings
   - Weight likelihoods by semantic similarity
5. **Compute Posteriors**: Calculate P(D|S) for all diseases
6. **Filter**: Remove predictions with confidence < 15%
7. **Rank**: Sort by confidence score descending
8. **Limit**: Return top 5 predictions

### Pseudocode

```python
def predict_diseases(symptom_cuis: List[str]) -> List[Prediction]:
    # Validate inputs
    validate_cuis(symptom_cuis)
    
    # Load disease priors and symptom-disease associations
    diseases = load_all_diseases()
    
    predictions = []
    for disease in diseases:
        # Compute likelihood P(symptoms|disease)
        likelihood = 1.0
        for symptom_cui in symptom_cuis:
            freq = get_symptom_disease_frequency(symptom_cui, disease.cui)
            if freq == 0:
                freq = LAPLACE_SMOOTH  # Smoothing for unseen pairs
            likelihood *= freq
        
        # Enhance with CUI2Vec semantic similarity if available
        if has_embeddings(disease.cui):
            similarity = compute_semantic_similarity(symptom_cuis, disease.cui)
            likelihood *= (1 + similarity)  # Boost by similarity
        
        # Compute posterior (prior assumed uniform)
        posterior = likelihood * disease.prior
        confidence = posterior * 100  # Convert to percentage
        
        if confidence >= 15.0:
            predictions.append(Prediction(
                cui=disease.cui,
                disease_name=disease.name,
                confidence_score=confidence
            ))
    
    # Normalize to sum to 100%
    total = sum(p.confidence_score for p in predictions)
    if total > 0:
        for p in predictions:
            p.confidence_score = (p.confidence_score / total) * 100
    
    # Sort and limit
    predictions.sort(key=lambda p: p.confidence_score, reverse=True)
    return predictions[:5]
```

## CUI2Vec Integration

### Hybrid Storage Strategy

**SQLite Index** (embedding_metadata table):
- Stores CUI → (offset, dimension) mapping
- Enables fast lookup without loading entire embedding file
- Query time: O(log n) with index on cui column

**Binary File** (cui2vec_embeddings.bin):
- Contiguous binary array of float32 vectors
- Format: [vec1_dim1, vec1_dim2, ..., vec1_dim500, vec2_dim1, ...]
- Each embedding: 500 dimensions × 4 bytes = 2000 bytes
- Random access: seek(offset) + read(2000 bytes)

### Loading Algorithm

```python
def load_embedding(cui: str) -> np.ndarray:
    # Query SQLite for offset
    metadata = session.query(EmbeddingMetadata).filter_by(cui=cui).first()
    if not metadata:
        return None  # Trigger fallback
    
    # Read from binary file
    with open('cui2vec_embeddings.bin', 'rb') as f:
        f.seek(metadata.offset)
        vector_bytes = f.read(metadata.dimension * 4)  # 4 bytes per float32
        vector = np.frombuffer(vector_bytes, dtype=np.float32)
    
    return vector
```

### Semantic Similarity Computation

```python
def compute_semantic_similarity(symptom_cuis: List[str], disease_cui: str) -> float:
    # Load embeddings
    symptom_vecs = [load_embedding(cui) for cui in symptom_cuis]
    disease_vec = load_embedding(disease_cui)
    
    # Handle missing embeddings
    symptom_vecs = [v for v in symptom_vecs if v is not None]
    if not symptom_vecs or disease_vec is None:
        return 0.0  # No semantic boost
    
    # Average symptom embeddings
    avg_symptom_vec = np.mean(symptom_vecs, axis=0)
    
    # Cosine similarity
    similarity = np.dot(avg_symptom_vec, disease_vec) / (
        np.linalg.norm(avg_symptom_vec) * np.linalg.norm(disease_vec)
    )
    
    return max(0.0, similarity)  # Clamp to [0, 1]
```

### Fallback Strategy

When CUI2Vec embeddings are unavailable for a CUI:
1. Use term-frequency-based similarity from disease_symptoms table
2. No semantic boost applied to likelihood
3. Classifier still produces valid predictions using base Naive Bayes

## API Interface Design

### Endpoint Specifications

**GET /api/diagnostic/predictions/{patient_id}**

Request:
```
GET /api/diagnostic/predictions/42
Accept: application/json
```

Response (200 OK):
```json
{
  "predictions": [
    {
      "cui": "C0004096",
      "disease_name": "Asthma",
      "confidence_score": 72.5,
      "created_at": "2024-01-15T10:30:00Z"
    },
    {
      "cui": "C0006277",
      "disease_name": "Bronchitis",
      "confidence_score": 18.3,
      "created_at": "2024-01-15T10:30:00Z"
    }
  ],
  "generated_at": "2024-01-15T10:30:00Z",
  "prediction_time_ms": 1250
}
```

Response (404 Not Found):
```json
{
  "detail": "Patient with ID 42 not found"
}
```

**POST /api/diagnostic/predict**

Request:
```json
{
  "symptom_cuis": ["C0010200", "C0015967", "C0239134"],
  "patient_id": 42
}
```

Response (200 OK):
```json
{
  "predictions": [
    {
      "cui": "C0004096",
      "disease_name": "Asthma",
      "confidence_score": 72.5,
      "created_at": "2024-01-15T10:30:00Z"
    }
  ],
  "generated_at": "2024-01-15T10:30:00Z",
  "prediction_time_ms": 1250
}
```

Response (400 Bad Request):
```json
{
  "detail": "Invalid CUI format: X0004096"
}
```

Response (422 Unprocessable Entity):
```json
{
  "detail": [
    {
      "loc": ["body", "symptom_cuis"],
      "msg": "field required",
      "type": "value_error.missing"
    }
  ]
}
```

## Frontend Component Design

### DiagnosticAssistant Component

```typescript
// src/components/common/DiagnosticAssistant.tsx

interface DiagnosticAssistantProps {
  patientId: number;
}

export function DiagnosticAssistant({ patientId }: DiagnosticAssistantProps) {
  const [predictions, setPredictions] = useState<DiagnosticPrediction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchPredictions() {
      try {
        setLoading(true);
        const response = await fetch(`/api/diagnostic/predictions/${patientId}`);
        if (!response.ok) {
          if (response.status === 404) {
            setPredictions([]);
            return;
          }
          throw new Error('Failed to load predictions');
        }
        const data = await response.json();
        setPredictions(data.predictions);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    
    fetchPredictions();
  }, [patientId]);

  if (loading) return <LoadingSpinner />;
  if (error) return <ErrorMessage message={error} />;
  if (predictions.length === 0) {
    return (
      <div className="diagnostic-assistant-empty">
        No diagnostic predictions available for this patient.
      </div>
    );
  }

  return (
    <div className="diagnostic-assistant">
      <h3>Diagnostic Assistant</h3>
      <DisclaimerBanner text="These predictions are advisory only. Clinical validation required." />
      <div className="predictions-list">
        {predictions.map((pred) => (
          <PredictionCard key={pred.cui} prediction={pred} />
        ))}
      </div>
    </div>
  );
}
```

### PredictionCard Component

```typescript
interface PredictionCardProps {
  prediction: DiagnosticPrediction;
}

function PredictionCard({ prediction }: PredictionCardProps) {
  const confidenceLevel = getConfidenceLevel(prediction.confidenceScore);
  
  return (
    <div className={`prediction-card confidence-${confidenceLevel}`}>
      <div className="disease-name">{prediction.diseaseName}</div>
      <div className="confidence-score">
        {prediction.confidenceScore.toFixed(1)}%
      </div>
      <div className="cui-code">{prediction.cui}</div>
    </div>
  );
}

function getConfidenceLevel(score: number): 'high' | 'medium' | 'low' {
  if (score >= 50) return 'high';
  if (score >= 30) return 'medium';
  return 'low';
}
```

### CSS Styling

```css
/* Color coding by confidence level */
.prediction-card.confidence-high {
  border-left: 4px solid #10b981; /* green */
}

.prediction-card.confidence-medium {
  border-left: 4px solid #f59e0b; /* yellow */
}

.prediction-card.confidence-low {
  border-left: 4px solid #f97316; /* orange */
}
```

## Error Handling

### Backend Error Scenarios

| Error Condition | HTTP Status | Response | Handling |
|----------------|-------------|----------|----------|
| Invalid patient ID | 404 | `{"detail": "Patient not found"}` | Return empty predictions on frontend |
| Invalid CUI format | 400 | `{"detail": "Invalid CUI: X123"}` | Validate CUIs before API call |
| Missing required field | 422 | Pydantic validation error | Display validation error to user |
| Database unavailable | 500 | `{"detail": "Database error"}` | Log error, show generic error message |
| Prediction timeout | 500 | `{"detail": "Prediction timeout"}` | Log error, return empty predictions |
| Embedding file missing | 500 | Logged internally | Fall back to base Naive Bayes |

### Frontend Error Handling

```typescript
try {
  const response = await fetch(`/api/diagnostic/predictions/${patientId}`);
  
  if (response.status === 404) {
    // Patient not found - show empty state
    setPredictions([]);
    return;
  }
  
  if (!response.ok) {
    // Server error - show error message
    throw new Error(`Server error: ${response.status}`);
  }
  
  const data = await response.json();
  setPredictions(data.predictions);
} catch (error) {
  // Network error or JSON parse error
  console.error('Failed to load predictions:', error);
  setError('Unable to load diagnostic predictions. Please try again later.');
}
```

## Performance Considerations

### Optimization Strategies

**Database Query Optimization**
- Index on `disease_symptoms(disease_id, symptom_id)` for fast lookup
- Index on `diagnostic_predictions(patient_id, created_at)` for recent predictions query
- Limit query results to necessary columns only
- Use prepared statements to avoid query parsing overhead

**Embedding Load Optimization**
- LRU cache for frequently accessed embeddings (max 1000 entries)
- Batch load embeddings for all diseases in parallel
- Memory-map embedding file for faster random access
- Pre-load common disease embeddings at service startup

**Prediction Performance Target**
- Target: <2 seconds per prediction request
- Breakdown:
  - Database queries: <300ms
  - Embedding loads: <500ms
  - Classification computation: <1000ms
  - Response serialization: <200ms
- Monitor with prediction_time_ms metric in response

**Frontend Performance**
- Lazy load DiagnosticAssistant component (only render when patient drawer opens)
- Cache predictions for 5 minutes to avoid redundant API calls
- Debounce prediction requests if user switches patients rapidly
- Show loading skeleton during fetch

## Security Considerations

**API Security**
- Validate all input CUIs against regex pattern `^C\d{7}$`
- Sanitize patient IDs to prevent SQL injection (use parameterized queries)
- Rate limit prediction endpoint to 10 requests/minute per IP
- Require authentication token for all API endpoints

**Data Privacy**
- Do not log patient symptoms in plain text
- Hash patient IDs in audit logs
- Use HTTPS for all API communication
- Follow HIPAA guidelines for PHI handling

**UMLS Licensing**
- Do not commit UMLS data files to repository
- Include license check in conversion script
- Document license requirements in README
- Provide instructions for obtaining UMLS license

## Testing Strategy

### Unit Tests

**Backend** (`backend/tests/test_diagnostic.py`):
- Test `predict_diseases()` with various symptom combinations
- Test confidence filtering (verify <15% excluded)
- Test ranking (verify descending order)
- Test CUI validation (valid and invalid formats)
- Test embedding fallback (when embeddings unavailable)
- Use mock Disease_Index data to avoid UMLS license issues

**Frontend** (`src/components/common/DiagnosticAssistant.test.tsx`):
- Test component rendering with predictions
- Test empty state rendering
- Test loading state rendering
- Test error state rendering
- Test confidence level color coding
- Mock API responses using MSW or similar

### Integration Tests

**End-to-End Prediction Flow**:
1. Create test patient with triage data
2. POST to `/api/diagnostic/predict` with symptom CUIs
3. Verify predictions stored in database
4. GET `/api/diagnostic/predictions/{patient_id}`
5. Verify predictions match stored data
6. Verify performance <2 seconds

**Database Integration**:
- Test conversion script with sample CSV files
- Verify schema correctness after conversion
- Test query performance on realistic data size

### Property-Based Tests

Property-based testing is not applicable for most of this feature due to the following:
- **External service behavior**: Prediction algorithm depends on UMLS data, not pure logic
- **Infrastructure**: Database schema, API endpoints, file storage are infrastructure concerns
- **UI rendering**: Component display logic is better tested with snapshot/example tests
- **Configuration**: Data conversion and setup are one-time operations

However, the following properties should be tested:

**Property 1**: For any valid symptom list, all symptoms are included in prediction input
- Validates: Requirements 1.2

**Property 2**: For any prediction result, the number of predictions never exceeds 5
- Validates: Requirements 2.1

**Property 3**: For any prediction result, all confidence scores are at least 15%
- Validates: Requirements 2.2

**Property 4**: For any prediction result, predictions are ordered by confidence score descending
- Validates: Requirements 2.3

**Property 5**: For any prediction result, each prediction contains both CUI and disease name
- Validates: Requirements 2.5

**Property 6**: For any valid CSV row, the conversion script correctly transforms it to database records
- Validates: Requirements 3.6

**Property 7**: For any CUI with embeddings, lookup returns a vector of exactly 500 dimensions
- Validates: Requirements 4.4

**Property 8**: For any prediction, the rendered output contains disease name and percentage format
- Validates: Requirements 5.2

**Property 9**: For any prediction, the applied CSS class matches the confidence threshold
- Validates: Requirements 5.3

**Property 10**: For any generated prediction set, all predictions are stored in the database
- Validates: Requirements 7.2

**Property 11**: For any stored prediction, patient_id and created_at fields are present
- Validates: Requirements 7.3

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: All Symptoms Included in Prediction Input

For any list of UMLS symptom CUIs, when generating predictions, the prediction function SHALL receive exactly those CUIs without modification, omission, or addition.

**Validates: Requirements 1.2**

### Property 2: Maximum Five Predictions

For any prediction result returned by the Diagnostic Assistant, the number of predictions SHALL be at most 5.

**Validates: Requirements 2.1**

### Property 3: Minimum Confidence Threshold

For any prediction result returned by the Diagnostic Assistant, every prediction's confidence score SHALL be at least 15 percent.

**Validates: Requirements 2.2**

### Property 4: Descending Confidence Order

For any prediction result containing multiple predictions, the confidence scores SHALL be ordered in descending order such that prediction[i].confidence_score >= prediction[i+1].confidence_score for all adjacent pairs.

**Validates: Requirements 2.3**

### Property 5: Complete Prediction Structure

For any prediction in a prediction result, the prediction SHALL contain both a non-empty CUI field and a non-empty diseaseName field.

**Validates: Requirements 2.5**

### Property 6: CSV Conversion Correctness

For any valid CSV row from Sytora disease/symptom files, when processed by the conversion script, the script SHALL produce a database record with all original fields preserved and correctly typed.

**Validates: Requirements 3.6**

### Property 7: Embedding Dimensionality

For any CUI with available embeddings, when the embedding vector is loaded, the vector length SHALL be exactly 500 dimensions.

**Validates: Requirements 4.4**

### Property 8: Prediction Display Completeness

For any diagnostic prediction, when rendered in the frontend, the output HTML SHALL contain the disease name as text and the confidence score formatted as a percentage with one decimal place.

**Validates: Requirements 5.2**

### Property 9: Confidence Level Styling

For any diagnostic prediction rendered in the frontend, the applied CSS class SHALL be "confidence-high" when score >= 50%, "confidence-medium" when 30% <= score < 50%, and "confidence-low" when 15% <= score < 30%.

**Validates: Requirements 5.3**

### Property 10: Prediction Persistence

For any prediction set generated by the Diagnostic Assistant, when stored in the database, all predictions in the set SHALL appear in the diagnostic_predictions table with matching patient_id.

**Validates: Requirements 7.2**

### Property 11: Prediction Metadata Completeness

For any prediction record in the diagnostic_predictions table, the record SHALL have a non-null patient_id and a non-null created_at timestamp.

**Validates: Requirements 7.3**

## Deployment Considerations

### Database Migration

1. Create migration script: `backend/migrations/add_diagnostic_tables.sql`
2. Run migration on existing hospital.db
3. Verify tables created with correct indexes
4. Test rollback script for safety

### Data Conversion Process

1. Obtain UMLS license from https://uts.nlm.nih.gov/uts/
2. Download Sytora dataset (diseases.csv, symptoms.csv, disease_symptoms.csv, cui2vec.txt)
3. Place CSV files in `backend/data/sytora/` (gitignored)
4. Run conversion script: `python backend/scripts/convert_sytora_to_sqlite.py`
5. Verify conversion: check record counts, sample queries
6. Place cui2vec_embeddings.bin in `backend/data/embeddings/`

### Environment Configuration

Add to `backend/.env`:
```
DIAGNOSTIC_ENABLED=true
CUI2VEC_PATH=./data/embeddings/cui2vec_embeddings.bin
PREDICTION_TIMEOUT_SECONDS=2
CONFIDENCE_THRESHOLD=15.0
MAX_PREDICTIONS=5
```

### Monitoring

- Log prediction request count per hour
- Track average prediction_time_ms
- Alert if prediction time exceeds 3 seconds
- Monitor database query performance
- Track prediction API error rate

## Future Enhancements

**Multilingual Support**
- Add Hindi and Telugu disease names to diseases table
- Accept language parameter in API requests
- Display disease names in user's preferred language

**Improved Priors**
- Incorporate disease prevalence data for better prior probabilities
- Adjust priors based on patient demographics (age, gender, location)

**Explainability**
- Show which symptoms contributed most to each prediction
- Display symptom-disease association strengths
- Provide differential diagnosis reasoning

**Active Learning**
- Track which predictions clinicians confirm/reject
- Retrain classifier on confirmed cases
- Improve confidence calibration over time

**Performance Optimization**
- Pre-compute disease-symptom matrices at startup
- Use FAISS for efficient embedding similarity search
- Cache common symptom combinations

## Appendix: UMLS Licensing

The Diagnostic Assistant requires UMLS data, which is licensed by the U.S. National Library of Medicine (NLM). Users must:

1. Register for a UMLS account at https://uts.nlm.nih.gov/uts/
2. Accept the UMLS Metathesaurus License Agreement
3. Download UMLS data files using provided credentials
4. Never redistribute UMLS data files

This codebase does NOT include UMLS data. Users must obtain their own license and download the data separately before using the Diagnostic Assistant feature.
