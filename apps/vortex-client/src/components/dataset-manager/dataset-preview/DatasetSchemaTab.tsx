import React from 'react';

interface DatasetSchemaTabProps {
  data?: Array<Record<string, unknown>>;
  summary?: {
    total_rows?: number;
    columns?: number;
  };
  schema?: Record<string, unknown>; // Direct schema prop for cases where we don't have data
}

export const DatasetSchemaTab: React.FC<DatasetSchemaTabProps> = ({
  data,
  summary,
  schema,
}) => {
  return (
    <div className="space-y-4">
      {/* Dataset Summary */}
      {summary && (
        <div className="bg-gray-50 rounded-lg p-4">
          <h4 className="text-sm font-medium text-gray-700 mb-3">Dataset Summary</h4>
          <div className="grid grid-cols-2 gap-4 text-sm">
            {summary.total_rows && (
              <div>
                <span className="text-gray-500">Total rows:</span>
                <span className="ml-2 font-medium">{summary.total_rows.toLocaleString()}</span>
              </div>
            )}
            {summary.columns && (
              <div>
                <span className="text-gray-500">Columns:</span>
                <span className="ml-2 font-medium">{summary.columns}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Column Schema */}
      {data && Array.isArray(data) && data.length > 0 && (
        <div>
          <h4 className="text-sm font-medium text-gray-700 mb-3">Column Schema</h4>
          <div className="overflow-x-auto border border-gray-200 rounded-lg">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Column Name
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Data Type
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Sample Values
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Null Count
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {Object.keys(data[0]).map((column) => {
                  // Analyze column data
                  const columnValues = data.map(row => row[column]).filter(val => val !== null && val !== undefined);
                  const nullCount = data.length - columnValues.length;
                  const sampleValues = columnValues.slice(0, 3).map(val => String(val));
                  
                  // Determine data type
                  let dataType = 'unknown';
                  if (columnValues.length > 0) {
                    const firstValue = columnValues[0];
                    if (typeof firstValue === 'number') {
                      dataType = Number.isInteger(firstValue) ? 'integer' : 'float';
                    } else if (typeof firstValue === 'boolean') {
                      dataType = 'boolean';
                    } else if (typeof firstValue === 'string') {
                      // Check if it looks like a date
                      if (!isNaN(Date.parse(firstValue))) {
                        dataType = 'date/string';
                      } else {
                        dataType = 'string';
                      }
                    } else {
                      dataType = typeof firstValue;
                    }
                  }

                  return (
                    <tr key={column} className="hover:bg-gray-50">
                      <td className="px-4 py-3 text-sm font-medium text-gray-900">
                        {column}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-700">
                        <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${
                          dataType === 'string' ? 'bg-blue-100 text-blue-800' :
                          dataType === 'integer' || dataType === 'float' ? 'bg-green-100 text-green-800' :
                          dataType === 'boolean' ? 'bg-purple-100 text-purple-800' :
                          dataType === 'date/string' ? 'bg-yellow-100 text-yellow-800' :
                          'bg-gray-100 text-gray-800'
                        }`}>
                          {dataType}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-700">
                        {sampleValues.length > 0 ? (
                          <div className="max-w-xs">
                            {sampleValues.map((value, idx) => (
                              <div key={idx} className="truncate text-xs bg-gray-100 px-2 py-1 rounded mb-1">
                                {value}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <span className="text-gray-400">No data</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-700">
                        {nullCount > 0 ? (
                          <span className="text-red-600">{nullCount}</span>
                        ) : (
                          <span className="text-green-600">0</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Direct Schema Display (when no data is available) */}
      {schema && !data && (
        <div>
          <h4 className="text-sm font-medium text-gray-700 mb-3">Schema Information</h4>
          <div className="bg-gray-50 border border-gray-200 rounded-lg overflow-hidden">
            <pre className="text-sm text-gray-700 whitespace-pre-wrap overflow-auto max-h-96 p-4">
              {JSON.stringify(schema, null, 2)}
            </pre>
          </div>
        </div>
      )}

      {/* No data message */}
      {!data && !schema && (
        <div className="text-center py-8">
          <div className="text-gray-400 mb-2">
            <svg className="mx-auto h-12 w-12" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          </div>
          <p className="text-gray-500">No schema information available</p>
        </div>
      )}
    </div>
  );
};
