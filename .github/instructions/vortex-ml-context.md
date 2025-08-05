# Vortex ML - Technical Context & Solutions

## Project Overview
Vortex ML is a React-based ML workflow visualization platform with:
- **Frontend**: React + TypeScript + Vite (apps/vortex-client)
- **Backend**: Node.js + TypeScript + tRPC (apps/vortex-server)
- **Python Integration**: ML script execution with HTML visualization output
- **Database**: SQLite with TypeORM entities

## Architecture Key Points

### Frontend Structure
- Uses **React Router** for URL routing with Navigation component
- **React Flow** for workflow graph visualization with enhanced zoom controls
- **tRPC** for type-safe API communication
- No default exports for React components (per coding guidelines)
- Full imports instead of index.ts files for frontend features

### Backend Structure
- **tRPC procedures** in `apps/vortex-server/src/services/`
- **TypeORM entities** in `apps/vortex-server/src/entities/`
- **Python utilities** in `apps/vortex-server/python/vortex_utils.py`
- **File-based HTML storage** for visualization outputs

## Key File Locations

### Frontend (apps/vortex-client/src/)
- `App.tsx` - Main router with navigation
- `pages/FlowGraphPage.tsx` - Workflow visualization with React Flow
- `pages/DashboardPage.tsx` - Landing page with section cards
- `components/Navigation.tsx` - Route navigation component

### Backend (apps/vortex-server/src/)
- `services/visualization.service.ts` - Main visualization API logic
- `entities/visualization.entity.ts` - Database entity definitions
- `python/vortex_utils.py` - Python visualization utilities

## Recent Updates

### Tab-based URL Routing (IMPLEMENTED)
**Enhanced URL routing system that includes tab navigation**:

**Task Management**: 
- Route pattern: `/tasks/:taskId/:tab`
- Supported tabs: `details`, `inputs`, `script`
- Example: `/tasks/123/script` opens task 123 with script tab active

**Visualization Management**:
- Route pattern: `/visualizations/:visualizationId/:tab` 
- Supported tabs: `details`, `inputs`, `script`, `view`
- Example: `/visualizations/456/view` opens visualization 456 with view tab active

**Implementation Details**:
- URL parameters control active tab state
- Tab changes update the URL for shareable links
- Navigation maintains current tab when switching items
- Proper fallback to default tab (details) when invalid tab specified

### DataFrame Rendering with DataTables (IMPLEMENTED)
**Enhanced visualization utilities with interactive DataFrame display**:

**New Helper Function**:
```python
# In visualization scripts
add_df(dataframe, title="Data Table", max_rows=None, show_shape=True)

# Or using the visualization helper directly
visualization_helper.add_df(df, title="My Data", max_rows=100, show_shape=True)
```

**Features**:
- Interactive DataTables with search, sort, pagination
- Export functionality (CSV, Excel, Copy, Print)
- Responsive design with horizontal scrolling
- Configurable row limits and shape display
- Professional styling with hover effects
- Automatic table ID generation for multiple tables

**Implementation Details**:
- Uses DataTables jQuery plugin with CDN dependencies
- Enhanced HTML document template includes required CSS/JS
- Backward compatible with existing visualization helper functions
- Seamless integration with existing `add_html()` and `add_figure()` functions
