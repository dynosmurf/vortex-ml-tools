import { BrowserRouter as Router, Routes, Route, Link, useLocation } from 'react-router-dom';
import { PythonCodeEditor } from './components/PythonCodeEditor';
import { DatasetManager } from './components/DatasetManager';

function NavigationBar() {
  const location = useLocation();
  
  const isActive = (path: string) => location.pathname === path;
  
  return (
    <header className="bg-white shadow-sm border-b border-gray-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center py-4">
          <div className="flex items-center space-x-8">
            <h1 className="text-2xl font-bold text-gray-900">
              Vortex ML Platform
            </h1>
            <nav className="flex space-x-4">
              <Link
                to="/"
                className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                  isActive('/') 
                    ? 'bg-blue-100 text-blue-700' 
                    : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                }`}
              >
                Python Scripts
              </Link>
              <Link
                to="/datasets"
                className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                  isActive('/datasets') 
                    ? 'bg-blue-100 text-blue-700' 
                    : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                }`}
              >
                Datasets
              </Link>
            </nav>
          </div>
          <p className="text-sm text-gray-500">
            MLOps & Development Platform
          </p>
        </div>
      </div>
    </header>
  );
}

function AppContent() {
  return (
    <div className="min-h-screen bg-gray-50">
      <NavigationBar />
      <main className="h-[calc(100vh-80px)]">
        <Routes>
          <Route path="/" element={<PythonCodeEditor />} />
          <Route path="/datasets" element={<DatasetManager />} />
        </Routes>
      </main>
    </div>
  );
}

function App() {
  return (
    <Router>
      <AppContent />
    </Router>
  );
}

export default App;
