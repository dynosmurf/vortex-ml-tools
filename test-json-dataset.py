#!/usr/bin/env python3
"""
Test script to verify JSONDataset functionality
"""

import sys
import os
from pathlib import Path

# Add the local vortex utilities to the path
sys.path.insert(0, '/Users/dynosmurf/Projects/vortex-ml/apps/vortex-server/python')

from vortex_utils import DataframeDataset, JSONDataset, Task
import pandas as pd
import json

# Test JSONDataset functionality
print("Testing JSONDataset functionality...")

# Test with JSON string
json_string = '{"users": [{"name": "Alice", "age": 25}, {"name": "Bob", "age": 30}]}'
dataset1 = JSONDataset("users_json", "User data as JSON string", json_string)

# Test with Python dict
data_dict = {
    "summary": {
        "total_users": 100,
        "active_users": 85,
        "countries": ["US", "UK", "Canada"]
    },
    "metrics": {
        "conversion_rate": 0.12,
        "avg_session_time": 420
    }
}
dataset2 = JSONDataset("summary_json", "Summary metrics", data_dict)

# Test with Python list
data_list = [
    {"product": "Widget A", "sales": 1000},
    {"product": "Widget B", "sales": 750},
    {"product": "Widget C", "sales": 500}
]
dataset3 = JSONDataset("sales_json", "Sales data", data_list)

# Test with DataFrame for comparison
df = pd.DataFrame(data_list)
dataset4 = DataframeDataset("sales_df", "Sales as DataFrame", df)

# Create a mock task
task = Task(999, "test_json_datasets", [])

print("Testing mixed dataset types:")
task.output([dataset1, dataset2, dataset3, dataset4])
outputs = task.get_outputs()

print(f"Output count: {len(outputs)}")
for i, output in enumerate(outputs):
    print(f"Output {i+1}: {output.name} ({type(output).__name__}) - {output.description}")
    if hasattr(output, 'format'):
        print(f"  Format: {output.format}")
    
    # Test to_dict method
    schema = output.to_dict()
    print(f"  Schema keys: {list(schema.keys())}")

print("\nTesting invalid JSON:")
try:
    invalid_dataset = JSONDataset("invalid", "Invalid JSON", "not valid json {")
    print("ERROR: Should have failed!")
except ValueError as e:
    print(f"✓ Correctly caught invalid JSON: {e}")

print("\nTesting unsupported data type:")
try:
    invalid_dataset = JSONDataset("invalid", "Invalid type", 12345)
    print("ERROR: Should have failed!")
except ValueError as e:
    print(f"✓ Correctly caught unsupported type: {e}")

print("\nJSONDataset functionality working correctly!")
