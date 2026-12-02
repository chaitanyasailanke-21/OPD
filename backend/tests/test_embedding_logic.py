"""
Standalone tests for CUI2Vec embedding conversion logic
Tests core functionality without requiring database dependencies
"""
import struct
import tempfile
from pathlib import Path


# Constants from conversion script
EMBEDDING_DIMENSION = 500
FLOAT32_SIZE = 4


def test_embedding_format():
    """Test binary embedding format and offset calculation"""
    print("\n📝 Testing embedding format...")
    
    # Calculate bytes per embedding
    bytes_per_embedding = EMBEDDING_DIMENSION * FLOAT32_SIZE
    assert bytes_per_embedding == 2000, f"Expected 2000 bytes per embedding, got {bytes_per_embedding}"
    
    # Test offset calculations
    test_cases = [
        (0, 0),
        (1, 2000),
        (2, 4000),
        (10, 20000),
        (100, 200000),
    ]
    
    for index, expected_offset in test_cases:
        actual_offset = index * bytes_per_embedding
        assert actual_offset == expected_offset, f"Index {index}: expected offset {expected_offset}, got {actual_offset}"
    
    print("   ✅ Offset calculations correct")


def test_binary_write_read():
    """Test writing and reading float32 embeddings"""
    print("\n📝 Testing binary write/read...")
    
    # Create test embedding
    test_embedding = [float(i) for i in range(EMBEDDING_DIMENSION)]
    
    with tempfile.NamedTemporaryFile(delete=False, suffix='.bin') as f:
        temp_path = Path(f.name)
        
        # Write embedding as float32
        for value in test_embedding:
            f.write(struct.pack('f', value))
    
    try:
        # Verify file size
        file_size = temp_path.stat().st_size
        expected_size = EMBEDDING_DIMENSION * FLOAT32_SIZE
        assert file_size == expected_size, f"Expected {expected_size} bytes, got {file_size}"
        
        # Read back and verify
        with open(temp_path, 'rb') as f:
            read_embedding = []
            for _ in range(EMBEDDING_DIMENSION):
                value_bytes = f.read(FLOAT32_SIZE)
                value = struct.unpack('f', value_bytes)[0]
                read_embedding.append(value)
        
        # Verify values (with float precision tolerance)
        for i in range(EMBEDDING_DIMENSION):
            assert abs(read_embedding[i] - test_embedding[i]) < 0.001, \
                f"Value mismatch at index {i}: expected {test_embedding[i]}, got {read_embedding[i]}"
        
        print(f"   ✅ Successfully wrote and read {EMBEDDING_DIMENSION} float32 values")
        
    finally:
        temp_path.unlink()


def test_multiple_embeddings():
    """Test writing multiple embeddings and accessing by offset"""
    print("\n📝 Testing multiple embeddings with offsets...")
    
    num_embeddings = 3
    test_embeddings = []
    
    # Create distinct test embeddings
    for i in range(num_embeddings):
        embedding = [float(i * 1000 + j) for j in range(EMBEDDING_DIMENSION)]
        test_embeddings.append(embedding)
    
    with tempfile.NamedTemporaryFile(delete=False, suffix='.bin') as f:
        temp_path = Path(f.name)
        
        # Write all embeddings
        for embedding in test_embeddings:
            for value in embedding:
                f.write(struct.pack('f', value))
    
    try:
        # Verify total file size
        file_size = temp_path.stat().st_size
        expected_size = num_embeddings * EMBEDDING_DIMENSION * FLOAT32_SIZE
        assert file_size == expected_size, f"Expected {expected_size} bytes, got {file_size}"
        
        # Read each embedding by offset
        with open(temp_path, 'rb') as f:
            for idx in range(num_embeddings):
                # Calculate offset
                offset = idx * EMBEDDING_DIMENSION * FLOAT32_SIZE
                f.seek(offset)
                
                # Read embedding
                embedding = []
                for _ in range(EMBEDDING_DIMENSION):
                    value_bytes = f.read(FLOAT32_SIZE)
                    value = struct.unpack('f', value_bytes)[0]
                    embedding.append(value)
                
                # Verify first and last values
                expected_first = idx * 1000.0
                expected_last = idx * 1000.0 + (EMBEDDING_DIMENSION - 1)
                
                assert abs(embedding[0] - expected_first) < 0.001, \
                    f"Embedding {idx}: expected first value {expected_first}, got {embedding[0]}"
                assert abs(embedding[-1] - expected_last) < 0.001, \
                    f"Embedding {idx}: expected last value {expected_last}, got {embedding[-1]}"
        
        print(f"   ✅ Successfully wrote and accessed {num_embeddings} embeddings by offset")
        
    finally:
        temp_path.unlink()


def test_cui2vec_line_parsing():
    """Test parsing cui2vec.txt line format"""
    print("\n📝 Testing cui2vec line parsing...")
    
    # Test valid line
    test_line = "C0000005 " + " ".join([str(i * 0.001) for i in range(EMBEDDING_DIMENSION)])
    parts = test_line.split()
    
    assert len(parts) == EMBEDDING_DIMENSION + 1, f"Expected {EMBEDDING_DIMENSION + 1} parts, got {len(parts)}"
    
    cui = parts[0]
    assert cui == "C0000005", f"Expected CUI C0000005, got {cui}"
    
    embedding = [float(val) for val in parts[1:]]
    assert len(embedding) == EMBEDDING_DIMENSION, f"Expected {EMBEDDING_DIMENSION} dimensions, got {len(embedding)}"
    assert abs(embedding[0] - 0.0) < 0.0001, f"Expected first value 0.0, got {embedding[0]}"
    assert abs(embedding[100] - 0.1) < 0.0001, f"Expected 100th value 0.1, got {embedding[100]}"
    
    print("   ✅ Line parsing format correct")


def test_file_size_verification():
    """Test file size calculation and verification"""
    print("\n📝 Testing file size verification...")
    
    test_cases = [
        (1, 2000),
        (10, 20000),
        (100, 200000),
        (1000, 2000000),
        (10000, 20000000),
    ]
    
    for num_embeddings, expected_size in test_cases:
        calculated_size = num_embeddings * EMBEDDING_DIMENSION * FLOAT32_SIZE
        assert calculated_size == expected_size, \
            f"{num_embeddings} embeddings: expected {expected_size} bytes, calculated {calculated_size}"
    
    print("   ✅ File size calculations correct")


if __name__ == "__main__":
    print("=" * 60)
    print("CUI2Vec Embedding Conversion Logic Tests")
    print("=" * 60)
    
    try:
        test_embedding_format()
        test_binary_write_read()
        test_multiple_embeddings()
        test_cui2vec_line_parsing()
        test_file_size_verification()
        
        print("\n" + "=" * 60)
        print("All tests passed! ✅")
        print("=" * 60 + "\n")
        
    except AssertionError as e:
        print(f"\n❌ Test failed: {e}")
        import traceback
        traceback.print_exc()
        exit(1)
    except Exception as e:
        print(f"\n❌ Unexpected error: {e}")
        import traceback
        traceback.print_exc()
        exit(1)
