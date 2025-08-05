#!/usr/bin/env python3
"""
Test script to verify viz.inputs functionality.
This script can be used in a visualization to test that input datasets are properly available.
"""

# Test that viz.inputs contains the input datasets
print("Testing viz.inputs functionality...")
print(f"Number of input datasets: {len(viz.inputs)}")

for i, dataset in enumerate(viz.inputs):
    print(f"Dataset {i+1}:")
    print(f"  - ID: {dataset.id}")
    print(f"  - Name: {dataset.name}")
    print(f"  - Description: {dataset.description}")
    print(f"  - Format: {dataset.format}")
    print(f"  - File Path: {dataset.file_path}")
    print(f"  - Alias: {dataset.alias}")

# Create a simple HTML visualization showing the input datasets
html_content = """
<div style="max-width: 800px; margin: 0 auto; padding: 20px;">
    <h1>Visualization Input Datasets Test</h1>
    <p>This visualization demonstrates that viz.inputs contains the input dataset instances.</p>
"""

html_content += f"<h2>Found {len(viz.inputs)} Input Dataset(s)</h2>"

for i, dataset in enumerate(viz.inputs):
    html_content += f"""
    <div style="border: 1px solid #ddd; margin: 10px 0; padding: 15px; border-radius: 5px;">
        <h3>Dataset {i+1}: {dataset.name}</h3>
        <ul>
            <li><strong>ID:</strong> {dataset.id}</li>
            <li><strong>Description:</strong> {dataset.description}</li>
            <li><strong>Format:</strong> {dataset.format}</li>
            <li><strong>Alias:</strong> {dataset.alias}</li>
            <li><strong>File Path:</strong> {dataset.file_path}</li>
        </ul>
    </div>
    """

html_content += """
</div>
"""

# Output the HTML using the new viz.output_html() method
viz.output_html(html_content)
