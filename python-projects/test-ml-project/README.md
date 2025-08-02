# Test ML Project - Virtual Environment

This directory contains a Python virtual environment configured with machine learning libraries for use with the Vortex MLOps platform.

## Virtual Environment Setup

The virtual environment is located at:
```
/Users/dynosmurf/Projects/vortex-ml/python-projects/test-ml-project/venv/
```

## Installed Packages

The following ML and data science packages are installed:

- **numpy** (1.24.3) - Numerical computing
- **pandas** (2.0.3) - Data manipulation and analysis
- **matplotlib** (3.7.2) - Data visualization
- **scikit-learn** (1.3.0) - Machine learning library
- **seaborn** (0.12.2) - Statistical data visualization
- **jupyter** (1.0.0) - Interactive computing environment

## Integration with Vortex Platform

The Vortex MLOps platform has been configured to execute Python code using this virtual environment. When you run Python scripts through the web interface, they will have access to all the installed ML libraries.

### Key Configuration

The platform's Python execution service (`python-code.service.ts`) has been updated to use:
```typescript
const venvPythonPath = '/Users/dynosmurf/Projects/vortex-ml/python-projects/test-ml-project/venv/bin/python';
```

## Sample Scripts

See `sample_scripts.md` for example Python scripts that demonstrate:

1. **Virtual Environment Verification** - Check that libraries are properly installed
2. **Data Analysis** - Basic pandas operations and data manipulation
3. **Machine Learning** - Classification with scikit-learn
4. **Data Visualization Setup** - Preparing data for matplotlib/seaborn
5. **Advanced Analysis** - PCA, clustering, and preprocessing

## Testing the Setup

You can test the virtual environment integration by:

1. Opening the Vortex MLOps platform at http://localhost:5173
2. Creating a new Python script
3. Using any of the sample scripts from `sample_scripts.md`
4. Running the script to verify ML libraries are accessible

## Benefits

This setup provides:

- ✅ Isolated Python environment with specific package versions
- ✅ Consistent ML library availability across different development environments
- ✅ Easy package management and dependency control
- ✅ Seamless integration with the web-based code execution platform

## Future Enhancements

Potential improvements could include:

- Support for multiple virtual environments
- Dynamic environment selection from the web interface
- Package installation through the web UI
- Environment sharing and export capabilities
