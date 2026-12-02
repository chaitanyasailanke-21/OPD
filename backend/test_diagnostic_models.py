#!/usr/bin/env python3
"""
Test script to verify diagnostic models integrate correctly with database.
Tests model creation, relationships, and basic CRUD operations.
"""

import sys
from pathlib import Path

# Add backend/app to path
sys.path.insert(0, str(Path(__file__).parent))

from sqlalchemy import create_engine, inspect
from sqlalchemy.orm import sessionmaker
from app.database import Base
from app.models.diagnostic import (
    Disease,
    Symptom,
    DiseaseSymptom,
    EmbeddingMetadata,
    DiagnosticPrediction,
)


def test_models_registration():
    """Test that all diagnostic models are properly registered with SQLAlchemy."""
    print("Testing model registration...")
    
    # Check that all models are in Base metadata
    table_names = [table.name for table in Base.metadata.tables.values()]
    
    expected_tables = [
        "diseases",
        "symptoms",
        "disease_symptoms",
        "embedding_metadata",
        "diagnostic_predictions",
    ]
    
    for table_name in expected_tables:
        if table_name in table_names:
            print(f"✓ Table '{table_name}' registered")
        else:
            print(f"✗ Table '{table_name}' NOT registered")
            return False
    
    return True


def test_table_creation():
    """Test that tables can be created in SQLite database."""
    print("\nTesting table creation...")
    
    # Create in-memory SQLite database for testing
    engine = create_engine("sqlite:///:memory:", echo=False)
    
    # Create all tables
    Base.metadata.create_all(bind=engine)
    
    # Inspect database to verify tables exist
    inspector = inspect(engine)
    table_names = inspector.get_table_names()
    
    expected_tables = [
        "diseases",
        "symptoms",
        "disease_symptoms",
        "embedding_metadata",
        "diagnostic_predictions",
    ]
    
    for table_name in expected_tables:
        if table_name in table_names:
            print(f"✓ Table '{table_name}' created")
        else:
            print(f"✗ Table '{table_name}' NOT created")
            return False
    
    return True


def test_indexes():
    """Test that indexes are properly created."""
    print("\nTesting indexes...")
    
    engine = create_engine("sqlite:///:memory:", echo=False)
    Base.metadata.create_all(bind=engine)
    
    inspector = inspect(engine)
    
    # Check indexes for each table
    index_checks = {
        "diseases": ["ix_diseases_cui", "ix_diseases_cui_language"],
        "symptoms": ["ix_symptoms_cui"],
        "disease_symptoms": [
            "ix_disease_symptoms_disease_id",
            "ix_disease_symptoms_symptom_id",
            "ix_disease_symptoms_disease_symptom",
        ],
        "embedding_metadata": ["ix_embedding_metadata_cui"],
        "diagnostic_predictions": [
            "ix_diagnostic_predictions_patient_id",
            "ix_diagnostic_predictions_created_at",
            "ix_diagnostic_predictions_patient_created",
        ],
    }
    
    all_passed = True
    for table_name, expected_indexes in index_checks.items():
        indexes = inspector.get_indexes(table_name)
        index_names = [idx["name"] for idx in indexes]
        
        for expected_idx in expected_indexes:
            if expected_idx in index_names:
                print(f"✓ Index '{expected_idx}' exists on '{table_name}'")
            else:
                print(f"✗ Index '{expected_idx}' NOT found on '{table_name}'")
                all_passed = False
    
    return all_passed


def test_basic_crud():
    """Test basic CRUD operations on diagnostic models."""
    print("\nTesting CRUD operations...")
    
    engine = create_engine("sqlite:///:memory:", echo=False)
    Base.metadata.create_all(bind=engine)
    Session = sessionmaker(bind=engine)
    session = Session()
    
    try:
        # Create a disease
        disease = Disease(cui="C0001175", name="Acute Bronchitis", language="en")
        session.add(disease)
        session.commit()
        print("✓ Disease created")
        
        # Create a symptom
        symptom = Symptom(cui="C0010200", name="Cough", language="en")
        session.add(symptom)
        session.commit()
        print("✓ Symptom created")
        
        # Create disease-symptom association
        ds_assoc = DiseaseSymptom(
            disease_id=disease.id,
            symptom_id=symptom.id,
            association_score=0.85
        )
        session.add(ds_assoc)
        session.commit()
        print("✓ DiseaseSymptom association created")
        
        # Create embedding metadata
        embedding = EmbeddingMetadata(cui="C0001175", offset=0, dimension=768)
        session.add(embedding)
        session.commit()
        print("✓ EmbeddingMetadata created")
        
        # Query back
        diseases = session.query(Disease).all()
        assert len(diseases) == 1
        assert diseases[0].cui == "C0001175"
        print("✓ Disease query successful")
        
        # Test relationships
        disease_obj = session.query(Disease).first()
        assert len(disease_obj.disease_symptoms) == 1
        assert disease_obj.disease_symptoms[0].symptom.name == "Cough"
        print("✓ Relationships working correctly")
        
        return True
        
    except Exception as e:
        print(f"✗ CRUD test failed: {e}")
        return False
    finally:
        session.close()


def test_constraints():
    """Test database constraints."""
    print("\nTesting constraints...")
    
    engine = create_engine("sqlite:///:memory:", echo=False)
    Base.metadata.create_all(bind=engine)
    Session = sessionmaker(bind=engine)
    session = Session()
    
    try:
        # Test unique constraint on symptom CUI
        symptom1 = Symptom(cui="C0010200", name="Cough", language="en")
        session.add(symptom1)
        session.commit()
        
        # Try to add duplicate CUI (should fail)
        symptom2 = Symptom(cui="C0010200", name="Different Name", language="en")
        session.add(symptom2)
        
        try:
            session.commit()
            print("✗ Unique constraint NOT enforced on symptom CUI")
            return False
        except Exception:
            session.rollback()
            print("✓ Unique constraint enforced on symptom CUI")
        
        return True
        
    except Exception as e:
        print(f"✗ Constraint test failed: {e}")
        return False
    finally:
        session.close()


def main():
    """Run all tests."""
    print("=" * 60)
    print("Diagnostic Models Integration Test")
    print("=" * 60)
    
    tests = [
        ("Model Registration", test_models_registration),
        ("Table Creation", test_table_creation),
        ("Index Creation", test_indexes),
        ("CRUD Operations", test_basic_crud),
        ("Constraints", test_constraints),
    ]
    
    results = []
    for test_name, test_func in tests:
        try:
            result = test_func()
            results.append((test_name, result))
        except Exception as e:
            print(f"\n✗ {test_name} crashed: {e}")
            results.append((test_name, False))
    
    # Summary
    print("\n" + "=" * 60)
    print("Test Summary")
    print("=" * 60)
    for test_name, passed in results:
        status = "PASSED" if passed else "FAILED"
        symbol = "✓" if passed else "✗"
        print(f"{symbol} {test_name}: {status}")
    
    all_passed = all(result for _, result in results)
    print("\n" + "=" * 60)
    if all_passed:
        print("✓ All tests PASSED")
        return 0
    else:
        print("✗ Some tests FAILED")
        return 1


if __name__ == "__main__":
    sys.exit(main())
