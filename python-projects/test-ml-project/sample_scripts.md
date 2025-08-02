# MLOps Platform Sample Scripts

## Script 1: Virtual Environment Test

```python
import pandas as pd
import numpy as np

print(f"Pandas version: {pd.__version__}")
print(f"NumPy version: {np.__version__}")
print("✅ Virtual environment working correctly!")
```

## Script 2: Data Analysis with Pandas

```python
import pandas as pd
import numpy as np

# Create sample data
data = {
    'name': ['Alice', 'Bob', 'Charlie', 'Diana', 'Eve'],
    'age': [25, 30, 35, 28, 32],
    'salary': [50000, 75000, 85000, 62000, 78000],
    'department': ['Engineering', 'Marketing', 'Engineering', 'Sales', 'Marketing']
}

df = pd.DataFrame(data)

print("Sample Dataset:")
print(df)
print("\nDataset Info:")
print(f"Shape: {df.shape}")
print(f"Columns: {list(df.columns)}")
print("\nSummary Statistics:")
print(df.describe())
```

## Script 3: Machine Learning Classification

```python
import numpy as np
import pandas as pd
from sklearn.datasets import make_classification
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, classification_report

# Generate sample dataset
X, y = make_classification(n_samples=1000, n_features=20, n_informative=10,
                          n_redundant=10, n_clusters_per_class=1, random_state=42)

print("Dataset generated successfully!")
print(f"Features shape: {X.shape}")
print(f"Target shape: {y.shape}")

# Split the data
X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

# Train model
clf = RandomForestClassifier(n_estimators=100, random_state=42)
clf.fit(X_train, y_train)

# Make predictions
y_pred = clf.predict(X_test)

# Evaluate
accuracy = accuracy_score(y_test, y_pred)
print(f"\nModel Accuracy: {accuracy:.4f}")

# Feature importance
feature_names = [f'feature_{i}' for i in range(X.shape[1])]
feature_importance = pd.DataFrame({
    'feature': feature_names,
    'importance': clf.feature_importances_
}).sort_values('importance', ascending=False)

print("\nTop 5 most important features:")
print(feature_importance.head())
```

## Script 4: Data Visualization Setup

```python
import matplotlib.pyplot as plt
import seaborn as sns
import numpy as np
import pandas as pd

# Create sample data for visualization
np.random.seed(42)
data = {
    'x': np.random.randn(100),
    'y': np.random.randn(100),
    'category': np.random.choice(['A', 'B', 'C'], 100)
}

df = pd.DataFrame(data)

print("Sample data for visualization:")
print(df.head())
print(f"\nData shape: {df.shape}")
print(f"Categories: {df['category'].value_counts().to_dict()}")

# Note: Actual plotting would require display capability
print("\n📊 Data is ready for visualization!")
print("Available plotting libraries: matplotlib, seaborn")
```

## Script 5: Advanced Analysis

```python
import numpy as np
import pandas as pd
from sklearn.preprocessing import StandardScaler
from sklearn.decomposition import PCA
from sklearn.cluster import KMeans

# Generate sample dataset
np.random.seed(42)
data = np.random.randn(200, 10)
df = pd.DataFrame(data, columns=[f'feature_{i}' for i in range(10)])

print("Original dataset:")
print(f"Shape: {df.shape}")
print(f"First few rows:\n{df.head()}")

# Standardize the data
scaler = StandardScaler()
data_scaled = scaler.fit_transform(df)

# Apply PCA
pca = PCA(n_components=3)
data_pca = pca.fit_transform(data_scaled)

print(f"\nPCA Results:")
print(f"Explained variance ratio: {pca.explained_variance_ratio_}")
print(f"Total explained variance: {pca.explained_variance_ratio_.sum():.4f}")

# Apply K-means clustering
kmeans = KMeans(n_clusters=3, random_state=42)
clusters = kmeans.fit_predict(data_scaled)

print(f"\nClustering Results:")
unique, counts = np.unique(clusters, return_counts=True)
cluster_info = dict(zip(unique, counts))
print(f"Cluster distribution: {cluster_info}")

print("\n✅ Advanced ML analysis completed successfully!")
```
