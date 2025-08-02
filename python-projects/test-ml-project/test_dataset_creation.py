"""
Test script to verify dataset generation functionality
"""
from vortex_dataset import RawDataset
import pandas as pd
import numpy as np

# Create a simple test dataset
np.random.seed(42)

# Generate some sample data
data = pd.DataFrame({
    'id': range(1, 51),
    'value': np.random.randn(50),
    'category': np.random.choice(['A', 'B', 'C'], 50),
    'score': np.random.randint(1, 101, 50)
})

# Create the dataset
dataset = RawDataset(
    name="test_dataset",
    description="Simple test dataset to verify the platform works",
    data=data,
    format="csv",
    tags=["test", "sample", "verification"]
)

print(f"Created dataset: {dataset}")
print(f"Shape: {dataset._get_data_shape()}")
print(f"Sample data:\n{dataset.get_sample()}")

# This would be returned in the actual platform
print("\nDataset ready for platform integration!")
