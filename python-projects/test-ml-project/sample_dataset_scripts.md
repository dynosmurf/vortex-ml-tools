# Sample Dataset Generation Scripts for Vortex ML Platform

Here are some example scripts that can be used in the Dataset Manager to generate different types of datasets.

## 1. Sales Data Dataset

```python
from vortex_dataset import RawDataset
import pandas as pd
import numpy as np
from datetime import datetime, timedelta

# Generate sales data
np.random.seed(42)
start_date = datetime(2023, 1, 1)
dates = [start_date + timedelta(days=x) for x in range(365)]

sales_data = []
for date in dates:
    # Seasonal variations
    month_factor = 1 + 0.3 * np.sin(2 * np.pi * date.month / 12)
    
    # Weekly patterns (higher sales on weekends)
    weekday_factor = 1.2 if date.weekday() >= 5 else 1.0
    
    # Base sales with variations
    base_sales = 1000 * month_factor * weekday_factor
    actual_sales = np.random.normal(base_sales, base_sales * 0.2)
    
    sales_data.append({
        'date': date.strftime('%Y-%m-%d'),
        'sales': max(0, round(actual_sales, 2)),
        'customers': np.random.poisson(actual_sales / 50),
        'avg_order_value': round(actual_sales / max(1, np.random.poisson(actual_sales / 50)), 2)
    })

df = pd.DataFrame(sales_data)

dataset = RawDataset(
    name="sales_2023",
    description="Daily sales data with seasonal patterns for 2023",
    data=df,
    format="csv",
    tags=["sales", "time-series", "retail", "2023"]
)

return dataset
```

## 2. Customer Segmentation Dataset

```python
from vortex_dataset import RawDataset
import pandas as pd
import numpy as np

# Generate customer data
np.random.seed(123)
n_customers = 1000

# Customer segments
segments = ['Premium', 'Regular', 'Budget']
segment_probs = [0.2, 0.5, 0.3]

customers = []
for i in range(n_customers):
    segment = np.random.choice(segments, p=segment_probs)
    
    if segment == 'Premium':
        annual_spend = np.random.normal(5000, 1500)
        frequency = np.random.poisson(15)
        age = np.random.normal(45, 10)
    elif segment == 'Regular':
        annual_spend = np.random.normal(2000, 600)
        frequency = np.random.poisson(8)
        age = np.random.normal(35, 12)
    else:  # Budget
        annual_spend = np.random.normal(800, 300)
        frequency = np.random.poisson(4)
        age = np.random.normal(28, 8)
    
    customers.append({
        'customer_id': f'CUST_{i+1:04d}',
        'segment': segment,
        'annual_spend': max(0, round(annual_spend, 2)),
        'purchase_frequency': max(1, frequency),
        'age': max(18, round(age)),
        'satisfaction_score': np.random.uniform(1, 10)
    })

df = pd.DataFrame(customers)

dataset = RawDataset(
    name="customer_segments",
    description="Customer segmentation data with spending and demographic info",
    data=df,
    format="csv",
    tags=["customers", "segmentation", "demographics", "marketing"]
)

return dataset
```

## 3. IoT Sensor Data

```python
from vortex_dataset import RawDataset
import pandas as pd
import numpy as np
from datetime import datetime, timedelta

# Generate IoT sensor data
np.random.seed(456)
start_time = datetime.now() - timedelta(hours=24)
time_points = [start_time + timedelta(minutes=x) for x in range(1440)]  # 24 hours, 1-minute intervals

sensor_data = []
for i, timestamp in enumerate(time_points):
    # Simulate daily temperature pattern
    hour = timestamp.hour
    base_temp = 20 + 5 * np.sin(2 * np.pi * (hour - 6) / 24)  # Daily cycle
    temperature = base_temp + np.random.normal(0, 1)
    
    # Humidity inversely related to temperature
    humidity = 70 - (temperature - 20) * 2 + np.random.normal(0, 5)
    humidity = max(10, min(100, humidity))
    
    # Pressure with small variations
    pressure = 1013.25 + np.random.normal(0, 2)
    
    sensor_data.append({
        'timestamp': timestamp.isoformat(),
        'sensor_id': 'TEMP_001',
        'temperature': round(temperature, 2),
        'humidity': round(humidity, 1),
        'pressure': round(pressure, 2),
        'battery_level': max(0, 100 - i * 0.05 + np.random.normal(0, 1))  # Slowly draining
    })

df = pd.DataFrame(sensor_data)

dataset = RawDataset(
    name="iot_sensor_24h",
    description="24-hour IoT sensor data with temperature, humidity, and pressure",
    data=df,
    format="csv",
    tags=["iot", "sensors", "time-series", "temperature", "environmental"]
)

return dataset
```

## 4. Machine Learning Features Dataset

```python
from vortex_dataset import RawDataset
import pandas as pd
import numpy as np
from sklearn.datasets import make_classification

# Generate synthetic classification dataset
np.random.seed(789)
X, y = make_classification(
    n_samples=1000,
    n_features=10,
    n_informative=8,
    n_redundant=2,
    n_classes=3,
    n_clusters_per_class=1,
    class_sep=1.0,
    random_state=42
)

# Create feature names
feature_names = [f'feature_{i+1}' for i in range(X.shape[1])]

# Combine features and target
data = pd.DataFrame(X, columns=feature_names)
data['target'] = y
data['target_label'] = data['target'].map({0: 'Class_A', 1: 'Class_B', 2: 'Class_C'})

# Add some metadata columns
data['sample_id'] = [f'SAMPLE_{i+1:04d}' for i in range(len(data))]
data['data_quality'] = np.random.choice(['High', 'Medium', 'Low'], size=len(data), p=[0.7, 0.2, 0.1])

dataset = RawDataset(
    name="ml_features_classification",
    description="Synthetic dataset for multiclass classification with 10 features",
    data=data,
    format="csv",
    tags=["machine-learning", "classification", "synthetic", "features"]
)

return dataset
```

## 5. Web Analytics Dataset

```python
from vortex_dataset import RawDataset
import pandas as pd
import numpy as np
from datetime import datetime, timedelta

# Generate web analytics data
np.random.seed(999)
start_date = datetime.now() - timedelta(days=30)
dates = [start_date + timedelta(days=x) for x in range(30)]

pages = ['/home', '/products', '/about', '/contact', '/blog', '/pricing']
sources = ['organic', 'direct', 'social', 'email', 'paid']
devices = ['desktop', 'mobile', 'tablet']

analytics_data = []
for date in dates:
    # Daily traffic variations
    base_traffic = 1000
    if date.weekday() < 5:  # Weekdays
        daily_traffic = np.random.poisson(base_traffic)
    else:  # Weekends
        daily_traffic = np.random.poisson(base_traffic * 0.7)
    
    for _ in range(daily_traffic):
        page = np.random.choice(pages, p=[0.3, 0.25, 0.15, 0.1, 0.15, 0.05])
        source = np.random.choice(sources, p=[0.4, 0.25, 0.15, 0.1, 0.1])
        device = np.random.choice(devices, p=[0.6, 0.35, 0.05])
        
        # Session duration varies by page and device
        if page == '/home':
            duration = np.random.exponential(120)  # 2 minutes average
        elif page == '/products':
            duration = np.random.exponential(300)  # 5 minutes average
        else:
            duration = np.random.exponential(180)  # 3 minutes average
        
        # Mobile sessions tend to be shorter
        if device == 'mobile':
            duration *= 0.7
        
        analytics_data.append({
            'date': date.strftime('%Y-%m-%d'),
            'page': page,
            'source': source,
            'device': device,
            'session_duration': round(max(10, duration), 0),
            'bounce_rate': 1 if duration < 30 else 0,
            'conversion': 1 if (page == '/pricing' and np.random.random() < 0.1) else 0
        })

df = pd.DataFrame(analytics_data)

dataset = RawDataset(
    name="web_analytics_30d",
    description="30 days of web analytics data with pages, sources, and user behavior",
    data=df,
    format="csv",
    tags=["web-analytics", "traffic", "user-behavior", "conversion"]
)

return dataset
```

## Usage Instructions

1. Copy one of the scripts above
2. Paste it into the Dataset Manager's script editor
3. Modify the name, description, and tags as needed
4. Click "Save" to store the script
5. Click "Generate Dataset" to execute and create the actual data file
6. Use "Preview Data" to see a sample of the generated dataset

These scripts demonstrate different types of datasets commonly used in ML and data analysis projects.
