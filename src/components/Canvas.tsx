import { useCallback, useMemo, useRef, useEffect, useState } from 'react';
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  Controls,
  useNodesState,
  useEdgesState,
  useReactFlow,
  BackgroundVariant,
  MarkerType,
} from '@xyflow/react';
import type { Node, Edge, NodeChange, EdgeChange, Connection, NodeMouseHandler, EdgeMouseHandler } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { useTreeStore } from '../state/treeStore.tsx';
import { PRTNodeComponent } from './PRTNodeComponent.tsx';
import { LayoutControls } from './LayoutControls.tsx';
import { computeLayout } from '../utils/layout.ts';
import type { PRTNodeType } from '../types/prt.ts';

interface CanvasProps {
  selectedNodeId: string | null;
  onNodeSelect: (nodeId: string | null) => void;
  isDetailPanelOpen: boolean;
  onDetailPanelClose: () => void;
}

const nodeTypes = { prt: PRTNodeComponent };

interface CanvasContextMenu {
  position: { x: number; y: number };
  flowPosition: { x: number; y: number };
}

function CanvasInner({ selectedNodeId, onNodeSelect, isDetailPanelOpen, onDetailPanelClose }: CanvasProps) {
  const { state, dispatch } = useTreeStore();
  const { screenToFlowPosition, setCenter, fitView } = useReactFlow();
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [edgeContextMenu, setEdgeContextMenu] = useState<{
    edgeId: string;
    position: { x: number; y: number };
  } | null>(null);
  const [canvasContextMenu, setCanvasContextMenu] = useState<CanvasContextMenu | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const prevSelectedRef = useRef<string | null>(null);
  const didInitialLayoutRef = useRef(false);

  // --- Layout helpers ---

  const applyLayout = useCallback(
    (resetManual = false) => {
      if (!state) return;
      const nodesToLayout = resetManual
        ? state.nodes.map((n) => ({ ...n, manuallyPositioned: false }))
        : state.nodes;
      const { positions } = computeLayout(nodesToLayout, state.edges);
      for (const [nodeId, pos] of positions) {
        dispatch({ type: 'UPDATE_NODE', payload: { nodeId, updates: { position: pos } } });
      }
      if (resetManual) {
        dispatch({ type: 'RESET_MANUAL_POSITIONS' });
      }
    },
    [state, dispatch]
  );

  const handleRelayout = useCallback(() => {
    applyLayout(false);
    setTimeout(() => fitView({ padding: 0.15, duration: 300 }), 50);
  }, [applyLayout, fitView]);

  const handleResetLayout = useCallback(() => {
    applyLayout(true);
    setTimeout(() => fitView({ padding: 0.15, duration: 300 }), 50);
  }, [applyLayout, fitView]);

  // --- Initial layout on build phase entry ---
  useEffect(() => {
    if (!state || didInitialLayoutRef.current) return;
    didInitialLayoutRef.current = true;
    const { positions } = computeLayout(state.nodes, state.edges);
    for (const [nodeId, pos] of positions) {
      dispatch({ type: 'UPDATE_NODE', payload: { nodeId, updates: { position: pos } } });
    }
    setTimeout(() => fitView({ padding: 0.15, duration: 300 }), 100);
  }, [state, dispatch, fitView]);

  // --- Center on selected node when selection changes externally (e.g. from sidebar) ---
  useEffect(() => {
    if (!selectedNodeId || selectedNodeId === prevSelectedRef.current || !state) return;
    prevSelectedRef.current = selectedNodeId;
    const node = state.nodes.find((n) => n.id === selectedNodeId);
    if (!node) return;
    setCenter(node.position.x + 130, node.position.y + 40, { duration: 300, zoom: 1 });
  }, [selectedNodeId, state, setCenter]);

  // --- Node action callbacks ---

  const handleTextChange = useCallback(
    (nodeId: string, text: string) => {
      dispatch({ type: 'UPDATE_NODE', payload: { nodeId, updates: { text } } });
    },
    [dispatch]
  );

  const handleTypeChange = useCallback(
    (nodeId: string, newType: PRTNodeType) => {
      dispatch({ type: 'UPDATE_NODE', payload: { nodeId, updates: { type: newType } } });
    },
    [dispatch]
  );

  const handleDelete = useCallback(
    (nodeId: string) => {
      dispatch({ type: 'REMOVE_NODE', payload: { nodeId } });
      if (selectedNodeId === nodeId) onNodeSelect(null);
    },
    [dispatch, selectedNodeId, onNodeSelect]
  );

  // --- Convert store → ReactFlow nodes ---

  const rfNodes: Node[] = useMemo(() => {
    if (!state) return [];
    return state.nodes.map((n) => ({
      id: n.id,
      type: 'prt',
      position: n.position ?? { x: 0, y: 0 },
      selected: n.id === selectedNodeId,
      data: {
        label: n.text,
        nodeType: n.type,
        successCriteria: n.successCriteria,
        notes: n.notes,
        onTextChange: handleTextChange,
        onTypeChange: handleTypeChange,
        onDelete: handleDelete,
      },
    }));
  }, [state, selectedNodeId, handleTextChange, handleTypeChange, handleDelete]);

  // --- Convert store → ReactFlow edges ---

  const rfEdges: Edge[] = useMemo(() => {
    if (!state) return [];
    const nodeTypeMap = new Map(state.nodes.map((n) => [n.id, n.type]));
    return state.edges.map((e) => {
      const isObstacleSource = nodeTypeMap.get(e.source) === 'obstacle';
      const edgeColor = isObstacleSource ? '#ef4444' : 'var(--prt-edge-color)';
      return {
        id: e.id,
        source: e.source,
        target: e.target,
        sourceHandle: e.sourceHandle ?? null,
        targetHandle: e.targetHandle ?? null,
        selected: e.id === selectedEdgeId,
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: edgeColor,
          width: 16,
          height: 16,
        },
        style: {
          stroke: edgeColor,
          strokeWidth: 2,
          ...(isObstacleSource ? { strokeDasharray: '6 3' } : {}),
        },
      };
    });
  }, [state, selectedEdgeId]);

  const [nodes, setNodes, onNodesChange] = useNodesState(rfNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(rfEdges);

  // Keep ReactFlow in sync with store
  useMemo(() => { setNodes(rfNodes); }, [rfNodes]); // eslint-disable-line react-hooks/exhaustive-deps
  useMemo(() => { setEdges(rfEdges); }, [rfEdges]); // eslint-disable-line react-hooks/exhaustive-deps

  // --- Position sync on drag end ---

  const handleNodesChange = useCallback(
    (changes: NodeChange[]) => {
      onNodesChange(changes);
      for (const change of changes) {
        if (change.type === 'position' && change.dragging === false && change.position) {
          dispatch({
            type: 'UPDATE_NODE',
            payload: {
              nodeId: change.id,
              updates: {
                position: { x: change.position.x, y: change.position.y },
                manuallyPositioned: true,
              },
            },
          });
        }
      }
    },
    [onNodesChange, dispatch]
  );

  const handleEdgesChange = useCallback(
    (changes: EdgeChange[]) => {
      // Don't let ReactFlow delete edges directly — route through store
      const filtered = changes.filter((c) => c.type !== 'remove');
      onEdgesChange(filtered);
    },
    [onEdgesChange]
  );

  // --- Edge creation ---

  const handleConnect = useCallback(
    (connection: Connection) => {
      if (!state) return;
      const { source, target, sourceHandle, targetHandle } = connection;
      if (!source || !target) return;
      if (source === target) return;
      const duplicate = state.edges.some(
        (e) => e.source === source && e.target === target
      );
      if (duplicate) return;
      dispatch({ type: 'ADD_EDGE', payload: { source, target, sourceHandle, targetHandle } });
    },
    [state, dispatch]
  );

  // --- Connection validation ---
  // Left handle is reserved for obstacle→IO connections only
  const isValidConnection = useCallback(
    (connection: Edge | Connection) => {
      if (!state) return false;
      if (connection.targetHandle === 'left') {
        const sourceNode = state.nodes.find((n) => n.id === connection.source);
        return sourceNode?.type === 'obstacle';
      }
      return true;
    },
    [state]
  );

  // --- Edge interaction ---

  const handleEdgeClick: EdgeMouseHandler = useCallback(
    (_event, edge) => {
      setSelectedEdgeId(edge.id);
      setEdgeContextMenu(null);
      setCanvasContextMenu(null);
      onNodeSelect(null);
    },
    [onNodeSelect]
  );

  const handleEdgeContextMenu: EdgeMouseHandler = useCallback(
    (event, edge) => {
      event.preventDefault();
      const canvasEl = containerRef.current;
      if (!canvasEl) return;
      const rect = canvasEl.getBoundingClientRect();
      setEdgeContextMenu({
        edgeId: edge.id,
        position: { x: event.clientX - rect.left, y: event.clientY - rect.top },
      });
      setSelectedEdgeId(edge.id);
      setCanvasContextMenu(null);
      onNodeSelect(null);
    },
    [onNodeSelect]
  );

  // --- Canvas right-click context menu ---

  const handlePaneContextMenu = useCallback(
    (event: React.MouseEvent) => {
      const target = event.target as HTMLElement;
      if (target.closest('.react-flow__node')) return;
      if (target.closest('.react-flow__edge')) return;
      const onPaneOrBg =
        target.closest('.react-flow__pane') ||
        target.closest('.react-flow__background');
      if (!onPaneOrBg) return;

      event.preventDefault();
      const canvasEl = containerRef.current;
      if (!canvasEl) return;
      const rect = canvasEl.getBoundingClientRect();
      const flowPos = screenToFlowPosition({ x: event.clientX, y: event.clientY });
      setCanvasContextMenu({
        position: { x: event.clientX - rect.left, y: event.clientY - rect.top },
        flowPosition: flowPos,
      });
      setEdgeContextMenu(null);
      onNodeSelect(null);
      setSelectedEdgeId(null);
    },
    [screenToFlowPosition, onNodeSelect]
  );

  const addNodeFromMenu = useCallback(
    (nodeType: PRTNodeType) => {
      if (!canvasContextMenu) return;
      const defaultTexts: Record<PRTNodeType, string> = {
        'objective': 'New objective',
        'intermediate-objective': 'New intermediate objective',
        'obstacle': 'New obstacle',
        'entity': 'New entity',
      };
      dispatch({
        type: 'ADD_NODE',
        payload: {
          nodeType,
          text: defaultTexts[nodeType],
          position: canvasContextMenu.flowPosition,
        },
      });
      setCanvasContextMenu(null);
    },
    [canvasContextMenu, dispatch]
  );

  // --- Node / pane click ---

  const handleNodeClick: NodeMouseHandler = useCallback(
    (_event, node) => {
      onNodeSelect(node.id);
      setSelectedEdgeId(null);
      setEdgeContextMenu(null);
      setCanvasContextMenu(null);
    },
    [onNodeSelect]
  );

  const handlePaneClick = useCallback(() => {
    onNodeSelect(null);
    setSelectedEdgeId(null);
    setEdgeContextMenu(null);
    setCanvasContextMenu(null);
  }, [onNodeSelect]);

  // --- Keyboard ---

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent) => {
      const active = document.activeElement;
      if (active instanceof HTMLTextAreaElement || active instanceof HTMLInputElement) return;

      if (event.key === 'Delete' || event.key === 'Backspace') {
        if (selectedEdgeId) {
          dispatch({ type: 'REMOVE_EDGE', payload: { edgeId: selectedEdgeId } });
          setSelectedEdgeId(null);
        } else if (selectedNodeId) {
          dispatch({ type: 'REMOVE_NODE', payload: { nodeId: selectedNodeId } });
          onNodeSelect(null);
        }
      }
      if (event.key === 'Escape') {
        if (isDetailPanelOpen) {
          onDetailPanelClose();
        } else {
          onNodeSelect(null);
        }
        setSelectedEdgeId(null);
        setEdgeContextMenu(null);
        setCanvasContextMenu(null);
      }
    },
    [selectedNodeId, selectedEdgeId, dispatch, onNodeSelect, isDetailPanelOpen, onDetailPanelClose]
  );

  // --- Close context menus on click outside ---
  useEffect(() => {
    if (!edgeContextMenu && !canvasContextMenu) return;
    const close = () => {
      setEdgeContextMenu(null);
      setCanvasContextMenu(null);
    };
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [edgeContextMenu, canvasContextMenu]);

  return (
    <div
      className="canvas-reactflow"
      ref={containerRef}
      onKeyDown={handleKeyDown}
      onContextMenu={handlePaneContextMenu}
      tabIndex={0}
    >
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={handleNodesChange}
        onEdgesChange={handleEdgesChange}
        onConnect={handleConnect}
        isValidConnection={isValidConnection}
        onNodeClick={handleNodeClick}
        onEdgeClick={handleEdgeClick}
        onEdgeContextMenu={handleEdgeContextMenu}
        onPaneClick={handlePaneClick}
        nodeTypes={nodeTypes}
        defaultEdgeOptions={{ interactionWidth: 20 }}
        fitView
        fitViewOptions={{ padding: 0.15 }}
        zoomOnDoubleClick={false}
        deleteKeyCode={null}
        selectionKeyCode={null}
        multiSelectionKeyCode={null}
        panOnScroll={false}
        zoomOnScroll
        minZoom={0.1}
        maxZoom={2}
      >
        <Background variant={BackgroundVariant.Dots} gap={20} size={1} color="#e2e8f0" />
        <Controls showInteractive={false} />
      </ReactFlow>

      <LayoutControls
        onRelayout={handleRelayout}
        onResetLayout={handleResetLayout}
        onFitView={() => fitView({ padding: 0.15, duration: 300 })}
      />

      {state && state.nodes.length === 0 && (
        <div className="canvas-empty-hint">
          Right-click to add nodes, or import from an FRT via Setup.
          <br />
          Connect obstacles to IOs, then sequence IOs toward your objective.
        </div>
      )}

      {edgeContextMenu && (
        <div
          className="prt-context-menu"
          style={{
            position: 'absolute',
            left: edgeContextMenu.position.x,
            top: edgeContextMenu.position.y,
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            className="prt-context-menu__btn prt-context-menu__btn--danger"
            onClick={() => {
              dispatch({ type: 'REMOVE_EDGE', payload: { edgeId: edgeContextMenu.edgeId } });
              setSelectedEdgeId(null);
              setEdgeContextMenu(null);
            }}
          >
            Delete edge
          </button>
        </div>
      )}

      {canvasContextMenu && (
        <div
          className="prt-context-menu"
          style={{
            position: 'absolute',
            left: canvasContextMenu.position.x,
            top: canvasContextMenu.position.y,
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            className="prt-context-menu__btn"
            onClick={() => addNodeFromMenu('obstacle')}
          >
            Add Obstacle
          </button>
          <button
            className="prt-context-menu__btn"
            onClick={() => addNodeFromMenu('intermediate-objective')}
          >
            Add Int. Objective
          </button>
          <button
            className="prt-context-menu__btn"
            onClick={() => addNodeFromMenu('entity')}
          >
            Add Entity
          </button>
        </div>
      )}
    </div>
  );
}

export function Canvas(props: CanvasProps) {
  return (
    <ReactFlowProvider>
      <CanvasInner {...props} />
    </ReactFlowProvider>
  );
}
