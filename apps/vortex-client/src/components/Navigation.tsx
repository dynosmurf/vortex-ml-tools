import { Link, useLocation } from 'react-router-dom';

export function Navigation() {
  const location = useLocation();

  const navItems = [
    { path: '/tasks', label: 'Tasks' },
    { path: '/datasets', label: 'Datasets' },
    { path: '/visualizations', label: 'Visualizations' },
    { path: '/flow-graph', label: 'Flow Graph' },
  ];

  return (
    <div className="bg-white border-b border-gray-200 flex-shrink-0">
      <div className="flex space-x-8 px-6">
        {navItems.map((item) => (
          <Link
            key={item.path}
            to={item.path}
            className={`py-4 px-1 border-b-2 font-medium text-sm ${
              location.pathname === item.path
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            {item.label}
          </Link>
        ))}
      </div>
    </div>
  );
}
