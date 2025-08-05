# Test script for enhanced DataFrame rendering with DataTables
import pandas as pd
import numpy as np

# Create sample data
data = {
    'Name': ['Alice', 'Bob', 'Charlie', 'Diana', 'Eve', 'Frank', 'Grace', 'Henry'],
    'Age': [25, 30, 35, 28, 32, 27, 29, 33],
    'City': ['New York', 'London', 'Tokyo', 'Paris', 'Berlin', 'Sydney', 'Toronto', 'Moscow'],
    'Salary': [50000, 75000, 60000, 80000, 55000, 70000, 65000, 72000],
    'Department': ['Engineering', 'Marketing', 'Sales', 'Engineering', 'HR', 'Finance', 'Marketing', 'Sales']
}

df = pd.DataFrame(data)

# Test the enhanced DataFrame rendering
add_df(df, "Employee Data", show_shape=True)

# Create a larger dataset to test pagination
large_data = {
    'ID': range(1, 101),
    'Product': [f'Product_{i}' for i in range(1, 101)],
    'Price': np.random.uniform(10, 1000, 100).round(2),
    'Category': np.random.choice(['Electronics', 'Clothing', 'Books', 'Home', 'Sports'], 100),
    'In_Stock': np.random.choice([True, False], 100),
    'Rating': np.random.uniform(1, 5, 100).round(1)
}

large_df = pd.DataFrame(large_data)

# Test with max_rows parameter
add_df(large_df, "Product Catalog (First 50 rows)", max_rows=50, show_shape=True)

# Test with full dataset for pagination
add_df(large_df, "Complete Product Catalog", show_shape=True)

add_html("<h2>DataFrame Enhancement Test Complete</h2>")
add_html("<p>This test demonstrates enhanced DataFrame rendering with DataTables features including:</p>")
add_html("<ul>")
add_html("<li>Interactive sorting and filtering</li>")
add_html("<li>Pagination for large datasets</li>")
add_html("<li>Export buttons (Copy, CSV, Excel, Print)</li>")
add_html("<li>Responsive design</li>")
add_html("<li>Search functionality</li>")
add_html("</ul>")
