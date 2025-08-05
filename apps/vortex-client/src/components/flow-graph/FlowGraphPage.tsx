import React, { useCallback, useEffect, useState } from 'react';
import {
  ReactFlow,
  Node,
  Edge,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  NodeTypes,
  addEdge,
  Connection,
  Panel,
  Handle,
  Position,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import dagre from 'dagre';
import { trpc } from '../../api';

// Types
interface NodeData {
  label: string;
  description?: string;
  status?: string;
  createdAt?: string;
  originalData?: ApiTask | ApiDataset | ApiVisualization;
}

interface ApiTask {
  id: number;
  name: string;
  description: string;
  status: 'error' | 'completed' | 'draft' | 'executing' | 'frozen';
  createdAt: Date;
  updatedAt: Date;
  tags: string[];
  generatedDatasets: { id: number }[];
  inputDatasets?: { datasetId: number; datasetName?: string }[] | null;
  version?: number;
  frozenFromTaskId?: number | null;
}

interface ApiDataset {
  id: number;
  name: string;
  description: string;
  status: 'error' | 'completed';
  createdAt: Date;
  updatedAt: Date;
  sourceTaskId?: number;
  version?: number;
  previousDatasetId?: number | null;
}

interface ApiVisualization {
  id: number;
  name: string;
  description: string;
  status: 'draft' | 'executing' | 'completed' | 'error';
  createdAt: Date;
  updatedAt: Date;
  inputDatasets?: { datasetId: number; datasetName?: string; version?: number }[] | null;
  tags: string[] | null;
  script: string;
  renderedHtml?: string | null;
  executionOutput?: string | null;
  errorMessage?: string | null;
  lastExecutionStartedAt?: Date | null;
  version?: number;
  frozenFromVisualizationId?: number | null;
}

// Custom Node Components
const TaskNode = ({ data }: { data: NodeData }) => {
  const getStatusColor = (status?: string) => {
    switch (status) {
      case 'completed': return 'bg-green-100 border-green-500 text-green-800';
      case 'running': return 'bg-blue-100 border-blue-500 text-blue-800';
      case 'failed': return 'bg-red-100 border-red-500 text-red-800';
      default: return 'bg-gray-100 border-gray-500 text-gray-800';
    }
  };

  // Extract version from originalData
  const version = (data.originalData as ApiTask | ApiDataset)?.version;
  const displayLabel = version ? `${data.label}.v${version}` : data.label;

  return (
    <div 
      className={`px-4 py-3 shadow-md rounded-lg border-2 w-[300px] h-[130px] ${getStatusColor(data.status)}`}
      title={`${data.label}\n${data.description || 'No description'}\nCreated: ${data.createdAt ? new Date(data.createdAt).toLocaleString() : 'No date'}\nStatus: ${data.status || 'unknown'}${version ? `\nVersion: ${version}` : ''}`}
    >
      {/* Input handle (top) - for receiving data from datasets */}
      <Handle
        type="target"
        position={Position.Top}
        style={{ background: '#555' }}
      />
      
      {/* Version handle (left) - for version connections */}
      <Handle
        id="left"
        type="target"
        position={Position.Left}
        style={{ background: '#555' }}
      />
      
      <div className="flex items-center justify-between mb-1">
        <div className="flex items-center">
          <div className="w-2 h-2 rounded-full bg-current mr-2"></div>
          <span className="text-xs font-medium">Task</span>
        </div>
        <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(data.status)}`}>
          {data.status || 'unknown'}
        </span>
      </div>
      <div className="font-medium text-sm truncate">{displayLabel}</div>
      
      {/* Output handle (bottom) - for generating datasets */}
      <Handle
        type="source"
        position={Position.Bottom}
        style={{ background: '#555' }}
      />
      
      {/* Version handle (right) - for version connections */}
      <Handle
        id="right"
        type="source"
        position={Position.Right}
        style={{ background: '#555' }}
      />
    </div>
  );
};

const DatasetNode = ({ data }: { data: NodeData }) => {
  const getStatusColor = (status?: string) => {
    switch (status) {
      case 'completed': return 'bg-purple-100 border-purple-500 text-purple-800';
      case 'processing': return 'bg-yellow-100 border-yellow-500 text-yellow-800';
      case 'error': return 'bg-red-100 border-red-500 text-red-800';
      default: return 'bg-gray-100 border-gray-500 text-gray-800';
    }
  };

  // Extract version from originalData
  const version = (data.originalData as ApiTask | ApiDataset)?.version;
  const displayLabel = version ? `${data.label}.v${version}` : data.label;

  return (
    <div 
      className={`px-4 py-3 shadow-md rounded-lg border-2 w-[300px] h-[130px] ${getStatusColor(data.status)}`}
      title={`${data.label}\n${data.description || 'No description'}\nCreated: ${data.createdAt ? new Date(data.createdAt).toLocaleString() : 'No date'}\nStatus: ${data.status || 'unknown'}${version ? `\nVersion: ${version}` : ''}`}
    >
      {/* Input handle (top) - for receiving data from tasks */}
      <Handle
        type="target"
        position={Position.Top}
        style={{ background: '#555' }}
      />
      
      {/* Version handle (left) - for version connections */}
      <Handle
        id="left"
        type="target"
        position={Position.Left}
        style={{ background: '#555' }}
      />
      
      <div className="flex items-center justify-between mb-1">
        <div className="flex items-center">
          <div className="w-2 h-2 rounded-sm bg-current mr-2"></div>
          <span className="text-xs font-medium">Dataset</span>
        </div>
        <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(data.status)}`}>
          {data.status || 'unknown'}
        </span>
      </div>
      <div className="font-medium text-sm truncate">{displayLabel}</div>
      
      {/* Output handle (bottom) - for feeding into tasks */}
      <Handle
        type="source"
        position={Position.Bottom}
        style={{ background: '#555' }}
      />
      
      {/* Version handle (right) - for version connections */}
      <Handle
        id="right"
        type="source"
        position={Position.Right}
        style={{ background: '#555' }}
      />
    </div>
  );
};

const VisualizationNode = ({ data }: { data: NodeData }) => {
  const getStatusColor = (status?: string) => {
    switch (status) {
      case 'completed': return 'bg-emerald-100 border-emerald-500 text-emerald-800';
      case 'executing': return 'bg-amber-100 border-amber-500 text-amber-800';
      case 'error': return 'bg-red-100 border-red-500 text-red-800';
      case 'draft': return 'bg-slate-100 border-slate-500 text-slate-800';
      default: return 'bg-gray-100 border-gray-500 text-gray-800';
    }
  };

  return (
    <div 
      className={`px-4 py-3 shadow-md rounded-lg border-2 w-[300px] h-[130px] ${getStatusColor(data.status)}`}
      title={`${data.label}\n${data.description || 'No description'}\nCreated: ${data.createdAt ? new Date(data.createdAt).toLocaleString() : 'No date'}\nStatus: ${data.status || 'unknown'}`}
    >
      {/* Input handle (top) - for receiving data from datasets */}
      <Handle
        type="target"
        position={Position.Top}
        style={{ background: '#555' }}
      />
      
      <div className="flex items-center justify-between mb-1">
        <div className="flex items-center">
          <div className="w-2 h-2 rounded-full bg-current mr-2" style={{ clipPath: 'polygon(50% 0%, 0% 100%, 100% 100%)' }}></div>
          <span className="text-xs font-medium">Visualization</span>
        </div>
        <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(data.status)}`}>
          {data.status || 'unknown'}
        </span>
      </div>
      <div className="font-medium text-sm truncate">{data.label}</div>
    </div>
  );
};

const nodeTypes: NodeTypes = {
  task: TaskNode,
  dataset: DatasetNode,
  visualization: VisualizationNode,
};

export const FlowGraphPage: React.FC = () => {
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Auto layout function using Dagre
  const applyAutoLayout = useCallback((nodes: Node[], edges: Edge[]) => {
    const dagreGraph = new dagre.graphlib.Graph();
    dagreGraph.setDefaultEdgeLabel(() => ({}));
    
    // Configure the layout for top-down hierarchical flow
    dagreGraph.setGraph({ 
      rankdir: 'TB', // Top to Bottom layout
      nodesep: 80,   // Horizontal space between nodes in the same rank (increased for larger nodes)
      ranksep: 140,  // Space between ranks (levels) (increased for larger nodes)
      marginx: 60,
      marginy: 60,
      ranker: 'network-simplex', // Use network-simplex for better clustering
      acyclicer: 'greedy', // Handle cycles with greedy approach
    });

    // Add nodes to dagre graph
    nodes.forEach((node) => {
      // Standardized node dimensions for all node types (increased by ~36%)
      const nodeWidth = 300;
      const nodeHeight = 130;
      
      dagreGraph.setNode(node.id, { 
        width: nodeWidth, 
        height: nodeHeight 
      });
    });

    // Add all edges to dagre layout calculation
    // Include version edges to help with proper clustering
    edges.forEach((edge) => {
      dagreGraph.setEdge(edge.source, edge.target);
    });

    // Apply layout
    dagre.layout(dagreGraph);
    console.log('Applying auto layout with Dagre (including version edges):', { 
      dagreGraph, 
      totalEdges: edges.length
    });

    // Update node positions based on dagre layout
    const layoutedNodes = nodes.map((node) => {
      const nodeWithPosition = dagreGraph.node(node.id);
      return {
        ...node,
        position: {
          x: nodeWithPosition.x - nodeWithPosition.width / 2,
          y: nodeWithPosition.y - nodeWithPosition.height / 2,
        },
      };
    });

    // Return all nodes and all edges
    return { nodes: layoutedNodes, edges };
  }, []);

  const calculateLayout = useCallback((tasks: ApiTask[], datasets: ApiDataset[], visualizations: ApiVisualization[]) => {
    const nodes: Node[] = [];

    // Add task nodes
    tasks.forEach((task) => {
      const nodeId = `task-${task.id}`;
      console.log(`Creating task node: ${nodeId} (${task.name})`);
      
      nodes.push({
        id: nodeId,
        type: 'task',
        position: { x: 0, y: 0 }, // Position will be set by auto layout
        data: {
          label: task.name,
          description: task.description,
          status: task.status,
          createdAt: task.createdAt.toString(),
          originalData: task,
        },
      });
    });

    // Add dataset nodes
    datasets.forEach((dataset) => {
      const nodeId = `dataset-${dataset.id}`;
      console.log(`Creating dataset node: ${nodeId} (${dataset.name})`);
      
      nodes.push({
        id: nodeId,
        type: 'dataset',
        position: { x: 0, y: 0 }, // Position will be set by auto layout
        data: {
          label: dataset.name,
          description: dataset.description,
          status: dataset.status,
          createdAt: dataset.createdAt.toString(),
          originalData: dataset,
        },
      });
    });

    // Add visualization nodes
    visualizations.forEach((visualization) => {
      const nodeId = `visualization-${visualization.id}`;
      console.log(`Creating visualization node: ${nodeId} (${visualization.name})`);
      
      nodes.push({
        id: nodeId,
        type: 'visualization',
        position: { x: 0, y: 0 }, // Position will be set by auto layout
        data: {
          label: visualization.name,
          description: visualization.description,
          status: visualization.status,
          createdAt: visualization.createdAt.toString(),
          originalData: visualization,
        },
      });
    });

    return { nodes };
  }, []);

  const loadGraphData = useCallback(async () => {
    try {
      setIsLoading(true);
      
      // Fetch data from API
      const [tasksResult, datasetsResult, visualizationsResult] = await Promise.all([
        trpc.datasetTaskService.list.query(),
        trpc.rawDatasetService.list.query(),
        trpc.visualizationService.list.query()
      ]);

      const tasks = tasksResult || [];
      const datasets = datasetsResult || [];
      const visualizations = visualizationsResult || [];

      console.log('Tasks:', tasks);
      console.log('Datasets:', datasets);
      console.log('Visualizations:', visualizations);

      // Calculate layout
      const { nodes: layoutNodes } = calculateLayout(tasks, datasets, visualizations);

      console.log('All created nodes:', layoutNodes.map(n => ({ id: n.id, type: n.type, label: n.data?.label })));

      // Create edges based on relationships
      const relationshipEdges: Edge[] = [];

      // Task to dataset relationships (using generatedDatasets)
      tasks.forEach((task: ApiTask) => {
        console.log(`Checking task ${task.id} (${task.name}):`, {
          generatedDatasets: task.generatedDatasets,
          hasGeneratedDatasets: task.generatedDatasets && task.generatedDatasets.length > 0
        });
        
        if (task.generatedDatasets && task.generatedDatasets.length > 0) {
          task.generatedDatasets.forEach((dataset: { id: number }) => {
            const sourceNodeId = `task-${task.id}`;
            const targetNodeId = `dataset-${dataset.id}`;
            
            console.log(`Attempting to create edge: ${sourceNodeId} -> ${targetNodeId}`);
            
            // Check if both nodes exist
            const sourceExists = layoutNodes.some(n => n.id === sourceNodeId);
            const targetExists = layoutNodes.some(n => n.id === targetNodeId);
            
            console.log(`Node existence check: source (${sourceNodeId}): ${sourceExists}, target (${targetNodeId}): ${targetExists}`);
            
            if (sourceExists && targetExists) {
              console.log(`✓ Creating edge: ${sourceNodeId} -> ${targetNodeId}`);
              relationshipEdges.push({
                id: `task-${task.id}-generates-${dataset.id}`,
                source: sourceNodeId,
                target: targetNodeId,
                type: 'default',
                style: { 
                  stroke: '#3b82f6', 
                  strokeWidth: 4, 
                  strokeDasharray: '8,4' 
                },
                animated: true,
              });
            } else {
              console.log(`✗ Skipping edge due to missing nodes: ${sourceNodeId} -> ${targetNodeId}`);
            }
          });
        }
      });


      // Dataset to task relationships (datasets used as input by tasks)
      tasks.forEach((task: ApiTask) => {
        console.log(`Checking task ${task.id} (${task.name}) for input datasets:`, {
          inputDatasets: task.inputDatasets,
          hasInputDatasets: task.inputDatasets && task.inputDatasets.length > 0
        });
        
        if (task.inputDatasets && task.inputDatasets.length > 0) {
          task.inputDatasets.forEach((inputDep) => {
            const sourceNodeId = `dataset-${inputDep.datasetId}`;
            const targetNodeId = `task-${task.id}`;
            
            console.log(`Attempting to create input edge: ${sourceNodeId} -> ${targetNodeId}`);
            
            // Check if both nodes exist
            const sourceExists = layoutNodes.some(n => n.id === sourceNodeId);
            const targetExists = layoutNodes.some(n => n.id === targetNodeId);
            
            console.log(`Input edge node existence check: source (${sourceNodeId}): ${sourceExists}, target (${targetNodeId}): ${targetExists}`);
            
            if (sourceExists && targetExists) {
              console.log(`✓ Creating input edge: ${sourceNodeId} -> ${targetNodeId}`);
              relationshipEdges.push({
                id: `dataset-${inputDep.datasetId}-feeds-${task.id}`,
                source: sourceNodeId,
                target: targetNodeId,
                type: 'default',
                style: { 
                  stroke: '#f59e0b', 
                  strokeWidth: 4,
                  strokeDasharray: '12,6'
                },
                animated: true,
              });
            } else {
              console.log(`✗ Skipping input edge due to missing nodes: ${sourceNodeId} -> ${targetNodeId}`);
            }
          });
        }
      });

      // Dataset to visualization relationships (datasets used as input by visualizations)
      visualizations.forEach((visualization: ApiVisualization) => {
        console.log(`Checking visualization ${visualization.id} (${visualization.name}) for input datasets:`, {
          inputDatasets: visualization.inputDatasets,
          hasInputDatasets: visualization.inputDatasets && visualization.inputDatasets.length > 0
        });
        
        if (visualization.inputDatasets && visualization.inputDatasets.length > 0) {
          visualization.inputDatasets.forEach((inputDep) => {
            const sourceNodeId = `dataset-${inputDep.datasetId}`;
            const targetNodeId = `visualization-${visualization.id}`;
            
            console.log(`Attempting to create visualization input edge: ${sourceNodeId} -> ${targetNodeId}`);
            
            // Check if both nodes exist
            const sourceExists = layoutNodes.some(n => n.id === sourceNodeId);
            const targetExists = layoutNodes.some(n => n.id === targetNodeId);
            
            console.log(`Visualization edge node existence check: source (${sourceNodeId}): ${sourceExists}, target (${targetNodeId}): ${targetExists}`);
            
            if (sourceExists && targetExists) {
              console.log(`✓ Creating visualization input edge: ${sourceNodeId} -> ${targetNodeId}`);
              relationshipEdges.push({
                id: `dataset-${inputDep.datasetId}-feeds-viz-${visualization.id}`,
                source: sourceNodeId,
                target: targetNodeId,
                type: 'default',
                style: { 
                  stroke: '#10b981', 
                  strokeWidth: 4,
                  strokeDasharray: '10,5'
                },
                animated: true,
              });
            } else {
              console.log(`✗ Skipping visualization input edge due to missing nodes: ${sourceNodeId} -> ${targetNodeId}`);
            }
          });
        }
      });


      // Version connections for tasks (connect adjacent versions)
      const tasksByName = new Map<string, ApiTask[]>();
      
      // Group tasks by name
      tasks.forEach((task) => {
        if (!tasksByName.has(task.name)) {
          tasksByName.set(task.name, []);
        }
        tasksByName.get(task.name)!.push(task);
      });

      // Create version edges for each task group
      tasksByName.forEach((taskVersions, taskName) => {
        if (taskVersions.length > 1) {
          // Sort by version or creation date
          const sortedVersions = taskVersions.sort((a, b) => {
            if (a.version && b.version) {
              return a.version - b.version;
            }
            return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
          });

          console.log(`Creating version connections for task "${taskName}":`, sortedVersions.map(t => ({ id: t.id, version: t.version })));

          // Connect adjacent versions
          for (let i = 0; i < sortedVersions.length - 1; i++) {
            const currentTask = sortedVersions[i];
            const nextTask = sortedVersions[i + 1];
            
            const sourceNodeId = `task-${currentTask.id}`;
            const targetNodeId = `task-${nextTask.id}`;
            
            // Check if both nodes exist
            const sourceExists = layoutNodes.some(n => n.id === sourceNodeId);
            const targetExists = layoutNodes.some(n => n.id === targetNodeId);
            
            if (sourceExists && targetExists) {
              console.log(`✓ Creating version edge: ${sourceNodeId} -> ${targetNodeId}`);
              relationshipEdges.push({
                id: `task-version-${currentTask.id}-to-${nextTask.id}`,
                source: sourceNodeId,
                target: targetNodeId,
                sourceHandle: 'right',
                targetHandle: 'left',
                type: 'default',
                style: { 
                  stroke: '#8b5cf6', 
                  strokeWidth: 3,
                  strokeDasharray: '6,3'
                },
                animated: false,
              });
            }
          }
        }
      });

      // Version connections for datasets (connect adjacent versions)
      const datasetsByName = new Map<string, ApiDataset[]>();
      
      // Group datasets by name
      datasets.forEach((dataset) => {
        if (!datasetsByName.has(dataset.name)) {
          datasetsByName.set(dataset.name, []);
        }
        datasetsByName.get(dataset.name)!.push(dataset);
      });

      /*
      // Create version edges for each dataset group
      datasetsByName.forEach((datasetVersions, datasetName) => {
        if (datasetVersions.length > 1) {
          // Sort by version or creation date
          const sortedVersions = datasetVersions.sort((a, b) => {
            if (a.version && b.version) {
              return a.version - b.version;
            }
            return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
          });

          console.log(`Creating version connections for dataset "${datasetName}":`, sortedVersions.map(d => ({ id: d.id, version: d.version })));

          // Connect adjacent versions
          for (let i = 0; i < sortedVersions.length - 1; i++) {
            const currentDataset = sortedVersions[i];
            const nextDataset = sortedVersions[i + 1];
            
            const sourceNodeId = `dataset-${currentDataset.id}`;
            const targetNodeId = `dataset-${nextDataset.id}`;
            
            // Check if both nodes exist
            const sourceExists = layoutNodes.some(n => n.id === sourceNodeId);
            const targetExists = layoutNodes.some(n => n.id === targetNodeId);
            
            if (sourceExists && targetExists) {
              console.log(`✓ Creating dataset version edge: ${sourceNodeId} -> ${targetNodeId}`);
              relationshipEdges.push({
                id: `dataset-version-${currentDataset.id}-to-${nextDataset.id}`,
                source: sourceNodeId,
                target: targetNodeId,
                sourceHandle: 'right',
                targetHandle: 'left',
                type: 'default',
                style: { 
                  stroke: '#ec4899', 
                  strokeWidth: 3,
                  strokeDasharray: '6,3'
                },
                animated: false,
              });
            }
          }
        }
      });
      */

      console.log('Layout nodes:', layoutNodes);
      console.log('Relationship edges:', relationshipEdges);

      // Apply auto layout to both nodes and edges
      const { nodes: autoLayoutedNodes, edges: autoLayoutedEdges } = applyAutoLayout(layoutNodes, relationshipEdges);

      console.log('Auto-layouted nodes:', autoLayoutedNodes);
      console.log('Auto-layouted edges:', autoLayoutedEdges);

      // Set nodes and edges with auto layout applied
      setNodes(autoLayoutedNodes);
      setEdges(autoLayoutedEdges);

    } catch (error) {
      console.error('Failed to load graph data:', error);
    } finally {
      setIsLoading(false);
    }
  }, [calculateLayout, applyAutoLayout, setEdges, setNodes]);

  useEffect(() => {
    loadGraphData();
  }, [loadGraphData]);

  const onConnect = useCallback(
    (params: Connection) => setEdges((eds) => addEdge(params, eds)),
    [setEdges]
  );

  if (isLoading) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="flex items-center space-x-2">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          <span className="text-gray-600">Loading workflow...</span>
        </div>
      </div>
    );
  }

  console.log('Final nodes:', nodes);
  console.log('Final edges:', edges);

  return (
    <div className="h-full w-full">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        nodeTypes={nodeTypes}
        fitView
        className="bg-gray-50"
        minZoom={0.05}
        maxZoom={4}
        defaultViewport={{ x: 0, y: 0, zoom: 0.5 }}
      >
        <Background color="#e5e7eb" gap={20} />
        <Controls />
        <MiniMap 
          className="!bg-white !border-gray-300"
          nodeColor={(node) => {
            switch (node.type) {
              case 'task': return '#3b82f6';
              case 'dataset': return '#8b5cf6';
              case 'visualization': return '#10b981';
              default: return '#6b7280';
            }
          }}
        />
        <Panel position="top-left" className="bg-white p-4 rounded-lg shadow-md">
          <h2 className="text-lg font-semibold text-gray-900 mb-2">ML Workflow Graph</h2>
          <div className="text-sm text-gray-600 mb-3">
            <div className="flex items-center mb-1">
              <div className="w-3 h-3 rounded-full bg-blue-500 mr-2"></div>
              <span>Tasks ({nodes.filter(n => n.type === 'task').length})</span>
            </div>
            <div className="flex items-center mb-1">
              <div className="w-3 h-3 rounded-sm bg-purple-500 mr-2"></div>
              <span>Datasets ({nodes.filter(n => n.type === 'dataset').length})</span>
            </div>
            <div className="flex items-center mb-1">
              <div className="w-3 h-3 bg-emerald-500 mr-2" style={{ clipPath: 'polygon(50% 0%, 0% 100%, 100% 100%)' }}></div>
              <span>Visualizations ({nodes.filter(n => n.type === 'visualization').length})</span>
            </div>
          </div>
          <div className="border-t pt-2">
            <h3 className="text-sm font-semibold text-gray-700 mb-1">Relationships</h3>
            <div className="text-xs text-gray-600 space-y-1">
              <div className="flex items-center">
                <div className="w-4 h-0.5 bg-blue-500 mr-2" style={{ borderStyle: 'dashed' }}></div>
                <span>generates</span>
              </div>
              <div className="flex items-center">
                <div className="w-4 h-1 bg-green-500 mr-2"></div>
                <span>creates</span>
              </div>
              <div className="flex items-center">
                <div className="w-4 h-0.5 bg-amber-500 mr-2" style={{ borderStyle: 'dashed' }}></div>
                <span>feeds into</span>
              </div>
              <div className="flex items-center">
                <div className="w-4 h-0.5 bg-emerald-500 mr-2" style={{ borderStyle: 'dashed' }}></div>
                <span>feeds viz</span>
              </div>
              <div className="flex items-center">
                <div className="w-4 h-0.5 bg-purple-500 mr-2" style={{ borderStyle: 'dashed' }}></div>
                <span>task versions</span>
              </div>
              <div className="flex items-center">
                <div className="w-4 h-0.5 bg-pink-500 mr-2" style={{ borderStyle: 'dashed' }}></div>
                <span>dataset versions</span>
              </div>
            </div>
          </div>
        </Panel>
      </ReactFlow>
    </div>
  );
};