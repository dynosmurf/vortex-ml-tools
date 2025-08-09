# Dataset Storage Configuration - Vortex ML Platform

## Overview

The Vortex ML platform now supports configurable dataset storage through the `vortex-ml.conf.json` configuration file. This allows you to control where raw datasets are stored, what formats are allowed, and set size limits.

## Configuration Structure

Add the following `datasets` section to your `vortex-ml.conf.json`:

```json
{
  "datasets": {
    "storageDirectory": "/path/to/your/datasets",
    "maxFileSize": "1GB",
    "allowedFormats": ["csv", "json", "parquet", "pickle"],
    "retentionDays": 30,
    "autoCleanup": false
  }
}
```

## Configuration Options

### `storageDirectory` (required)
- **Type**: String (absolute path)
- **Description**: Directory where generated dataset files will be stored
- **Example**: `"/Users/username/Projects/vortex-ml/datasets"`
- **Behavior**: Directory will be created automatically if it doesn't exist

### `maxFileSize` (required)
- **Type**: String with units
- **Description**: Maximum allowed size for generated dataset files
- **Supported Units**: B, KB, MB, GB, TB
- **Examples**: `"500MB"`, `"2GB"`, `"1TB"`
- **Behavior**: Dataset generation will fail if output exceeds this limit

### `allowedFormats` (required)
- **Type**: Array of strings
- **Description**: List of file formats that datasets can be saved in
- **Supported Formats**: 
  - `"csv"` - Comma-separated values (human-readable)
  - `"json"` - JavaScript Object Notation (flexible structure)
  - `"parquet"` - Apache Parquet (efficient for large datasets)
  - `"pickle"` - Python pickle format (preserves Python objects)
- **Behavior**: Scripts that try to use unsupported formats will fail validation

### `retentionDays` (optional)
- **Type**: Number
- **Description**: Number of days to keep dataset files before cleanup
- **Default**: No automatic cleanup
- **Future Feature**: Will be used for automatic cleanup when `autoCleanup` is enabled

### `autoCleanup` (optional)
- **Type**: Boolean
- **Description**: Whether to automatically delete old dataset files
- **Default**: `false`
- **Future Feature**: Currently not implemented, reserved for future use

## File Storage Structure

Datasets are stored in the following structure:

```
{storageDirectory}/
├── {dataset_id}_{timestamp}/
│   ├── execute.py                 # Generated execution script
│   └── {dataset_name}_{id}.{format}  # Actual data file
└── {dataset_id}_{timestamp}/
    ├── execute.py
    └── {dataset_name}_{id}.{format}
```

Each dataset execution gets its own unique directory to prevent conflicts.

## Validation and Error Handling

The platform validates:

1. **Format Validation**: Ensures the dataset format is in `allowedFormats`
2. **Size Validation**: Checks that generated files don't exceed `maxFileSize`
3. **Directory Creation**: Automatically creates storage directory if needed
4. **Path Resolution**: Converts relative paths to absolute paths

## Example Configuration

```json
{
  "project": {
    "name": "ml-project",
    "description": "Machine Learning Project",
    "version": "1.0.0"
  },
  "python": {
    "executable": "/path/to/python",
    "version": "3.9+",
    "requirements": "./requirements.txt"
  },
  "environment": {
    "type": "virtualenv",
    "path": "./venv",
    "activate": "./venv/bin/activate"
  },
  "execution": {
    "timeout": 30000,
    "maxMemory": "512MB",
    "workingDirectory": "/path/to/project"
  },
  "datasets": {
    "storageDirectory": "/path/to/datasets",
    "maxFileSize": "1GB",
    "allowedFormats": ["csv", "json", "parquet"],
    "retentionDays": 30,
    "autoCleanup": false
  },
  "packages": {
    "pandas": "2.0.3",
    "numpy": "1.24.3"
  }
}
```

## Best Practices

### Storage Location
- Use a dedicated directory for datasets separate from code
- Ensure sufficient disk space for expected dataset sizes
- Consider using fast storage (SSD) for frequently accessed datasets

### File Size Limits
- Set realistic limits based on available memory and storage
- Consider network transfer times if datasets will be shared
- Start with conservative limits and adjust as needed

### Format Selection
- Use CSV for human-readable, smaller datasets
- Use Parquet for large datasets with complex schemas
- Use JSON for flexible, nested data structures
- Use Pickle only for Python-specific object preservation

### Security Considerations
- Ensure storage directory has appropriate permissions
- Consider encryption for sensitive datasets
- Implement backup strategies for important datasets

## Migration from Previous Versions

If you're upgrading from a version without dataset configuration:

1. Add the `datasets` section to your `vortex-ml.conf.json`
2. Set `storageDirectory` to your preferred location
3. Restart the server to load the new configuration
4. Existing datasets will continue to work with their current storage locations

## Troubleshooting

### "Directory creation failed"
- Check file permissions on the parent directory
- Ensure the path is valid and accessible
- Verify sufficient disk space

### "File size exceeds maximum"
- Increase `maxFileSize` in configuration
- Optimize your dataset generation script to produce smaller outputs
- Consider data sampling or compression techniques

### "Format not allowed"
- Check that the format is listed in `allowedFormats`
- Ensure format name matches exactly (case-sensitive)
- Verify the format is supported by your Python environment (e.g., pyarrow for Parquet)

## API Integration

The configuration is automatically loaded by the dataset service and enforced during:

- Dataset creation validation
- Script execution
- File storage operations
- Preview generation

No additional API calls are needed to use the configuration - it's handled transparently by the platform.
