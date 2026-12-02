#!/usr/bin/env python3
"""
Simple verification script to check if diagnostic models can be imported.
This doesn't require database connection or SQLAlchemy installation.
"""

import sys
from pathlib import Path

# Add backend/app to path
sys.path.insert(0, str(Path(__file__).parent))

print("=" * 60)
print("Diagnostic Models Import Verification")
print("=" * 60)

try:
    print("\n1. Testing import of diagnostic module...")
    from app.models import diagnostic
    print("   ✓ app.models.diagnostic imported successfully")
    
    print("\n2. Testing individual model imports...")
    from app.models.diagnostic import (
        Disease,
        Symptom,
        DiseaseSymptom,
        EmbeddingMetadata,
        DiagnosticPrediction,
    )
    print("   ✓ All diagnostic models imported successfully")
    
    print("\n3. Verifying model classes...")
    models = {
        "Disease": Disease,
        "Symptom": Symptom,
        "DiseaseSymptom": DiseaseSymptom,
        "EmbeddingMetadata": EmbeddingMetadata,
        "DiagnosticPrediction": DiagnosticPrediction,
    }
    
    for model_name, model_class in models.items():
        print(f"   ✓ {model_name}: {model_class.__tablename__}")
    
    print("\n4. Testing models/__init__.py exports...")
    from app.models import (
        Disease,
        Symptom,
        DiseaseSymptom,
        EmbeddingMetadata,
        DiagnosticPrediction,
    )
    print("   ✓ All models accessible from app.models")
    
    print("\n5. Verifying table names...")
    expected_tables = {
        "Disease": "diseases",
        "Symptom": "symptoms",
        "DiseaseSymptom": "disease_symptoms",
        "EmbeddingMetadata": "embedding_metadata",
        "DiagnosticPrediction": "diagnostic_predictions",
    }
    
    for model_name, expected_table in expected_tables.items():
        actual_table = models[model_name].__tablename__
        if actual_table == expected_table:
            print(f"   ✓ {model_name}.__tablename__ = '{actual_table}'")
        else:
            print(f"   ✗ {model_name}.__tablename__ = '{actual_table}' (expected '{expected_table}')")
            sys.exit(1)
    
    print("\n6. Verifying model attributes...")
    
    # Check Disease attributes
    disease_attrs = ["id", "cui", "name", "language", "created_at"]
    for attr in disease_attrs:
        if hasattr(Disease, attr):
            print(f"   ✓ Disease.{attr}")
        else:
            print(f"   ✗ Disease.{attr} missing")
            sys.exit(1)
    
    # Check Symptom attributes
    symptom_attrs = ["id", "cui", "name", "language", "created_at"]
    for attr in symptom_attrs:
        if hasattr(Symptom, attr):
            print(f"   ✓ Symptom.{attr}")
        else:
            print(f"   ✗ Symptom.{attr} missing")
            sys.exit(1)
    
    # Check DiseaseSymptom attributes
    ds_attrs = ["id", "disease_id", "symptom_id", "association_score", "created_at"]
    for attr in ds_attrs:
        if hasattr(DiseaseSymptom, attr):
            print(f"   ✓ DiseaseSymptom.{attr}")
        else:
            print(f"   ✗ DiseaseSymptom.{attr} missing")
            sys.exit(1)
    
    # Check EmbeddingMetadata attributes
    em_attrs = ["id", "cui", "offset", "dimension", "created_at"]
    for attr in em_attrs:
        if hasattr(EmbeddingMetadata, attr):
            print(f"   ✓ EmbeddingMetadata.{attr}")
        else:
            print(f"   ✗ EmbeddingMetadata.{attr} missing")
            sys.exit(1)
    
    # Check DiagnosticPrediction attributes
    dp_attrs = ["id", "patient_id", "disease_id", "disease_cui", "disease_name", "confidence_score", "created_at"]
    for attr in dp_attrs:
        if hasattr(DiagnosticPrediction, attr):
            print(f"   ✓ DiagnosticPrediction.{attr}")
        else:
            print(f"   ✗ DiagnosticPrediction.{attr} missing")
            sys.exit(1)
    
    print("\n" + "=" * 60)
    print("✓ All verification checks PASSED")
    print("=" * 60)
    print("\nModels are ready for use. To apply to database:")
    print("1. Run the migration script: backend/migrations/add_diagnostic_tables.sql")
    print("2. Or use SQLAlchemy: Base.metadata.create_all(bind=engine)")
    
    sys.exit(0)
    
except ImportError as e:
    print(f"\n✗ Import failed: {e}")
    sys.exit(1)
except Exception as e:
    print(f"\n✗ Verification failed: {e}")
    import traceback
    traceback.print_exc()
    sys.exit(1)
