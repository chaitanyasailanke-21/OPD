# Data Conversion Scripts

This directory contains scripts for importing external medical knowledge data into the AIMS diagnostic system.

## convert_sytora_to_sqlite.py

Converts UMLS-based Sytora medical knowledge base CSV files into the SQLite database schema.

### UMLS License Required

⚠️ **IMPORTANT**: This script processes data derived from the Unified Medical Language System (UMLS). You **MUST** obtain a UMLS license before using this data.

- **License URL**: https://uts.nlm.nih.gov/uts/
- **Cost**: FREE for research and clinical use
- **Commercial use**: Requires additional licensing

### Sytora Dataset

The Sytora dataset provides symptom-disease associations extracted from UMLS:
- **Repository**: https://github.com/w-is-h/sytora
- **License**: UMLS terms apply

### Usage

```bash
# Activate virtual environment (if not already activated)
# Windows:
.venv\Scripts\activate

# macOS/Linux:
source .venv/bin/activate

# Run conversion script
python scripts/convert_sytora_to_sqlite.py <data_directory>
```

### Example

```bash
# Example with data in ./sytora_data directory
python scripts/convert_sytora_to_sqlite.py ./sytora_data
```

### Expected CSV Format

The script expects three CSV files in the data directory:

#### 1. diseases.csv
Contains disease entities with CUI identifiers.

**Columns:**
- `cui` (required): UMLS Concept Unique Identifier (max 8 chars, format: C\d{7})
- `name` (required): Disease name (max 256 chars)
- `language` (optional): ISO 639-1 language code (default: 'en', max 2 chars)

**Example:**
```csv
cui,name,language
C0011849,Diabetes Mellitus,en
C0020538,Hypertension,en
```

#### 2. symptoms.csv
Contains symptom entities with CUI identifiers.

**Columns:**
- `cui` (required): UMLS Concept Unique Identifier (max 8 chars, format: C\d{7})
- `name` (required): Symptom name (max 256 chars)
- `language` (optional): ISO 639-1 language code (default: 'en', max 2 chars)

**Example:**
```csv
cui,name,language
C0015672,Fatigue,en
C0018681,Headache,en
```

#### 3. disease_symptoms.csv
Contains disease-symptom associations with confidence scores.

**Columns:**
- `disease_cui` (required): Disease CUI (must exist in diseases.csv)
- `symptom_cui` (required): Symptom CUI (must exist in symptoms.csv)
- `association_score` (required): Association strength (float, range 0.0-1.0)

**Example:**
```csv
disease_cui,symptom_cui,association_score
C0011849,C0015672,0.85
C0011849,C0206085,0.92
C0020538,C0018681,0.78
```

### Features

✅ **Batch inserts**: Commits every 1000 rows for optimal performance  
✅ **Progress logging**: Real-time progress indicators for each stage  
✅ **Error handling**: Skips malformed rows and logs errors  
✅ **Validation**: Validates CUI format, name length, score ranges  
✅ **Statistics**: Detailed summary of inserted/skipped records  
✅ **Graceful failures**: Informative error messages if files are missing  

### Database Connection

The script uses the existing SQLAlchemy configuration from `backend/app/database.py` and respects the `DATABASE_URL` setting from `backend/app/config.py`.

### Performance

- **Batch size**: 1000 rows per commit
- **Expected duration**: ~10-30 seconds for 10,000 diseases, 5,000 symptoms, 50,000 associations
- **Memory usage**: Minimal (streaming CSV parsing)

### Error Handling

The script handles various error scenarios:

1. **Missing CSV files**: Displays helpful error message listing expected files
2. **Malformed rows**: Skips invalid rows and logs the error with row number
3. **Missing CUI references**: Logs associations that reference non-existent diseases/symptoms
4. **Database errors**: Rolls back failed batches and continues processing

### Output

The script provides:
- Real-time progress indicators
- Error logs for problematic rows
- Comprehensive summary statistics:
  - Total rows processed
  - Successfully inserted records
  - Errors encountered
  - Conversion duration

### Example Output

```
============================================================
SYTORA TO SQLITE CONVERTER
============================================================

╔═══════════════════════════════════════════════════════╗
║              UMLS LICENSE REQUIRED                    ║
╚═══════════════════════════════════════════════════════╝

[License notice displayed]

✅ All required CSV files found in: ./sytora_data

📖 Parsing diseases from: ./sytora_data/diseases.csv
  Parsed 8542 diseases (Total)

📖 Parsing symptoms from: ./sytora_data/symptoms.csv
  Parsed 4231 symptoms (Total)

📖 Parsing disease-symptom associations from: ./sytora_data/disease_symptoms.csv
  Parsed 45678 associations (Total)

🔧 Setting up database connection...
   Database URL: sqlite:///./hospital.db

💾 Inserting 8542 diseases into database...
  Inserted 8542 diseases (Complete)

💾 Inserting 4231 symptoms into database...
  Inserted 4231 symptoms (Complete)

💾 Inserting 45678 disease-symptom associations...
  Found 8542 diseases and 4231 symptoms in database
  Inserted 45678 associations (Complete)

============================================================
CONVERSION SUMMARY
============================================================
Duration: 12.45 seconds

Diseases:
  Total rows: 8542
  Inserted: 8542
  Errors: 0

Symptoms:
  Total rows: 4231
  Inserted: 4231
  Errors: 0

Disease-Symptom Associations:
  Total rows: 45678
  Inserted: 45678
  Errors: 0
============================================================

✅ Conversion completed successfully!
```

### Troubleshooting

**Problem**: `ModuleNotFoundError: No module named 'sqlalchemy'`  
**Solution**: Activate the virtual environment first:
```bash
# Windows
.venv\Scripts\activate

# macOS/Linux
source .venv/bin/activate
```

**Problem**: Missing CSV files error  
**Solution**: Ensure all three CSV files are in the specified directory:
- diseases.csv
- symptoms.csv
- disease_symptoms.csv

**Problem**: "Disease CUI not found" errors during association insert  
**Solution**: Verify that all CUIs in disease_symptoms.csv reference valid entries in diseases.csv and symptoms.csv

**Problem**: Database locked error  
**Solution**: Ensure no other processes are accessing the SQLite database file

## Future Scripts

Additional conversion scripts can be added to this directory for:
- Embedding file processing
- Alternative medical knowledge bases
- Data migration utilities
