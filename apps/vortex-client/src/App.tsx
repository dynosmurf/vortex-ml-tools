import { PythonCodeEditor } from './components/PythonCodeEditor';

function App() {
  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <h1 className="text-2xl font-bold text-gray-900">
              Vortex ML Platform
            </h1>
            <p className="text-sm text-gray-500">
              MLOps & Development Platform
            </p>
          </div>
        </div>
      </header>
      <main className="h-[calc(100vh-80px)]">
        <PythonCodeEditor />
      </main>
    </div>
  );
}

export default App;
