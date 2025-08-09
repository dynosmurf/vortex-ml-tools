#!/usr/bin/env python3
"""
Vortex ML Python Utilities

This module provides utility classes and functions for Vortex ML task execution,
including dataset handling, output management, and viz support.

These are used in the injected header and footer of user scripts to integrate
with the Vortex ML platform, allowing users to create and manage datasets.

TODO: There is a lot of cruft here that needs attention
"""

import sys
import json
import os
import pandas as pd
from pathlib import Path
from typing import List, Union, Optional, Dict, Any
import base64
from io import BytesIO

# Store original print for system messages
original_print = print

# Enhanced print function for real-time output tracking
def vortex_print(*args, **kwargs):
    output = ' '.join(str(arg) for arg in args)
    original_print(f"VORTEX_OUTPUT:{output}", flush=True)

# Replace built-in print with our enhanced version in user code
print = vortex_print


class DataframeDataset:
    """Class representing a dataframe dataset that can be created and returned by task scripts."""
    
    def __init__(self, name: str, description: str, data: pd.DataFrame, 
                 format: str = "csv", tags: Optional[List[str]] = None, 
                 metadata: Optional[Dict[str, Any]] = None):
        self.name = name
        self.description = description
        self.data = data
        self.format = format.lower()
        self.tags = tags or []
        self.metadata = metadata or {}
        
        # Validate format
        if self.format not in ['csv', 'parquet', 'json']:
            raise ValueError(f"Unsupported format: {format}. Supported formats: csv, parquet, json")
    
    def save_data(self, base_path: str) -> str:
        """Save the dataset to disk and return the actual file path."""
        if self.format == 'csv':
            file_path = f"{base_path}.csv"
            self.data.to_csv(file_path, index=False)
        elif self.format == 'parquet':
            file_path = f"{base_path}.parquet"
            self.data.to_parquet(file_path, index=False)
        elif self.format == 'json':
            file_path = f"{base_path}.json"
            self.data.to_json(file_path, orient='records', indent=2)
        else:
            raise ValueError(f"Unsupported format: {self.format}")
        
        return file_path
    
    def to_dict(self) -> Dict[str, Any]:
        """Convert dataset metadata to dictionary."""
        return {
            "name": self.name,
            "description": self.description,
            "format": self.format,
            "tags": self.tags,
            "metadata": self.metadata,
            "shape": list(self.data.shape),
            "columns": list(self.data.columns),
            "dtypes": {col: str(dtype) for col, dtype in self.data.dtypes.items()}
        }


class JSONDataset:
    """Class representing a JSON dataset that can be created and returned by task scripts."""
    
    def __init__(self, name: str, description: str, data: Union[str, Dict, List], 
                 tags: Optional[List[str]] = None, 
                 metadata: Optional[Dict[str, Any]] = None):
        self.name = name
        self.description = description
        self.format = "json"
        self.tags = tags or []
        self.metadata = metadata or {}
        
        # Handle different input types
        if isinstance(data, str):
            # Validate that it's valid JSON
            try:
                json.loads(data)
                self.data = data
            except json.JSONDecodeError as e:
                raise ValueError(f"Invalid JSON string provided: {e}")
        elif isinstance(data, (dict, list)):
            # Convert dict/list to JSON string
            self.data = json.dumps(data, indent=2)
        else:
            raise ValueError(f"Unsupported data type for JSONDataset: {type(data)}. Must be str, dict, or list")
    
    def save_data(self, base_path: str) -> str:
        """Save the JSON dataset to disk and return the actual file path."""
        file_path = f"{base_path}.json"
        
        with open(file_path, 'w', encoding='utf-8') as f:
            f.write(self.data)
        
        return file_path
    
    def to_dict(self) -> Dict[str, Any]:
        """Convert dataset information to dictionary for schema storage."""
        # Parse JSON to get some basic info about structure
        try:
            parsed_data = json.loads(self.data)
            if isinstance(parsed_data, dict):
                schema_info = {
                    "type": "object",
                    "keys": list(parsed_data.keys()) if parsed_data else [],
                    "key_count": len(parsed_data) if parsed_data else 0
                }
            elif isinstance(parsed_data, list):
                schema_info = {
                    "type": "array",
                    "length": len(parsed_data),
                    "sample_item_type": type(parsed_data[0]).__name__ if parsed_data else None
                }
            else:
                schema_info = {
                    "type": type(parsed_data).__name__
                }
        except json.JSONDecodeError:
            schema_info = {"type": "invalid_json"}
        
        return {
            "name": self.name,
            "description": self.description,
            "format": self.format,
            "tags": self.tags,
            "metadata": self.metadata,
            "schema": schema_info,
            "data_length": len(self.data)
        }


class InputDataset:
    """Class representing an input dataset available to the task."""
    
    def __init__(self, id: int, name: str, description: str, file_path: str, 
                 format: str, version: int, alias: str, schema: Optional[Dict] = None,
                 metadata: Optional[Dict] = None):
        self.id = id
        self.name = name
        self.description = description
        self.file_path = file_path
        self.format = format
        self.version = version
        self.alias = alias
        self.schema = schema
        self.metadata = metadata
        self._data = None
    
    @property
    def data(self) -> pd.DataFrame:
        """Lazily load and return the dataset."""
        if self._data is None:
            if self.format.lower() == 'csv':
                self._data = pd.read_csv(self.file_path, low_memory=False)
            elif self.format.lower() == 'parquet':
                self._data = pd.read_parquet(self.file_path)
            elif self.format.lower() == 'json':
                self._data = pd.read_json(self.file_path)
            else:
                raise ValueError(f"Unsupported format: {self.format}")
        return self._data
    
    def __repr__(self):
        return f"InputDataset(name='{self.name}', version={self.version}, shape={self.data.shape})"


class Task:
    """Main task class that provides access to inputs and output handling."""
    
    def __init__(self, task_id: int, task_name: str, input_datasets: List[InputDataset]):
        self.id = task_id
        self.name = task_name
        self.inputs = input_datasets
        self._outputs = []
    
    def output(self, dataset: Union[DataframeDataset, JSONDataset, List[Union[DataframeDataset, JSONDataset]]]):
        """Set the output dataset(s) for this task. Can accept DataframeDataset, JSONDataset, or a list of datasets."""
        if isinstance(dataset, list):
            self._outputs.extend(dataset)
        else:
            self._outputs.append(dataset)
    
    def get_outputs(self) -> List[Union[DataframeDataset, JSONDataset]]:
        """Get all output datasets."""
        return self._outputs


class Viz:
    """Main viz class for creating and outputting vizs."""
    
    def __init__(self, viz_id: int, input_datasets: List = None):
        self.id = viz_id
        self.inputs = input_datasets or []
        self._html_content = None
        self.viz_helper = VizHelper()
    
    def output_html(self, html_content: str):
        """Output HTML content for the viz."""
        self._html_content = html_content
        
    def get_html(self) -> str:
        """Get the HTML content for this viz."""
        if self._html_content is None:
            raise ValueError("No HTML content has been set. Call viz.output_html() with your HTML content.")
        return self._html_content


class VizHelper:
    """Helper class for viz-specific functionality."""
    
    def __init__(self):
        self.html_output = ""
        # Automatically start the HTML document with required dependencies
        self.start_html_document("Vortex ML Visualization")
    
    def fig_to_base64(self, fig):
        """Convert matplotlib figure to base64 string."""
        import matplotlib.pyplot as plt
        buf = BytesIO()
        fig.savefig(buf, format='png', bbox_inches='tight', dpi=300)
        buf.seek(0)
        img_base64 = base64.b64encode(buf.read()).decode('utf-8')
        buf.close()
        return img_base64

    def add_html(self, content: str):
        """Add HTML content to the output."""
        self.html_output += content + "\n"

    def add_figure(self, fig, title: str = "Chart"):
        """Add a matplotlib figure to HTML output."""
        import matplotlib.pyplot as plt
        img_base64 = self.fig_to_base64(fig)
        self.add_html(f'<div style="margin: 20px 0;"><h3>{title}</h3><img src="data:image/png;base64,{img_base64}" style="max-width: 100%; height: auto;"/></div>')
        plt.close(fig)
    
    def add_df(self, df: pd.DataFrame, title: str = "Data Table", max_rows: int = None, show_shape: bool = True):
        """Add a pandas DataFrame to HTML output with DataTables enhancement."""
        import uuid
        
        # Generate unique table ID
        table_id = f"table_{uuid.uuid4().hex[:8]}"
        
        # If max_rows is specified, truncate the dataframe
        if max_rows and len(df) > max_rows:
            display_df = df.head(max_rows)
            truncated_note = f"<p><em>Showing first {max_rows} of {len(df)} rows</em></p>"
        else:
            display_df = df
            truncated_note = ""
        
        # Shape information
        shape_info = f"<p><strong>Shape:</strong> {df.shape[0]} rows × {df.shape[1]} columns</p>" if show_shape else ""
        
        # Convert DataFrame to HTML with custom styling
        table_html = display_df.to_html(
            table_id=table_id,
            classes="display nowrap",
            escape=False,
            index=True,
            border=0
        )
        
        # Add DataTables functionality with enhanced styling
        enhanced_html = f"""
<div class="dataframe-container" style="margin: 20px 0;">
    <h3>{title}</h3>
    {shape_info}
    {truncated_note}
    {table_html}
</div>

<script>
$(document).ready(function() {{
    $('#{table_id}').DataTable({{
        "pageLength": 25,
        "lengthMenu": [[10, 25, 50, 100, -1], [10, 25, 50, 100, "All"]],
        "scrollX": true,
        "autoWidth": false,
        "columnDefs": [
            {{
                "targets": "_all",
                "className": "dt-head-center dt-body-left"
            }}
        ],
        "dom": 'Bfrtip',
        "buttons": [
            'copy', 'csv', 'excel', 'print'
        ],
        "order": [],
        "searching": true,
        "ordering": true,
        "info": true,
        "responsive": true
    }});
}});
</script>

<style>
.dataframe-container {{
    background: white;
    padding: 20px;
    margin: 20px 0;
}}

.dataframe-container table {{
    width: 100% !important;
    border-collapse: collapse;
}}

.dataframe-container th, .dataframe-container td {{
    padding: 8px 12px;
    text-align: left;
    border: 1px solid #ddd;
    font-size: 14px;
}}

.dataframe-container th {{
    background-color: #f8f9fa;
    font-weight: 600;
    position: sticky;
    top: 0;
}}

.dataframe-container tr:nth-child(even) {{
    background-color: #f8f9fa;
}}

.dataframe-container tr:hover {{
    background-color: #e3f2fd;
}}

/* DataTables specific styling */
.dataTables_wrapper {{
    margin-top: 10px;
}}

.dataTables_filter input {{
    border: 1px solid #ddd;
    border-radius: 4px;
    padding: 5px 10px;
    margin-left: 5px;
}}

.dataTables_length select {{
    border: 1px solid #ddd;
    border-radius: 4px;
    padding: 5px;
    margin: 0 5px;
}}

.dt-buttons {{
    margin-bottom: 10px;
}}

.dt-button {{
    background: #007bff !important;
    border: 1px solid #007bff !important;
    color: white !important;
    padding: 6px 12px !important;
    margin-right: 5px !important;
    border-radius: 4px !important;
    text-decoration: none !important;
}}

.dt-button:hover {{
    background: #0056b3 !important;
    border-color: #0056b3 !important;
}}
</style>
"""
        
        self.add_html(enhanced_html)
    
    def get_html(self) -> str:
        """Get the complete HTML output."""
        return self.html_output
    
    def start_html_document(self, title: str):
        """Initialize HTML document structure."""
        self.add_html(f"""
<!DOCTYPE html>
<html>
<head>
    <title>{title}</title>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    
    <!-- DataTables CSS -->
    <link rel="stylesheet" type="text/css" href="https://cdn.datatables.net/1.13.6/css/jquery.dataTables.min.css">
    <link rel="stylesheet" type="text/css" href="https://cdn.datatables.net/buttons/2.4.2/css/buttons.dataTables.min.css">
    <link rel="stylesheet" type="text/css" href="https://cdn.datatables.net/responsive/2.5.0/css/responsive.dataTables.min.css">
    
    <!-- jQuery and DataTables JavaScript -->
    <script src="https://code.jquery.com/jquery-3.7.0.min.js"></script>
    <script src="https://cdn.datatables.net/1.13.6/js/jquery.dataTables.min.js"></script>
    <script src="https://cdn.datatables.net/buttons/2.4.2/js/dataTables.buttons.min.js"></script>
    <script src="https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js"></script>
    <script src="https://cdnjs.cloudflare.com/ajax/libs/pdfmake/0.1.53/pdfmake.min.js"></script>
    <script src="https://cdnjs.cloudflare.com/ajax/libs/pdfmake/0.1.53/vfs_fonts.js"></script>
    <script src="https://cdn.datatables.net/buttons/2.4.2/js/buttons.html5.min.js"></script>
    <script src="https://cdn.datatables.net/buttons/2.4.2/js/buttons.print.min.js"></script>
    <script src="https://cdn.datatables.net/responsive/2.5.0/js/dataTables.responsive.min.js"></script>
    
    <style>
        body {{ 
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; 
            margin: 0; 
            padding: 20px; 
            line-height: 1.6;
            color: #333;
            background-color: #f8f9fa;
        }}
        .header {{ 
            color: #2c3e50; 
            border-bottom: 3px solid #3498db; 
            padding-bottom: 15px; 
            margin-bottom: 30px;
        }}
        .description {{
            background: #fff;
            padding: 15px;
            border-left: 4px solid #3498db;
            margin: 20px 0;
            border-radius: 0 8px 8px 0;
            box-shadow: 0 2px 4px rgba(0,0,0,0.1);
        }}
        .dataset-info {{ 
            background: #fff;
            border: 1px solid #e9ecef;
            border-radius: 8px;
            padding: 15px; 
            margin: 15px 0;
            box-shadow: 0 2px 4px rgba(0,0,0,0.1);
        }}
        .dataset-info h4 {{
            margin-top: 0;
            color: #495057;
        }}
        .content {{
            max-width: 1400px;
            margin: 0 auto;
            background: white;
            padding: 30px;
            border-radius: 12px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.1);
        }}
        .chart-container {{
            background: white;
            border-radius: 8px;
            padding: 20px;
            margin: 20px 0;
            box-shadow: 0 2px 8px rgba(0,0,0,0.1);
        }}
        pre {{
            background: #f8f9fa;
            padding: 15px;
            border-radius: 4px;
            overflow-x: auto;
            border: 1px solid #e9ecef;
        }}
        table {{
            border-collapse: collapse;
            width: 100%;
            margin: 20px 0;
        }}
        th, td {{
            border: 1px solid #ddd;
            padding: 12px;
            text-align: left;
        }}
        th {{
            background-color: #f8f9fa;
            font-weight: 600;
        }}
        tr:nth-child(even) {{
            background-color: #f8f9fa;
        }}
        h1, h2, h3 {{ color: #333; }}
        .chart-container {{ margin: 20px 0; }}
        img {{ max-width: 100%; height: auto; }}
        
        /* Global DataTables enhancements */
        .dataTables_wrapper {{
            font-family: inherit;
        }}
        
        .dataTables_info {{
            color: #6c757d;
            font-size: 14px;
        }}
        
        .dataTables_paginate {{
            margin-top: 15px;
        }}
        
        .paginate_button {{
            border-radius: 4px !important;
            margin: 0 2px !important;
        }}
    </style>
</head>
<body>
<div class="content">
        """)
    
    def finish_html_document(self):
        """Finalize HTML document structure."""
        import datetime
        current_time = datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        self.add_html(f"""

</div>
</body>
</html>
        """)


def load_dataset_from_file(file_path: str, format: str) -> pd.DataFrame:
    """Load a dataset from file based on format."""
    if format.lower() == 'csv':
        return pd.read_csv(file_path, low_memory=False)
    elif format.lower() == 'parquet':
        return pd.read_parquet(file_path)
    elif format.lower() == 'json':
        return pd.read_json(file_path)
    elif format.lower() == 'pickle':
        return pd.read_pickle(file_path)
    else:
        raise ValueError(f"Unsupported format: {format}")


def initialize_task_environment(task_data: Dict[str, Any], input_datasets_data: List[Dict[str, Any]]) -> Task:
    """Initialize the task environment with input datasets."""
    
    # Initialize input datasets
    input_datasets = []
    for dataset_data in input_datasets_data:
        input_datasets.append(InputDataset(
            id=dataset_data['id'],
            name=dataset_data['name'],
            description=dataset_data['description'],
            file_path=dataset_data['filePath'],
            format=dataset_data['format'],
            version=dataset_data['version'],
            alias=dataset_data['alias'],
            schema=dataset_data.get('schema'),
            metadata=dataset_data.get('metadata')
        ))

    # Create the task instance
    task = Task(
        task_id=task_data['id'],
        task_name=task_data['name'],
        input_datasets=input_datasets
    )

    original_print(f"VORTEX_STATUS:Task initialized with {len(input_datasets)} input datasets", flush=True)
    return task


def initialize_viz_environment(viz_data: dict, input_datasets_data: List[Dict[str, Any]] = None):
    """Initialize viz environment and return a Viz object."""
    viz_id = viz_data['id']
    
    # Initialize input datasets
    input_datasets = []
    if input_datasets_data:
        for dataset_data in input_datasets_data:
            input_datasets.append(InputDataset(
                id=dataset_data['id'],
                name=dataset_data['name'],
                description=dataset_data['description'],
                file_path=dataset_data['filePath'],
                format=dataset_data['format'],
                version=dataset_data['version'],
                alias=dataset_data.get('alias', dataset_data['name']),
                schema=dataset_data.get('schema'),
                metadata=dataset_data.get('metadata')
            ))
    
    viz = Viz(viz_id, input_datasets)
    
    original_print(f"VORTEX_STATUS:Visualization initialized with {len(input_datasets)} input datasets", flush=True)
    return viz


def output_task_result(task: Task, datasets_directory: str):
    """Process and output task results to the configured datasets directory."""
    original_print("VORTEX_STATUS:User script completed, processing outputs...", flush=True)
    
    # Process outputs
    outputs = task.get_outputs()
    if not outputs:
        raise ValueError("Task must call task.output() with at least one DataframeDataset or JSONDataset")
    
    original_print(f"VORTEX_STATUS:Processing {len(outputs)} output dataset(s)...", flush=True)
    
    # Generate timestamp for this task execution
    import time
    timestamp = int(time.time() * 1000)
    output_dir = Path(datasets_directory) / f"task_{task.id}_{timestamp}"
    output_dir.mkdir(parents=True, exist_ok=True)
    
    results = []
    
    for i, result_dataset in enumerate(outputs):
        # Validate that result is a DataframeDataset or JSONDataset instance
        if not isinstance(result_dataset, (DataframeDataset, JSONDataset)):
            raise ValueError(f"Task output {i+1} must be a DataframeDataset or JSONDataset instance, got {type(result_dataset)}")
        
        original_print(f"VORTEX_STATUS:Saving dataset {i+1}/{len(outputs)}: {result_dataset.name}...", flush=True)
        
        # Generate filename based on dataset name and index
        filename = f"{result_dataset.name}_task_{task.id}_{timestamp}"
        if len(outputs) > 1:
            filename += f"_output_{i+1}"
        
        output_path = output_dir / filename
        
        # Save the data
        actual_file_path = result_dataset.save_data(str(output_path))
        
        # Get file size
        file_size = os.path.getsize(actual_file_path)
        
        # Prepare result metadata for this dataset
        dataset_info = result_dataset.to_dict()
        dataset_result = {
            "name": result_dataset.name,
            "description": result_dataset.description,
            "tags": result_dataset.tags,
            "metadata": result_dataset.metadata,
            "schema": dataset_info.get("schema", dataset_info),  # Extract schema part or use full info for DataframeDataset
            "format": result_dataset.format,
            "filePath": actual_file_path,
            "fileSize": file_size,
            "outputIndex": i + 1
        }
        
        results.append(dataset_result)
    
    # Prepare the overall execution result
    execution_result = {
        "success": True,
        "outputCount": len(outputs),
        "outputs": results,
        "executionTime": None  # Will be calculated by the service
    }
    
    # For backward compatibility, if there's only one output, include its properties at the root level
    if len(outputs) == 1:
        execution_result.update({
            "name": results[0]["name"],
            "description": results[0]["description"],
            "tags": results[0]["tags"],
            "metadata": results[0]["metadata"],
            "schema": results[0]["schema"],
            "format": results[0]["format"],
            "filePath": results[0]["filePath"],
            "fileSize": results[0]["fileSize"]
        })
    
    original_print(f"VORTEX_STATUS:Dataset generation completed! Generated {len(outputs)} dataset(s)", flush=True)
    # Output the result as JSON for the parent process to parse
    original_print("VORTEX_RESULT_START", flush=True)
    original_print(json.dumps(execution_result), flush=True)
    original_print("VORTEX_RESULT_END", flush=True)


# Backward compatibility function - deprecated
def output_task_result_legacy(task: Task, working_directory: str):
    """
    DEPRECATED: Use output_task_result with datasets_directory parameter instead.
    This function maintains backward compatibility by constructing the datasets path.
    """
    datasets_directory = os.path.join(working_directory, "datasets")
    return output_task_result(task, datasets_directory)


def output_viz_result(viz: Viz, output_directory: str = None):
    """
    DEPRECATED: Use output_viz_result_to_file instead.
    This function now requires an output_directory parameter.
    """
    if output_directory is None:
        raise ValueError("output_viz_result now requires output_directory parameter. Use output_viz_result_to_file(viz, output_directory)")
    return output_viz_result_to_file(viz, output_directory)


def output_viz_result_to_file(viz: Viz, output_directory: str):
    """Output viz results from a Viz object to a file."""
    original_print("VORTEX_STATUS:Visualization completed!", flush=True)
    
    html_content = viz.get_html()
    
    # Generate filename with timestamp
    import time
    timestamp = int(time.time() * 1000)
    filename = f"viz_{viz.id}_{timestamp}.html"
    
    # Ensure output directory exists
    import os
    os.makedirs(output_directory, exist_ok=True)
    
    # Write HTML to file
    file_path = os.path.join(output_directory, filename)
    with open(file_path, 'w', encoding='utf-8') as f:
        f.write(html_content)
    
    original_print(f"VORTEX_STATUS:HTML saved to {file_path}", flush=True)
    
    result = {
        "success": True,
        "htmlFilePath": file_path
    }
    
    # Output the result as JSON for the parent process to parse
    original_print("VORTEX_RESULT_START", flush=True)
    original_print(json.dumps(result), flush=True)
    original_print("VORTEX_RESULT_END", flush=True)


def handle_script_error(e):
    """Handle and output script errors."""
    import traceback
    original_print(f"VORTEX_STATUS:Error occurred: {str(e)}", flush=True)
    original_print(f"VORTEX_STATUS:TRACEBACK:\n{traceback.format_exc()}", flush=True)
    error_result = {
        "success": False,
        "error": str(e),
        "traceback": traceback.format_exc()
    }
    original_print("VORTEX_RESULT_START", flush=True)
    original_print(json.dumps(error_result), flush=True)
    original_print("VORTEX_RESULT_END", flush=True)
    sys.exit(1)


# Backward compatibility alias
RawDataset = DataframeDataset
