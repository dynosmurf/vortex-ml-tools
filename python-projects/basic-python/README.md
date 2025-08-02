# Basic Python Environment

This configuration uses system Python with no additional packages installed. Suitable for basic Python scripting and testing.

## Available Libraries

- Python standard library only
- No external packages (numpy, pandas, etc.)

## Use Cases

- Basic Python syntax testing
- Algorithm development without dependencies
- Educational purposes
- Quick Python calculations

## Sample Scripts

### Hello World

```python
print("Hello from basic Python!")
print(f"Python version: {__import__('sys').version}")
```

### Basic Math

```python
import math

def fibonacci(n):
    if n <= 1:
        return n
    return fibonacci(n-1) + fibonacci(n-2)

print("Fibonacci sequence:")
for i in range(10):
    print(f"F({i}) = {fibonacci(i)}")

print(f"\nPi = {math.pi}")
print(f"Square root of 2 = {math.sqrt(2)}")
```

### File Operations

```python
import os
import tempfile

# Create a temporary file
with tempfile.NamedTemporaryFile(mode='w', delete=False) as f:
    f.write("Hello from Vortex MLOps!")
    temp_path = f.name

# Read it back
with open(temp_path, 'r') as f:
    content = f.read()
    print(f"File content: {content}")

# Clean up
os.unlink(temp_path)
print("File operations completed successfully!")
```
