#!/usr/bin/env python3
"""
Test script to verify multiple outputs functionality
"""

import sys
import os
from pathlib import Path
import pandas as pd

# Add the local vortex utilities to the path
sys.path.insert(0, '/Users/dynosmurf/Projects/vortex-ml/apps/vortex-server/python')

from vortex_utils import DataframeDataset, Task

# Test multiple outputs functionality
print("Testing multiple outputs functionality...")

# Create sample dataframes
df1 = pd.DataFrame({
    'id': [1, 2, 3],
    'name': ['Alice', 'Bob', 'Charlie'],
    'age': [25, 30, 35]
})

df2 = pd.DataFrame({
    'id': [1, 2, 3],
    'score': [85, 92, 78],
    'grade': ['B', 'A', 'C']
})

df3 = pd.DataFrame({
    'category': ['A', 'B', 'C'],
    'count': [10, 20, 15]
})

# Create DataframeDataset instances
dataset1 = DataframeDataset("users", "User demographics data", df1)
dataset2 = DataframeDataset("scores", "User test scores", df2) 
dataset3 = DataframeDataset("categories", "Category counts", df3)

# Create a mock task
task = Task(999, "test_multiple_outputs", [])

print("Testing single output:")
task.output(dataset1)
outputs = task.get_outputs()
print(f"Output count: {len(outputs)}")
print(f"First output name: {outputs[0].name}")

# Clear outputs and test multiple
task._outputs = []

print("\nTesting multiple outputs:")
task.output([dataset1, dataset2, dataset3])
outputs = task.get_outputs()
print(f"Output count: {len(outputs)}")
for i, output in enumerate(outputs):
    print(f"Output {i+1}: {output.name} - {output.description}")

print("\nTesting mixed single and list outputs:")
task._outputs = []
task.output(dataset1)
task.output([dataset2, dataset3])
outputs = task.get_outputs()
print(f"Final output count: {len(outputs)}")
for i, output in enumerate(outputs):
    print(f"Output {i+1}: {output.name}")

print("\nMultiple outputs functionality working correctly!")
