import React from 'react';

interface DatasetPreviewTabProps {
  data?: Array<Record<string, unknown>>;
}

export const DatasetPreviewTab: React.FC<DatasetPreviewTabProps> = ({
  data,
}) => {
  if (!data || !Array.isArray(data) || data.length === 0) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="text-center">
          <div className="text-gray-400 text-4xl mb-4">📊</div>
          <h3 className="text-lg font-medium text-gray-400 mb-2">No data available</h3>
          <p className="text-gray-500">
            This dataset appears to be empty or could not be loaded.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full">
      <h4 className="text-sm font-medium text-gray-700 mb-3">
        Data Preview (first 20 rows)
      </h4>
      <div className="border border-gray-200 rounded-lg max-h-96 w-full overflow-hidden">
        <div className="overflow-auto">
          <table className="w-full divide-y divide-gray-200" data-testid="dataset-table">
            <thead className="bg-gray-50 sticky top-0">
              <tr>
                {Object.keys(data[0]).map((column) => (
                  <th
                    key={column}
                    className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider min-w-32 whitespace-nowrap"
                  >
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {data.map((row: Record<string, unknown>, index: number) => (
                <tr 
                  key={index} 
                  className={`${index % 2 === 0 ? 'bg-white' : 'bg-gray-50'} hover:bg-blue-50`}
                >
                  {Object.values(row).map((value, cellIndex) => (
                    <td 
                      key={cellIndex} 
                      className="px-3 py-2 text-xs text-gray-900 min-w-32 max-w-xs whitespace-nowrap"
                      title={value !== null && value !== undefined ? String(value) : ''}
                    >
                      <div className="truncate">
                        {value !== null && value !== undefined ? String(value) : (
                          <span className="text-gray-400 italic">null</span>
                        )}
                      </div>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div className="mt-2 text-xs text-gray-500">
        Showing {data.length} rows with {Object.keys(data[0]).length} columns. Scroll horizontally to see all columns. Hover over cells to see full values.
      </div>
    </div>
  );
};
