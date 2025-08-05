import { Link } from 'react-router-dom';

export function DashboardPage() {
  const sections = [
    {
      title: 'Tasks',
      description: 'Create and manage dataset generation tasks with Python scripts',
      path: '/tasks',
      icon: '⚙️',
      color: 'bg-blue-50 border-blue-200 hover:bg-blue-100',
    },
    {
      title: 'Datasets',
      description: 'Browse and manage your generated datasets',
      path: '/datasets',
      icon: '📊',
      color: 'bg-purple-50 border-purple-200 hover:bg-purple-100',
    },
    {
      title: 'Visualizations',
      description: 'Create and view data visualizations and analysis',
      path: '/visualizations',
      icon: '📈',
      color: 'bg-emerald-50 border-emerald-200 hover:bg-emerald-100',
    },
    {
      title: 'Flow Graph',
      description: 'Visualize the relationships between tasks, datasets, and visualizations',
      path: '/flow-graph',
      icon: '🌊',
      color: 'bg-indigo-50 border-indigo-200 hover:bg-indigo-100',
    },
  ];

  return (
    <div className="h-full bg-gray-50 p-8">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold text-gray-900 mb-4">
            Welcome to Vortex ML
          </h1>
          <p className="text-xl text-gray-600 max-w-3xl mx-auto">
            Your MLOps development platform for managing data workflows, 
            creating visualizations, and tracking the relationships between your ML components.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {sections.map((section) => (
            <Link
              key={section.path}
              to={section.path}
              className={`block p-6 rounded-lg border-2 transition-colors ${section.color}`}
            >
              <div className="flex items-center mb-4">
                <span className="text-3xl mr-4">{section.icon}</span>
                <h2 className="text-xl font-semibold text-gray-900">
                  {section.title}
                </h2>
              </div>
              <p className="text-gray-600">{section.description}</p>
            </Link>
          ))}
        </div>

        <div className="mt-12 text-center">
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 inline-block">
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              Quick Start
            </h3>
            <p className="text-gray-600 mb-4">
              New to Vortex ML? Start by creating your first task or explore the flow graph to understand your data relationships.
            </p>
            <div className="flex gap-4 justify-center">
              <Link
                to="/tasks"
                className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 transition-colors"
              >
                Create First Task
              </Link>
              <Link
                to="/flow-graph"
                className="bg-gray-600 text-white px-4 py-2 rounded-md hover:bg-gray-700 transition-colors"
              >
                View Flow Graph
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
