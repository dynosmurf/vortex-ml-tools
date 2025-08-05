# Vortex ML

Streamlined ML Devops and Development Platform

## Configuration

Vortex ML uses a configuration-driven approach to integrate with Python projects. The configuration is managed through:

### Environment Configuration

1. **Server Environment Variables** (`.env` file in `apps/vortex-server/`):
   ```env
   # Path to your project's vortex-ml.conf.json file
   VORTEX_CONFIG_PATH=/path/to/your/project/vortex-ml.conf.json
   
   # Server settings
   PORT=3000
   HOST=0.0.0.0
   ```

2. **Project Configuration** (`vortex-ml.conf.json` in your Python project):
   ```json
   {
     "project": {
       "name": "your-project-name",
       "description": "Project description",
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
       "workingDirectory": "/absolute/path/to/project"
     },
     "vortex": {
       "outputDirectory": "./vortex"
     },
     "datasets": {
       "maxFileSize": "1GB",
       "allowedFormats": ["csv", "json", "parquet", "pickle"],
       "retentionDays": 30,
       "autoCleanup": false
     },
     "packages": {
       "numpy": "1.24.3",
       "pandas": "2.0.3"
     }
   }
   ```

### Vortex Output Directory Structure

The `vortex.outputDirectory` configuration specifies where Vortex will create its outputs relative to the config file location. This directory will contain:

```
vortex/
├── scripts/       # Generated Python scripts for tasks and visualizations
├── visualizations/ # Generated HTML visualization files
├── datasets/      # Generated datasets from task executions
├── tasks/         # Task execution outputs and artifacts
└── logs/          # Execution logs and debugging information
```

### Setup Steps

1. **Copy environment template**:
   ```bash
   cd apps/vortex-server
   cp .env.example .env
   ```

2. **Configure your project path** in `.env`:
   ```env
   VORTEX_CONFIG_PATH=/path/to/your/project/vortex-ml.conf.json
   ```

3. **Create project configuration** in your Python project root:
   ```bash
   # Create vortex-ml.conf.json with your project settings
   ```

4. **Start development server**:
   ```bash
   ./start-dev.sh
   ```

### Benefits

- **🔧 No hardcoded paths** - All file locations are configurable
- **📁 Organized outputs** - Structured directory layout for all generated files
- **🔄 Easy project switching** - Change projects by updating the `.env` file
- **⚙️ Environment isolation** - Each project maintains its own configuration
- **🚀 Simple deployment** - Environment-based configuration for different stages

## Configuration

Vortex ML requires configuration to connect to your Python ML projects. The server reads configuration from environment variables defined in a `.env` file.

### Setup

1. **Create environment configuration:**
   ```bash
   cd apps/vortex-server
   cp .env.example .env
   ```

2. **Configure your Python project path:**
   Edit `apps/vortex-server/.env` and set `VORTEX_CONFIG_PATH` to the absolute path of your project's `vortex-ml.conf.json` file:
   ```bash
   VORTEX_CONFIG_PATH=/absolute/path/to/your/project/vortex-ml.conf.json
   ```

3. **Start the development server:**
   ```bash
   ./start-dev.sh
   ```

### Environment Variables

| Variable | Description | Required | Default |
|----------|-------------|----------|---------|
| `VORTEX_CONFIG_PATH` | Absolute path to your project's vortex-ml.conf.json file | Yes | - |
| `PORT` | Server port | No | 3000 |
| `HOST` | Server host | No | 0.0.0.0 |

### Error Handling

- If `VORTEX_CONFIG_PATH` is not set, the server will log an error and exit
- If the specified configuration file doesn't exist, the server will log an error and exit
- The server validates the configuration file path before attempting to start
