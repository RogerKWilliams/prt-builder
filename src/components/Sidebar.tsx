import { useMemo } from 'react';
import { useTreeStore } from '../state/treeStore.tsx';
import type { PRTNode, PRTEdge } from '../types/prt.ts';

interface SidebarProps {
  selectedNodeId: string | null;
  onNodeSelect: (nodeId: string | null) => void;
}

function buildAdjacency(edges: PRTEdge[]): Map<string, string[]> {
  const adj = new Map<string, string[]>();
  for (const edge of edges) {
    if (!adj.has(edge.source)) adj.set(edge.source, []);
    adj.get(edge.source)!.push(edge.target);
  }
  return adj;
}

function isReachable(fromId: string, targetId: string, adj: Map<string, string[]>): boolean {
  const visited = new Set<string>();
  const queue = [fromId];
  while (queue.length > 0) {
    const current = queue.shift()!;
    if (current === targetId) return true;
    if (visited.has(current)) continue;
    visited.add(current);
    for (const neighbor of adj.get(current) ?? []) {
      queue.push(neighbor);
    }
  }
  return false;
}

export function Sidebar({ selectedNodeId, onNodeSelect }: SidebarProps) {
  const { state } = useTreeStore();

  const objective = useMemo<PRTNode | null>(() => {
    if (!state) return null;
    return state.nodes.find((n) => n.type === 'objective') ?? null;
  }, [state]);

  const ios = useMemo<PRTNode[]>(() => {
    if (!state) return [];
    return state.nodes.filter((n) => n.type === 'intermediate-objective');
  }, [state]);

  const obstacles = useMemo<PRTNode[]>(() => {
    if (!state) return [];
    return state.nodes.filter((n) => n.type === 'obstacle');
  }, [state]);

  // IO connection status: IO → ... → objective
  const ioConnectionStatus = useMemo<Map<string, boolean>>(() => {
    const map = new Map<string, boolean>();
    if (!state || !objective) return map;
    const adj = buildAdjacency(state.edges);
    for (const io of ios) {
      map.set(io.id, isReachable(io.id, objective.id, adj));
    }
    return map;
  }, [state, objective, ios]);

  // Obstacle addressed status: has an outgoing edge to any IO
  const obstacleAddressedStatus = useMemo<Map<string, boolean>>(() => {
    const map = new Map<string, boolean>();
    if (!state) return map;
    const ioIds = new Set(ios.map((io) => io.id));
    for (const obs of obstacles) {
      const addressed = state.edges.some(
        (e) => e.source === obs.id && ioIds.has(e.target)
      );
      map.set(obs.id, addressed);
    }
    return map;
  }, [state, obstacles, ios]);

  if (!state) return null;

  const connectedIOs = ios.filter((io) => ioConnectionStatus.get(io.id)).length;
  const addressedObstacles = obstacles.filter((obs) => obstacleAddressedStatus.get(obs.id)).length;

  return (
    <div className="prt-sidebar">
      {/* Summary line */}
      <div className="prt-sidebar__summary">
        <span className={addressedObstacles === obstacles.length && obstacles.length > 0 ? 'prt-sidebar__stat--ok' : obstacles.length > 0 ? 'prt-sidebar__stat--warn' : ''}>
          {addressedObstacles}/{obstacles.length} obstacles addressed
        </span>
        <span className="prt-sidebar__dot-sep">&middot;</span>
        <span className={connectedIOs === ios.length && ios.length > 0 ? 'prt-sidebar__stat--ok' : ios.length > 0 ? 'prt-sidebar__stat--warn' : ''}>
          {ios.length} IO{ios.length !== 1 ? 's' : ''} defined
        </span>
      </div>

      {/* Objective section */}
      <div className="prt-sidebar__section">
        <h3 className="prt-sidebar__section-title">Objective</h3>
        {!objective ? (
          <p className="prt-sidebar__empty">No objective defined</p>
        ) : (
          <ul className="prt-sidebar__list">
            <li
              className={`prt-sidebar__item prt-sidebar__item--objective ${selectedNodeId === objective.id ? 'prt-sidebar__item--selected' : ''}`}
              onClick={() => onNodeSelect(objective.id)}
            >
              <span className="prt-sidebar__dot prt-sidebar__dot--objective" />
              <span className="prt-sidebar__item-text">{objective.text}</span>
            </li>
          </ul>
        )}
      </div>

      {/* Intermediate Objectives section */}
      <div className="prt-sidebar__section">
        <h3 className="prt-sidebar__section-title">
          Intermediate Objectives
          {ios.length > 0 && (
            <span className="prt-sidebar__section-count"> {connectedIOs} of {ios.length} connected</span>
          )}
        </h3>
        {ios.length === 0 ? (
          <p className="prt-sidebar__empty">No IOs defined</p>
        ) : (
          <ul className="prt-sidebar__list">
            {ios.map((io) => {
              const isConnected = ioConnectionStatus.get(io.id) ?? false;
              const hasNotes = io.notes && io.notes.trim().length > 0;
              return (
                <li
                  key={io.id}
                  className={`prt-sidebar__item ${isConnected ? 'prt-sidebar__item--connected' : 'prt-sidebar__item--unconnected'} ${selectedNodeId === io.id ? 'prt-sidebar__item--selected' : ''}`}
                  onClick={() => onNodeSelect(io.id)}
                >
                  <span className={`prt-sidebar__dot ${isConnected ? 'prt-sidebar__dot--connected' : 'prt-sidebar__dot--unconnected'}`} />
                  <span className="prt-sidebar__item-text">
                    {io.text}
                    {hasNotes && <span className="prt-sidebar__notes-icon" title="Has notes"> 📝</span>}
                  </span>
                  {!isConnected && <span className="prt-sidebar__cta">unlinked</span>}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Obstacles section */}
      <div className="prt-sidebar__section">
        <h3 className="prt-sidebar__section-title">
          Obstacles
          {obstacles.length > 0 && (
            <span className="prt-sidebar__section-count"> {addressedObstacles} of {obstacles.length} addressed</span>
          )}
        </h3>
        {obstacles.length === 0 ? (
          <p className="prt-sidebar__empty">No obstacles defined</p>
        ) : (
          <ul className="prt-sidebar__list">
            {obstacles.map((obs) => {
              const addressed = obstacleAddressedStatus.get(obs.id) ?? false;
              return (
                <li
                  key={obs.id}
                  className={`prt-sidebar__item ${addressed ? 'prt-sidebar__item--addressed' : 'prt-sidebar__item--unaddressed'} ${selectedNodeId === obs.id ? 'prt-sidebar__item--selected' : ''}`}
                  onClick={() => onNodeSelect(obs.id)}
                >
                  <span className={`prt-sidebar__dot ${addressed ? 'prt-sidebar__dot--addressed' : 'prt-sidebar__dot--unaddressed'}`} />
                  <span className="prt-sidebar__item-text">{obs.text}</span>
                  {addressed ? (
                    <span className="prt-sidebar__check" title="Addressed">&#10003;</span>
                  ) : (
                    <span className="prt-sidebar__cta">unaddressed</span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
