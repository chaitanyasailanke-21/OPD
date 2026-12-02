# Database Migrations

This directory contains SQL migration scripts for the Government Hospital database.

## Migration Files

### add_diagnostic_tables.sql

Creates the database schema for the Diagnostic Assistant feature.

**Tables created:**
- `diseases` - Disease entities with CUI identifiers
- `symptoms` - Symptom entities with CUI identifiers  
- `disease_symptoms` - Association table linking diseases to symptoms
- `embedding_metadata` - Metadata for vector embeddings
- `diagnostic_predictions` - AI diagnostic predictions for patients

**Indexes created:**
- Disease: (cui, language) for multilingual lookups
- Symptom: (cui) for fast lookups
- DiseaseSymptom: (disease_id, symptom_id) for relationship queries
- DiagnosticPrediction: (patient_id, created_at) for patient history
- EmbeddingMetadata: (cui) for embedding lookups

## Applying Migrations

### Method 1: SQLite Command Line

```bash
cd backend
sqlite3 hospital.db < migrations/add_diagnostic_tables.sql
```

### Method 2: SQLAlchemy (Programmatic)

```python
from app.database import Base, engine
from app.models.diagnostic import (
    Disease, Symptom, DiseaseSymptom, 
    EmbeddingMetadata, DiagnosticPrediction
)

# Create all tables
Base.metadata.create_all(bind=engine)
```

### Method 3: Python Script

```bash
cd backend
python -c "from app.database import Base, engine; from app.models import diagnostic; Base.metadata.create_all(bind=engine)"
```

## Verifying Migration

After applying the migration, verify tables were created:

```bash
sqlite3 hospital.db ".tables"
```

You should see the new tables listed:
- diseases
- symptoms
- disease_symptoms
- embedding_metadata
- diagnostic_predictions

## Schema Details

### CUI Format
All CUI (Concept Unique Identifier) fields follow the format: `C\d{7}`
Example: `C0001175`, `C0010200`

### Score Ranges
- `association_score`: 0.0 to 1.0 (disease-symptom association strength)
- `confidence_score`: 0.0 to 100.0 (prediction confidence percentage)

### Language Codes
ISO 639-1 two-letter codes (e.g., 'en', 'es', 'fr')

## Rollback

To rollback this migration, drop the tables:

```sql
DROP TABLE IF EXISTS diagnostic_predictions;
DROP TABLE IF EXISTS embedding_metadata;
DROP TABLE IF EXISTS disease_symptoms;
DROP TABLE IF EXISTS symptoms;
DROP TABLE IF EXISTS diseases;
```

Or via SQLite command line:

```bash
sqlite3 hospital.db "DROP TABLE IF EXISTS diagnostic_predictions; DROP TABLE IF EXISTS embedding_metadata; DROP TABLE IF EXISTS disease_symptoms; DROP TABLE IF EXISTS symptoms; DROP TABLE IF EXISTS diseases;"
```
