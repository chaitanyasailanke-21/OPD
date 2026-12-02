"""
Tests for CUI2Vec embedding conversion functionality
"""
import struct
import tempfile
from pathlib import Path
import sys

# Add parent directory to path
sys.path.insert(0, str(Path(__file__).parent.parent))

from scripts.convert_sytora_to_sqlite import (
    parse_cui2vec_txt,
    write_embedding_binary,
    ConversionStats,
    EMBEDDING_DIMENSION,
    FLOAT32_SIZE
)


def test_parse_cui2vec_txt():
    """Test parsing cui2vec.txt file"""
    stats = ConversionStats()
    
    # Create temporary test file
    with tempfile.NamedTemporaryFile(mode='w', suffix='.txt', delete=False, encoding='utf-8') as f:
        # Write test embeddings (3 CUIs with 500 dimensions each)
        test_cuis = ['C0000005', 'C0000039', 'C0001234']
        for cui in test_cuis:
            # Generate 500 test values
            values = [str(i * 0.001) for i in range(EMBEDDING_DIMENSION)]
            f.write(f"{cui} {' '.join(values)}\n")
        temp_path = Path(f.name)
    
    try:
        # Parse the file
        embeddings = parse_cui2vec_txt(temp_path, stats)
        
        # Verify results
        assert len(embeddings) == 3, f"Expected 3 embeddings, got {len(embeddings)}"
        assert stats.embeddings_total == 3, f"Expected 3 total, got {stats.embeddings_total}"
        assert stats.embeddings_errors == 0, f"Expected 0 errors, got {stats.embeddings_errors}"
        
        # Verify first embedding
        cui, embedding = embeddings[0]
        assert cui == 'C0000005', f"Expected CUI C0000005, got {cui}"
        assert len(embedding) == EMBEDDING_DIMENSION, f"Expected {EMBEDDING_DIMENSION} dimensions, got {len(embedding)}"
        assert embedding[0] == 0.0, f"Expected first value 0.0, got {embedding[0]}"
        assert embedding[100] == 0.1, f"Expected 100th value 0.1, got {embedding[100]}"
        
        print("✅ parse_cui2vec_txt test passed")
        
    finally:
        # Clean up
        temp_path.unlink()


def test_parse_cui2vec_invalid_dimension():
    """Test that invalid dimension is handled"""
    stats = ConversionStats()
    
    # Create temporary test file with invalid dimensions
    with tempfile.NamedTemporaryFile(mode='w', suffix='.txt', delete=False, encoding='utf-8') as f:
        # Write embedding with only 100 dimensions (should be 500)
        values = [str(i * 0.001) for i in range(100)]
        f.write(f"C0000005 {' '.join(values)}\n")
        temp_path = Path(f.name)
    
    try:
        # Parse the file
        embeddings = parse_cui2vec_txt(temp_path, stats)
        
        # Verify error was recorded
        assert stats.embeddings_errors == 1, f"Expected 1 error, got {stats.embeddings_errors}"
        assert len(embeddings) == 0, f"Expected 0 valid embeddings, got {len(embeddings)}"
        
        print("✅ parse_cui2vec_invalid_dimension test passed")
        
    finally:
        # Clean up
        temp_path.unlink()


def test_write_embedding_binary():
    """Test writing embeddings to binary file"""
    stats = ConversionStats()
    
    # Create test embeddings
    test_embeddings = [
        ('C0000005', [float(i) for i in range(EMBEDDING_DIMENSION)]),
        ('C0000039', [float(i + 1000) for i in range(EMBEDDING_DIMENSION)]),
        ('C0001234', [float(i + 2000) for i in range(EMBEDDING_DIMENSION)]),
    ]
    
    # Create temporary output file
    with tempfile.TemporaryDirectory() as temp_dir:
        binary_path = Path(temp_dir) / 'test_embeddings.bin'
        
        # Write binary file
        written_count = write_embedding_binary(test_embeddings, binary_path, stats)
        
        # Verify count
        assert written_count == 3, f"Expected 3 embeddings written, got {written_count}"
        
        # Verify file exists and has correct size
        assert binary_path.exists(), "Binary file was not created"
        file_size = binary_path.stat().st_size
        expected_size = 3 * EMBEDDING_DIMENSION * FLOAT32_SIZE
        assert file_size == expected_size, f"Expected file size {expected_size}, got {file_size}"
        
        # Verify binary content
        with open(binary_path, 'rb') as f:
            # Read first embedding
            first_embedding = []
            for _ in range(EMBEDDING_DIMENSION):
                value_bytes = f.read(FLOAT32_SIZE)
                value = struct.unpack('f', value_bytes)[0]
                first_embedding.append(value)
            
            # Verify first few values
            assert abs(first_embedding[0] - 0.0) < 0.001, f"Expected 0.0, got {first_embedding[0]}"
            assert abs(first_embedding[1] - 1.0) < 0.001, f"Expected 1.0, got {first_embedding[1]}"
            assert abs(first_embedding[10] - 10.0) < 0.001, f"Expected 10.0, got {first_embedding[10]}"
            
            # Verify offset for second embedding (should be at byte 2000)
            f.seek(EMBEDDING_DIMENSION * FLOAT32_SIZE)
            second_first_value = struct.unpack('f', f.read(FLOAT32_SIZE))[0]
            assert abs(second_first_value - 1000.0) < 0.001, f"Expected 1000.0, got {second_first_value}"
        
        print("✅ write_embedding_binary test passed")


def test_embedding_offset_calculation():
    """Test that byte offsets are calculated correctly"""
    bytes_per_embedding = EMBEDDING_DIMENSION * FLOAT32_SIZE
    
    # Verify expected offset for each embedding
    assert bytes_per_embedding == 2000, f"Expected 2000 bytes per embedding, got {bytes_per_embedding}"
    
    # Test offset calculation for various indices
    test_cases = [
        (0, 0),
        (1, 2000),
        (2, 4000),
        (100, 200000),
    ]
    
    for index, expected_offset in test_cases:
        actual_offset = index * bytes_per_embedding
        assert actual_offset == expected_offset, f"Index {index}: expected offset {expected_offset}, got {actual_offset}"
    
    print("✅ embedding_offset_calculation test passed")


if __name__ == "__main__":
    print("\n" + "=" * 60)
    print("Running CUI2Vec Embedding Conversion Tests")
    print("=" * 60 + "\n")
    
    try:
        test_parse_cui2vec_txt()
        test_parse_cui2vec_invalid_dimension()
        test_write_embedding_binary()
        test_embedding_offset_calculation()
        
        print("\n" + "=" * 60)
        print("All tests passed! ✅")
        print("=" * 60)
        
    except AssertionError as e:
        print(f"\n❌ Test failed: {e}")
        sys.exit(1)
    except Exception as e:
        print(f"\n❌ Unexpected error: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)
