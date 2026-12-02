#!/usr/bin/env python3
"""
Static verification of diagnostic models without requiring dependencies.
Checks file existence and basic syntax.
"""

import ast
import sys
from pathlib import Path

print("=" * 60)
print("Diagnostic Models Static Verification")
print("=" * 60)

# Check file existence
diagnostic_py = Path(__file__).parent / "app" / "models" / "diagnostic.py"
if not diagnostic_py.exists():
    print(f"✗ File not found: {diagnostic_py}")
    sys.exit(1)

print(f"\n✓ Found: {diagnostic_py}")

# Parse the file
try:
    with open(diagnostic_py, 'r', encoding='utf-8') as f:
        content = f.read()
    
    tree = ast.parse(content)
    print("✓ Python syntax is valid")
    
    # Find all class definitions
    classes = [node for node in ast.walk(tree) if isinstance(node, ast.ClassDef)]
    class_names = [cls.name for cls in classes]
    
    expected_classes = ["Disease", "Symptom", "DiseaseSymptom", "EmbeddingMetadata", "DiagnosticPrediction"]
    
    print(f"\n✓ Found {len(classes)} class definitions:")
    for cls_name in class_names:
        status = "✓" if cls_name in expected_classes else "?"
        print(f"  {status} {cls_name}")
    
    # Check all expected classes are present
    missing = [cls for cls in expected_classes if cls not in class_names]
    if missing:
        print(f"\n✗ Missing classes: {', '.join(missing)}")
        sys.exit(1)
    
    print("\n✓ All expected model classes found")
    
    # Check imports
    imports = [node for node in ast.walk(tree) if isinstance(node, (ast.Import, ast.ImportFrom))]
    print(f"\n✓ Found {len(imports)} import statements")
    
    # Check for Base import
    has_base = any(
        isinstance(node, ast.ImportFrom) and 
        node.module == "app.database" and 
        any(alias.name == "Base" for alias in node.names)
        for node in imports
    )
    
    if has_base:
        print("✓ Imports Base from app.database")
    else:
        print("✗ Missing Base import from app.database")
        sys.exit(1)
    
    # Check __init__.py
    init_py = Path(__file__).parent / "app" / "models" / "__init__.py"
    if not init_py.exists():
        print(f"\n✗ File not found: {init_py}")
        sys.exit(1)
    
    with open(init_py, 'r', encoding='utf-8') as f:
        init_content = f.read()
    
    # Check if diagnostic models are imported in __init__.py
    if "from app.models.diagnostic import" in init_content:
        print("✓ Diagnostic models imported in __init__.py")
    else:
        print("✗ Diagnostic models not imported in __init__.py")
        sys.exit(1)
    
    # Check for each model in __init__.py
    for model in expected_classes:
        if model in init_content:
            print(f"  ✓ {model} in __init__.py")
        else:
            print(f"  ✗ {model} missing from __init__.py")
            sys.exit(1)
    
    # Check migration file
    migration_sql = Path(__file__).parent / "migrations" / "add_diagnostic_tables.sql"
    if not migration_sql.exists():
        print(f"\n✗ Migration file not found: {migration_sql}")
        sys.exit(1)
    
    print(f"\n✓ Found migration file: {migration_sql}")
    
    with open(migration_sql, 'r', encoding='utf-8') as f:
        sql_content = f.read()
    
    # Check for required tables in SQL
    required_tables = ["diseases", "symptoms", "disease_symptoms", "embedding_metadata", "diagnostic_predictions"]
    for table in required_tables:
        if f"CREATE TABLE" in sql_content and table in sql_content:
            print(f"  ✓ {table} table in migration")
        else:
            print(f"  ✗ {table} table missing from migration")
            sys.exit(1)
    
    # Check for indexes
    required_indexes = [
        "ix_diseases_cui",
        "ix_diseases_cui_language",
        "ix_symptoms_cui",
        "ix_disease_symptoms_disease_symptom",
        "ix_embedding_metadata_cui",
        "ix_diagnostic_predictions_patient_created"
    ]
    
    print("\n✓ Checking indexes in migration:")
    for index in required_indexes:
        if index in sql_content:
            print(f"  ✓ {index}")
        else:
            print(f"  ✗ {index} missing")
            sys.exit(1)
    
    print("\n" + "=" * 60)
    print("✓ All static verification checks PASSED")
    print("=" * 60)
    print("\nFiles created:")
    print(f"  • {diagnostic_py}")
    print(f"  • {migration_sql}")
    print(f"  • Updated: {init_py}")
    print("\nNext steps:")
    print("  1. Install dependencies: pip install -r requirements.txt")
    print("  2. Apply migration: sqlite3 hospital.db < migrations/add_diagnostic_tables.sql")
    print("  3. Or use SQLAlchemy: Base.metadata.create_all(bind=engine)")
    
    sys.exit(0)

except SyntaxError as e:
    print(f"\n✗ Syntax error in diagnostic.py: {e}")
    sys.exit(1)
except Exception as e:
    print(f"\n✗ Verification failed: {e}")
    import traceback
    traceback.print_exc()
    sys.exit(1)
