"""
Vortex MLOps Platform - Dataset Management Classes

This module provides classes for creating and managing datasets in the Vortex platform.
Users should import and use these classes in their dataset generation scripts.
"""

from typing import Dict, Any, List, Optional, Union
import json
import pandas as pd
import numpy as np
from datetime import datetime
from pathlib import Path


class RawDataset:
    """
    Class for creating raw datasets in the Vortex MLOps platform.
    
    This class should be instantiated by user scripts and returned to indicate
    successful dataset generation. The platform will handle serialization and
    storage of the actual data files.
    
    Example:
        ```python
        from vortex_dataset import RawDataset
        import pandas as pd
        
        # Generate or collect your data
        data = pd.DataFrame({'A': [1, 2, 3], 'B': [4, 5, 6]})
        
        # Create dataset instance
        dataset = RawDataset(
            name="my_dataset",
            description="Sample dataset for testing",
            data=data,
            format="csv",
            tags=["sample", "test"]
        )
        
        # Return the dataset (required)
        return dataset
        ```
    """
    
    def __init__(
        self,
        name: str,
        description: str,
        data: Union[pd.DataFrame, np.ndarray, List, Dict],
        format: str = "csv",
        tags: Optional[List[str]] = None,
        metadata: Optional[Dict[str, Any]] = None,
        schema: Optional[Dict[str, str]] = None
    ):
        """
        Initialize a RawDataset instance.
        
        Args:
            name: Name of the dataset
            description: Description of the dataset
            data: The actual data (DataFrame, array, list, or dict)
            format: Output format ("csv", "json", "parquet", "pickle")
            tags: List of tags for categorization
            metadata: Additional metadata dictionary
            schema: Data schema information (column_name -> data_type)
        """
        self.name = name
        self.description = description
        self.data = data
        self.format = format.lower()
        self.tags = tags or []
        self.metadata = metadata or {}
        self.schema = schema or {}
        self.created_at = datetime.now()
        
        # Validate format
        supported_formats = ["csv", "json", "parquet", "pickle"]
        if self.format not in supported_formats:
            raise ValueError(f"Format '{self.format}' not supported. Use one of: {supported_formats}")
        
        # Auto-generate schema for pandas DataFrames
        if isinstance(data, pd.DataFrame) and not schema:
            self.schema = {col: str(dtype) for col, dtype in data.dtypes.items()}
        
        # Add automatic metadata
        self.metadata.update({
            "generated_at": self.created_at.isoformat(),
            "data_type": type(data).__name__,
            "shape": self._get_data_shape(),
            "memory_usage": self._get_memory_usage()
        })
    
    def _get_data_shape(self) -> str:
        """Get string representation of data shape."""
        if hasattr(self.data, 'shape'):
            return str(self.data.shape)
        elif isinstance(self.data, (list, dict)):
            return f"({len(self.data)},)"
        return "unknown"
    
    def _get_memory_usage(self) -> str:
        """Get approximate memory usage."""
        try:
            if isinstance(self.data, pd.DataFrame):
                return f"{self.data.memory_usage(deep=True).sum()} bytes"
            elif isinstance(self.data, np.ndarray):
                return f"{self.data.nbytes} bytes"
            else:
                return "unknown"
        except:
            return "unknown"
    
    def to_dict(self) -> Dict[str, Any]:
        """
        Convert dataset metadata to dictionary (excludes actual data).
        This is used for serialization to the database.
        """
        return {
            "name": self.name,
            "description": self.description,
            "format": self.format,
            "tags": self.tags,
            "metadata": self.metadata,
            "schema": self.schema,
            "created_at": self.created_at.isoformat()
        }
    
    def save_data(self, file_path: Union[str, Path]) -> str:
        """
        Save the actual data to a file.
        
        Args:
            file_path: Path where to save the data
            
        Returns:
            str: Actual file path used for saving
        """
        file_path = Path(file_path)
        
        # Ensure the file has the correct extension
        if not file_path.suffix:
            file_path = file_path.with_suffix(f".{self.format}")
        
        # Create directory if it doesn't exist
        file_path.parent.mkdir(parents=True, exist_ok=True)
        
        # Save based on format
        if self.format == "csv" and isinstance(self.data, pd.DataFrame):
            self.data.to_csv(file_path, index=False)
        elif self.format == "json":
            if isinstance(self.data, pd.DataFrame):
                self.data.to_json(file_path, orient="records", indent=2)
            else:
                with open(file_path, 'w') as f:
                    json.dump(self.data, f, indent=2, default=str)
        elif self.format == "parquet" and isinstance(self.data, pd.DataFrame):
            self.data.to_parquet(file_path)
        elif self.format == "pickle":
            import pickle
            with open(file_path, 'wb') as f:
                pickle.dump(self.data, f)
        else:
            raise ValueError(f"Cannot save {type(self.data)} as {self.format}")
        
        return str(file_path)
    
    def get_sample(self, n: int = 5) -> Any:
        """Get a sample of the data for preview."""
        if isinstance(self.data, pd.DataFrame):
            return self.data.head(n)
        elif isinstance(self.data, np.ndarray):
            return self.data[:n]
        elif isinstance(self.data, list):
            return self.data[:n]
        elif isinstance(self.data, dict):
            items = list(self.data.items())[:n]
            return dict(items)
        return self.data
    
    def __repr__(self) -> str:
        return f"RawDataset(name='{self.name}', format='{self.format}', shape={self._get_data_shape()})"


# Example usage functions for documentation
def create_sample_csv_dataset():
    """Example: Creating a CSV dataset."""
    import pandas as pd
    
    data = pd.DataFrame({
        'user_id': range(1, 101),
        'age': np.random.randint(18, 80, 100),
        'score': np.random.normal(50, 15, 100)
    })
    
    return RawDataset(
        name="user_scores",
        description="Sample user scores dataset",
        data=data,
        format="csv",
        tags=["users", "scores", "sample"]
    )


def create_sample_json_dataset():
    """Example: Creating a JSON dataset."""
    data = [
        {"id": i, "value": np.random.random(), "category": f"cat_{i%3}"}
        for i in range(50)
    ]
    
    return RawDataset(
        name="random_data",
        description="Random data points in JSON format",
        data=data,
        format="json",
        tags=["random", "json", "sample"]
    )
