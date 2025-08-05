#!/usr/bin/env python3
"""
Test script to demonstrate DataFrame rendering with DataTables functionality.
This script creates sample data and shows various ways to display DataFrames.
"""

import pandas as pd
import numpy as np
import matplotlib.pyplot as plt
import seaborn as sns

# Create sample data for demonstration
np.random.seed(42)

# Sample sales data
sales_data = pd.DataFrame({
    'Date': pd.date_range('2023-01-01', periods=100, freq='D'),
    'Product': np.random.choice(['Widget A', 'Widget B', 'Widget C', 'Widget D'], 100),
    'Region': np.random.choice(['North', 'South', 'East', 'West'], 100),
    'Sales': np.random.randint(100, 1000, 100),
    'Profit': np.random.randint(10, 200, 100),
    'Customer_Rating': np.random.uniform(1, 5, 100).round(2)
})

# Start the HTML document
visualization_helper.start_html_document("DataFrame Rendering Demo")

# Add a header
add_html('<h1 class="header">DataFrame Rendering with DataTables Demo</h1>')
add_html('<div class="description">This demo showcases the new <code>add_df()</code> function that renders pandas DataFrames with interactive DataTables functionality.</div>')

# Example 1: Basic DataFrame display
add_html('<h2>Example 1: Basic DataFrame Display</h2>')
add_html('<p>Here\'s our sample sales data with default settings:</p>')
add_df(sales_data, title="Sales Data Overview")

# Example 2: Limited rows with custom title
add_html('<h2>Example 2: Limited Rows Display</h2>')
add_html('<p>Same data but limited to first 20 rows:</p>')
add_df(sales_data, title="Sales Data (First 20 Rows)", max_rows=20)

# Example 3: Summary statistics
add_html('<h2>Example 3: Summary Statistics</h2>')
add_html('<p>Statistical summary of numerical columns:</p>')
summary_stats = sales_data.describe()
add_df(summary_stats, title="Statistical Summary", show_shape=True)

# Example 4: Pivot table
add_html('<h2>Example 4: Pivot Table</h2>')
add_html('<p>Sales by Product and Region:</p>')
pivot_table = sales_data.pivot_table(
    values=['Sales', 'Profit'], 
    index='Product', 
    columns='Region', 
    aggfunc='mean'
).round(2)
add_df(pivot_table, title="Average Sales & Profit by Product and Region")

# Example 5: Top performers
add_html('<h2>Example 5: Top Performing Records</h2>')
add_html('<p>Top 10 records by sales performance:</p>')
top_sales = sales_data.nlargest(10, 'Sales')[['Date', 'Product', 'Region', 'Sales', 'Profit', 'Customer_Rating']]
add_df(top_sales, title="Top 10 Sales Records", show_shape=False)

# Example 6: Correlation matrix
add_html('<h2>Example 6: Correlation Matrix</h2>')
add_html('<p>Correlation between numerical variables:</p>')
numerical_cols = ['Sales', 'Profit', 'Customer_Rating']
correlation_matrix = sales_data[numerical_cols].corr().round(3)
add_df(correlation_matrix, title="Correlation Matrix")

# Add a visualization with matplotlib
add_html('<h2>Bonus: Visualization Integration</h2>')
add_html('<p>The DataFrame functionality works seamlessly with existing visualization features:</p>')

# Create a simple visualization
plt.figure(figsize=(10, 6))
sales_by_product = sales_data.groupby('Product')['Sales'].sum().sort_values(ascending=False)
plt.bar(sales_by_product.index, sales_by_product.values, color='skyblue', edgecolor='navy', alpha=0.7)
plt.title('Total Sales by Product', fontsize=16, fontweight='bold')
plt.xlabel('Product', fontsize=12)
plt.ylabel('Total Sales', fontsize=12)
plt.xticks(rotation=45)
plt.grid(axis='y', alpha=0.3)
plt.tight_layout()

add_figure(plt.gcf(), "Total Sales by Product")

# Add the data behind the chart
add_html('<p>Here\'s the data used to create the chart above:</p>')
chart_data = sales_by_product.reset_index()
chart_data.columns = ['Product', 'Total Sales']
add_df(chart_data, title="Sales by Product Data", show_shape=False)

# Conclusion
add_html('<h2>Features Demonstrated</h2>')
add_html('''
<ul>
    <li><strong>Interactive Tables:</strong> Sort, search, and paginate through large datasets</li>
    <li><strong>Export Options:</strong> Copy, CSV, Excel, and Print functionality</li>
    <li><strong>Responsive Design:</strong> Tables adapt to different screen sizes</li>
    <li><strong>Customizable Display:</strong> Control title, row limits, and shape information</li>
    <li><strong>Seamless Integration:</strong> Works perfectly with existing visualization functions</li>
    <li><strong>Professional Styling:</strong> Clean, modern appearance with hover effects</li>
</ul>
''')

add_html('<div class="description">Try interacting with the tables above - you can search, sort columns, change page size, and export data in various formats!</div>')

# Finalize the HTML document
visualization_helper.finish_html_document()

# Output the visualization
viz.output_html(visualization_helper.get_html())
