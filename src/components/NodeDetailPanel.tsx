import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useTreeStore } from '../state/treeStore.tsx';
import type { PRTNodeType } from '../types/prt.ts';

interface NodeDetailPanelProps {
  nodeId: string;
  onClose: () => void;
}

function typeLabel(type: PRTNodeType): string {
  switch (type) {
    case 'objective': return 'Objective';
    case 'intermediate-objective': return 'Intermediate Objective';
    case 'obstacle': return 'Obstacle';
    case 'entity': return 'Entity';
  }
}

export function NodeDetailPanel({ nodeId, onClose }: NodeDetailPanelProps) {
  const { state, dispatch } = useTreeStore();
  const node = state?.nodes.find((n) => n.id === nodeId);

  const [textDraft, setTextDraft] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const [criteriaDraft, setCriteriaDraft] = useState('');
  const [notesDraft, setNotesDraft] = useState('');
  const [notesOpen, setNotesOpen] = useState(false);
  const [injectionCollapsed, setInjectionCollapsed] = useState(true);

  // Sync drafts when node changes
  useEffect(() => {
    if (node) {
      setTextDraft(node.text);
      setCriteriaDraft(node.successCriteria ?? '');
      setNotesDraft(node.notes ?? '');
      setNotesOpen(false);
      setInjectionCollapsed(true);
    }
  }, [node?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Focus main textarea on mount / node switch
  useEffect(() => {
    const t = setTimeout(() => textareaRef.current?.focus(), 50);
    return () => clearTimeout(t);
  }, [nodeId]);

  const commitText = useCallback(() => {
    if (!node) return;
    const trimmed = textDraft.trim();
    if (trimmed.length > 0 && trimmed !== node.text) {
      dispatch({ type: 'UPDATE_NODE', payload: { nodeId, updates: { text: trimmed } } });
    }
  }, [textDraft, node, nodeId, dispatch]);

  const commitCriteria = useCallback(() => {
    if (!node) return;
    if (criteriaDraft !== (node.successCriteria ?? '')) {
      dispatch({ type: 'UPDATE_NODE', payload: { nodeId, updates: { successCriteria: criteriaDraft } } });
    }
  }, [criteriaDraft, node, nodeId, dispatch]);

  const commitNotes = useCallback(() => {
    if (!node) return;
    if (notesDraft !== (node.notes ?? '')) {
      dispatch({ type: 'UPDATE_NODE', payload: { nodeId, updates: { notes: notesDraft } } });
    }
  }, [notesDraft, node, nodeId, dispatch]);

  // Obstacles that point to this IO (edge.source = obstacle, edge.target = this IO)
  const connectedObstacles = useMemo(() => {
    if (!state || !node || node.type !== 'intermediate-objective') return [];
    return state.edges
      .filter((e) => e.target === nodeId)
      .map((e) => state.nodes.find((n) => n.id === e.source))
      .filter((n): n is NonNullable<typeof n> => n !== undefined && n.type === 'obstacle');
  }, [state, node, nodeId]);

  // IO that this obstacle points to (edge.source = obstacle, edge.target = IO)
  const connectedIO = useMemo(() => {
    if (!state || !node || node.type !== 'obstacle') return null;
    const edge = state.edges.find((e) => e.source === nodeId);
    if (!edge) return null;
    return state.nodes.find((n) => n.id === edge.target && n.type === 'intermediate-objective') ?? null;
  }, [state, node, nodeId]);

  if (!node) return null;

  const hasNotes = (node.notes ?? '').trim().length > 0;

  return (
    <div className="node-detail-panel">
      <div className="node-detail-panel__header">
        <span className="node-detail-panel__type-label">{typeLabel(node.type)}</span>
        <button
          className="node-detail-panel__close"
          onClick={onClose}
          aria-label="Close panel"
        >
          ✕
        </button>
      </div>

      {/* Main text field */}
      <textarea
        ref={textareaRef}
        className="node-detail-panel__textarea"
        value={textDraft}
        onChange={(e) => setTextDraft(e.target.value)}
        onBlur={commitText}
        rows={3}
      />

      {/* Objective: success criteria */}
      {node.type === 'objective' && (
        <div className="node-detail-panel__section">
          <div className="node-detail-panel__label">Success Criteria</div>
          <textarea
            className="node-detail-panel__textarea node-detail-panel__textarea--secondary"
            value={criteriaDraft}
            onChange={(e) => setCriteriaDraft(e.target.value)}
            onBlur={commitCriteria}
            placeholder="Define measurable success criteria..."
            rows={3}
          />
        </div>
      )}

      {/* IO: notes toggle, source injection, connected obstacles */}
      {node.type === 'intermediate-objective' && (
        <>
          <div className="node-detail-panel__section">
            <button
              className="node-detail-panel__toggle-btn"
              onClick={() => setNotesOpen((o) => !o)}
            >
              Notes
              {hasNotes && <span className="node-detail-panel__notes-indicator"> ✎</span>}
              <span className="node-detail-panel__toggle-arrow">{notesOpen ? ' ▲' : ' ▼'}</span>
            </button>
            {notesOpen && (
              <textarea
                className="node-detail-panel__textarea node-detail-panel__textarea--secondary"
                value={notesDraft}
                onChange={(e) => setNotesDraft(e.target.value)}
                onBlur={commitNotes}
                placeholder="Action thoughts, considerations, or implementation notes..."
                rows={4}
              />
            )}
          </div>

          {node.sourceInjectionText && (
            <div className="node-detail-panel__section">
              <button
                className="node-detail-panel__toggle-btn"
                onClick={() => setInjectionCollapsed((c) => !c)}
              >
                Source Injection
                <span className="node-detail-panel__toggle-arrow">{injectionCollapsed ? ' ▼' : ' ▲'}</span>
              </button>
              {!injectionCollapsed && (
                <div className="node-detail-panel__readonly-block">
                  {node.sourceInjectionText}
                </div>
              )}
            </div>
          )}

          <div className="node-detail-panel__section">
            <div className="node-detail-panel__label">Obstacles addressed</div>
            {connectedObstacles.length === 0 ? (
              <div className="node-detail-panel__empty">No obstacles linked</div>
            ) : (
              <ul className="node-detail-panel__refs">
                {connectedObstacles.map((obs) => (
                  <li key={obs.id} className="node-detail-panel__ref-item">{obs.text}</li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}

      {/* Obstacle: connected IO */}
      {node.type === 'obstacle' && (
        <div className="node-detail-panel__section">
          <div className="node-detail-panel__label">Addresses IO</div>
          {connectedIO ? (
            <div className="node-detail-panel__readonly-block">{connectedIO.text}</div>
          ) : (
            <div className="node-detail-panel__empty">Not yet linked to an IO</div>
          )}
        </div>
      )}
    </div>
  );
}
