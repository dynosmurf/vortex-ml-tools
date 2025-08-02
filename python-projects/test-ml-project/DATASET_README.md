# Vortex ML Platform - Dataset Management

This document describes the dataset management functionality of the Vortex ML Platform.

## Overview

The Dataset Management system allows users to:
- Create dataset generation scripts
- Execute scripts to generate datasets
- Store and version datasets
- Preview generated data
- Manage dataset metadata and tags

## How It Works

### 1. Dataset Generation Scripts

Users write Python scripts that:
- Import the `RawDataset` class from `vortex_dataset`
- Perform data collection, generation, or processing
- Create a `RawDataset` instance with metadata
- Return the dataset instance

### 2. RawDataset Class

The `RawDataset` class provides:
- **Data Storage**: Supports pandas DataFrames, numpy arrays, lists, and dictionaries
- **Format Support**: CSV, JSON, Parquet, and Pickle formats
- **Metadata Management**: Automatic schema detection and custom metadata
- **File I/O**: Automatic file saving with proper extensions
- **Data Validation**: Type checking and format validation

### 3. Platform Integration

When a script is executed:
1. The platform runs the script in the configured Python environment
2. Validates that a `RawDataset` instance is returned
3. Extracts metadata and saves the actual data to disk
4. Stores dataset information in the database
5. Provides preview and management capabilities

## Usage Examples

### Basic Dataset Creation

```python
from vortex_dataset import RawDataset
import pandas as pd

# Create your data
data = pd.DataFrame({
    'column1': [1, 2, 3, 4, 5],
    'column2': ['A', 'B', 'C', 'D', 'E']
})

# Create dataset instance
dataset = RawDataset(
    name="my_dataset",
    description="A simple example dataset",
    data=data,
    format="csv",
    tags=["example", "simple"]
)

# Return the dataset (required)
return dataset
```

### Advanced Dataset with Metadata

```python
from vortex_dataset import RawDataset
import pandas as pd
import numpy as np

# Generate data with custom metadata
data = pd.DataFrame({
    'feature1': np.random.normal(0, 1, 1000),
    'feature2': np.random.exponential(2, 1000),
    'target': np.random.choice([0, 1], 1000)
})

# Custom metadata
metadata = {
    "data_source": "synthetic_generation",
    "generation_method": "random_sampling",
    "quality_score": 0.95
}

# Custom schema information
schema = {
    "feature1": "normal_distribution",
    "feature2": "exponential_distribution", 
    "target": "binary_classification"
}

dataset = RawDataset(
    name="ml_training_data",
    description="Synthetic dataset for binary classification",
    data=data,
    format="parquet",  # Efficient for ML data
    tags=["machine-learning", "synthetic", "binary-classification"],
    metadata=metadata,
    schema=schema
)

return dataset
```

## Supported Data Formats

### CSV
- Best for: Tabular data, data analysis
- Pros: Human-readable, widely supported
- Cons: No type preservation, larger file size

### JSON
- Best for: Nested data, APIs, configuration
- Pros: Flexible structure, human-readable
- Cons: Larger file size, slower parsing

### Parquet
- Best for: Large datasets, ML workflows
- Pros: Efficient compression, type preservation
- Cons: Binary format, requires specific libraries

### Pickle
- Best for: Python objects, complex data structures
- Pros: Preserves exact Python objects
- Cons: Python-specific, security concerns

## File Storage

Generated datasets are stored in:
```
{working_directory}/datasets/{dataset_id}_{timestamp}/
```

Each dataset execution creates a unique directory to avoid conflicts.

## Database Schema

The platform stores dataset metadata in the `raw_datasets` table:
- Basic info: name, description, script, tags
- Status tracking: pending, generating, completed, error
- File info: path, size, format
- Execution info: runtime, error messages
- Metadata: schema, custom metadata, timestamps

## API Endpoints

The platform provides tRPC endpoints for:
- `list`: Get all datasets
- `getById`: Get specific dataset
- `create`: Create new dataset script
- `update`: Update dataset script
- `execute`: Generate dataset
- `delete`: Remove dataset
- `getPreview`: Preview dataset content

## Error Handling

The system handles various error conditions:
- **Script Errors**: Python syntax or runtime errors
- **Validation Errors**: Invalid return types or missing RawDataset
- **File I/O Errors**: Disk space, permissions, path issues
- **Format Errors**: Unsupported data types for chosen format

## Best Practices

### Script Writing
1. Always import `RawDataset` from `vortex_dataset`
2. Handle errors gracefully with try/catch blocks
3. Use appropriate data formats for your use case
4. Add meaningful tags for organization
5. Include descriptive metadata

### Performance
1. Use Parquet for large datasets
2. Consider data size when choosing formats
3. Use appropriate data types (int32 vs int64)
4. Add progress indicators for long-running scripts

### Organization
1. Use consistent naming conventions
2. Add comprehensive descriptions
3. Tag datasets by project, type, and purpose
4. Version datasets with timestamps or version numbers

## Troubleshooting

### Common Issues

**Script doesn't return RawDataset**
- Ensure your script ends with `return dataset`
- Check that you're creating a `RawDataset` instance

**Import errors**
- Verify the virtual environment has required packages
- Check that `vortex_dataset` is available in the Python path

**File format errors**
- Ensure your data type is compatible with the chosen format
- Check that required libraries are installed (e.g., pyarrow for Parquet)

**Memory errors**
- Reduce dataset size or use more efficient formats
- Consider streaming or chunked processing for large datasets

### Debugging

The platform provides detailed error messages including:
- Python tracebacks for script errors
- Validation error details
- File I/O error descriptions
- Execution timing information

Check the dataset status and error fields for diagnostic information.
