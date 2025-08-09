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
- Import the `DataframeDataset` class from `vortex_dataset`
- Perform data collection, generation, or processing
- Create a `DataframeDataset` instance with metadata
- Return the dataset instance

### 2. DataframeDataset Class

The `DataframeDataset` class provides:
- **Data Storage**: Supports pandas DataFrames
- **Output Format Support**: CSV

### 3. Platform Integration

When a script is executed:
1. The platform runs the script in the configured Python environment
2. Validates that a `DataframeDataset` instance is returned
3. Extracts metadata and saves the actual data to disk
4. Stores dataset information in the database
5. Provides preview and management capabilities

## Usage Examples

### Basic Dataset Creation

```python
import pandas as pd

# Create your data
df = pd.DataFrame({
    'column1': [1, 2, 3, 4, 5],
    'column2': ['A', 'B', 'C', 'D', 'E']
})

# Create dataset instance
dataset = DataframeDataset(
    name="my_dataset",
    description="A simple example dataset",
    data=data,
    tags=["example", "simple"]
)

# Mark task for output *required* 
task.output(dataset)
```

## File Storage

Generated datasets are stored in:
```
{working_directory}/datasets/task_{task_id}_{timestamp}/
```

Each dataset execution creates a unique directory to avoid conflicts.

## Troubleshooting

### Common Issues

**Script doesn't return DataframeDataset**
- Ensure your script ends with `task.output(<your_dataset>)`
- Check that you're creating a `DataframeDataset` instance

**Import errors**
- Verify the python project virtual environment has required packages

**File format errors**
- Ensure your data type is compatible with the chosen format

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
