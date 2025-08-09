import {
  BrowserRouter as Router,
  Routes,
  Route,
  Link,
  useLocation,
} from 'react-router-dom';
import { DashboardPage } from './pages/DashboardPage';
import { TaskPage } from './components/task-management/TaskPage';
import { DatasetPage } from './components/dataset-manager/DatasetPage';
import { VisualizationPage } from './components/visualization-management/VisualizationPage';
import { FlowGraphPage } from './components/flow-graph/FlowGraphPage';

function HeaderBar() {
  const location = useLocation();
  const showNavigation = true;

  const navItems = [
    { path: '/tasks', label: 'Tasks' },
    { path: '/datasets', label: 'Datasets' },
    { path: '/visualizations', label: 'Visualizations' },
    { path: '/flow-graph', label: 'Flow Graph' },
  ];

  return (
    <header className="bg-white shadow-sm border-b border-gray-200" data-testid="app-header">
      <div className="mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center">
          {/* Logo */}
          <div className="flex items-center space-x-3">
            <Link to="/" className="flex items-center space-x-3 hover:opacity-80 transition-opacity">
              <span className="text-3xl">🌪️</span>
              <h1 className="text-2xl font-bold text-gray-900">Vortex ML</h1>
            </Link>
          </div>
          
          {/* Centered Navigation */}
          {showNavigation && (
            <nav className="flex space-x-1">
              {navItems.map((item) => (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`py-4 px-4 border-b-2 font-medium text-sm ${
                    location.pathname.startsWith(item.path)
                      ? 'border-blue-500 text-blue-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          )}
          
          {/* Tagline */}
          <div className="flex items-center">
            <p className="text-sm text-gray-500">MLOps & Development Platform</p>
          </div>
        </div>
      </div>
    </header>
  );
}

function AppContent() {
  return (
    <div className="h-screen bg-gray-50 flex flex-col">
      <HeaderBar />
      <main className="flex-1 overflow-hidden">
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/tasks" element={<TaskPage />} />
          <Route path="/tasks/:taskName/:taskVersion/:tab" element={<TaskPage />} />
          <Route path="/datasets" element={<DatasetPage />} />
          <Route path="/visualizations" element={<VisualizationPage />} />
          <Route path="/visualizations/:visualizationId/:tab" element={<VisualizationPage />} />
          <Route path="/flow-graph" element={<FlowGraphPage />} />
        </Routes>
      </main>
    </div>
  );
}

export function App() {
  return (
    <Router>
      <AppContent />
    </Router>
  );
}