# Vortex MLOps Configuration System

This document explains how to configure and run the Vortex MLOps platform with custom Python environments.

## Configuration File Format

The platform uses JSON configuration files to specify Python execution environments. Here's the structure:

### vortex-ml.conf.json

```json
{
  "project": {
    "name": "your-project-name",
    "description": "Project description",
    "version": "1.0.0"
  },
  "python": {
    "executable": "/path/to/python/executable",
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
    "workingDirectory": "/path/to/working/directory"
  },
  "packages": {
    "numpy": "1.24.3",
    "pandas": "2.0.3",
    "matplotlib": "3.7.2"
  }
}
```

## Running the Platform

### Method 1: Using Default Configuration

The platform will automatically use the default configuration file:

```bash
pnpm dev
```

Default config location: `/Users/dynosmurf/Projects/vortex-ml/python-projects/test-ml-project/vortex-ml.conf.json`

### Method 2: Using Environment Variable

Set the config path via environment variable:

```bash
export VORTEX_CONFIG_PATH="/path/to/your/vortex-ml.conf.json"
pnpm dev:config
```

### Method 3: Using the Start Script

Use the convenient start script:

```bash
# Use default config
./start-dev.sh

# Use custom config
./start-dev.sh /path/to/your/vortex-ml.conf.json
```

## Configuration Fields

### Project Section

- **name**: Display name for your project
- **description**: Project description
- **version**: Project version

### Python Section

- **executable**: Full path to Python executable (virtual environment recommended)
- **version**: Minimum Python version required
- **requirements**: Path to requirements.txt file

### Environment Section

- **type**: Environment type (virtualenv, conda, pyenv, etc.)
- **path**: Path to the environment directory
- **activate**: Path to activation script

### Execution Section

- **timeout**: Maximum execution time in milliseconds
- **maxMemory**: Memory limit for Python processes
- **workingDirectory**: Working directory for Python execution

### Packages Section

List of installed packages with their versions for documentation purposes.

## Creating New Configurations

### For a New Virtual Environment Project

1. Create your project directory:

```bash
mkdir /path/to/new-project
cd /path/to/new-project
```

2. Set up virtual environment:

```bash
python3 -m venv venv
source venv/bin/activate
pip install numpy pandas matplotlib scikit-learn
```

3. Create configuration file:

```bash
cp /Users/dynosmurf/Projects/vortex-ml/python-projects/test-ml-project/vortex-ml.conf.json ./vortex-ml.conf.json
```

4. Update paths in the configuration:
   - Update `python.executable` to your venv's python path
   - Update `execution.workingDirectory` to your project path
   - Update `environment.path` and `environment.activate`

5. Start the platform:

```bash
./start-dev.sh /path/to/new-project/vortex-ml.conf.json
```

## Benefits

- ✅ **No Hardcoded Paths**: Python executable path is configurable
- ✅ **Multiple Environments**: Easy switching between different Python environments
- ✅ **Project Isolation**: Each project can have its own configuration
- ✅ **Version Control Friendly**: Configuration files can be committed with projects
- ✅ **Development Flexibility**: Easy testing with different Python setups

## Troubleshooting

### Configuration Not Found

```
❌ Failed to load configuration: Configuration file not found
```

**Solution**: Ensure the config file path is correct and the file exists.

### Python Executable Not Found

```
❌ Python executable not found: /path/to/python
```

**Solution**: Verify the Python executable path in your configuration file.

### Permission Errors

```
❌ Process error: spawn /path/to/python EACCES
```

**Solution**: Ensure the Python executable has proper permissions:

```bash
chmod +x /path/to/python
```

## Example Configurations

See the `python-projects/` directory for example configurations for different types of Python environments.
