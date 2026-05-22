import { useState, useRef, useEffect, useCallback } from 'react';
import { Handle, Position } from '@xyflow/react';
import type { NodeProps } from '@xyflow/react';
import type { PRTNodeType } from '../types/prt.ts';

interface PRTNodeData {
  label: string;
  nodeType: PRTNodeType;
  successCriteria?: string;
  notes?: string;
  onTextChange: (id: string, text: string) => void;
  onTypeChange: (id: string, newType: PRTNodeType) => void;
  onDelete: (id: string) => void;
}

const TYPE_LABELS: Record<PRTNodeType, string> = {
  'objective': 'Objective',
  'intermediate-objective': 'Int. Objective',
  'obstacle': 'Obstacle',
  'entity': 'Entity',
};

const TYPE_ORDER: Array<{ type: PRTNodeType; label: string }> = [
  { type: 'objective', label: 'Objective' },
  { type: 'intermediate-objective', label: 'Intermediate Objective' },
  { type: 'obstacle', label: 'Obstacle' },
  { type: 'entity', label: 'Entity' },
];

export function PRTNodeComponent({ id, data, selected }: NodeProps) {
  const {
    label,
    nodeType,
    successCriteria,
    notes,
    onTextChange,
    onTypeChange,
    onDelete,
  } = data as unknown as PRTNodeData;

  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState(label as string);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Close context menu on outside click
  useEffect(() => {
    if (!contextMenu) return;
    const close = () => setContextMenu(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [contextMenu]);

  // Auto-focus textarea when editing starts
  useEffect(() => {
    if (editing && textareaRef.current) {
      const ta = textareaRef.current;
      ta.focus();
      ta.selectionStart = ta.value.length;
      ta.style.height = 'auto';
      ta.style.height = ta.scrollHeight + 'px';
    }
  }, [editing]);

  const startEditing = useCallback(() => {
    setEditText(label as string);
    setEditing(true);
  }, [label]);

  const commitEdit = useCallback(() => {
    const trimmed = editText.trim();
    if (trimmed.length > 0 && trimmed !== label) {
      onTextChange(id, trimmed);
    }
    setEditing(false);
  }, [editText, label, id, onTextChange]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      commitEdit();
    }
    if (e.key === 'Escape') {
      setEditing(false);
    }
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setContextMenu({ x: e.nativeEvent.offsetX, y: e.nativeEvent.offsetY });
  };

  const typeClass = `prt-node--${nodeType}`;
  const selectedClass = selected ? 'prt-node--selected' : '';
  const hasNotes = notes && notes.trim().length > 0;

  return (
    <div
      className={`prt-node ${typeClass} ${selectedClass}`}
      onDoubleClick={(e) => { e.stopPropagation(); startEditing(); }}
      onContextMenu={handleContextMenu}
    >
      {nodeType !== 'obstacle' && (
        <Handle type="source" position={Position.Top} className="prt-node__handle" />
      )}
      {nodeType === 'intermediate-objective' && (
        <Handle
          type="target"
          position={Position.Left}
          id="left"
          className="prt-node__handle prt-node__handle--side"
        />
      )}

      <div className="prt-node__type-badge">
        {TYPE_LABELS[nodeType as PRTNodeType]}
        {nodeType === 'intermediate-objective' && hasNotes && (
          <span className="prt-node__notes-indicator" title="Has notes"> 📝</span>
        )}
      </div>

      {editing ? (
        <textarea
          ref={textareaRef}
          className="prt-node__editor"
          value={editText}
          onChange={(e) => {
            setEditText(e.target.value);
            e.target.style.height = 'auto';
            e.target.style.height = e.target.scrollHeight + 'px';
          }}
          onKeyDown={handleKeyDown}
          onBlur={commitEdit}
          rows={1}
        />
      ) : (
        <div className="prt-node__text">{label as string}</div>
      )}

      {nodeType === 'objective' && successCriteria && (
        <div className="prt-node__criteria">{successCriteria as string}</div>
      )}

      {nodeType !== 'obstacle' && (
        <Handle type="target" position={Position.Bottom} className="prt-node__handle" />
      )}
      {nodeType === 'obstacle' && (
        <Handle type="source" position={Position.Right} id="right" className="prt-node__handle prt-node__handle--side" />
      )}

      {contextMenu && (
        <div
          className="prt-node__context-menu"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onClick={(e) => e.stopPropagation()}
        >
          {TYPE_ORDER.filter((t) => t.type !== nodeType).map((t) => (
            <button
              key={t.type}
              className="prt-node__context-item"
              onClick={() => { onTypeChange(id, t.type); setContextMenu(null); }}
            >
              Change to {t.label}
            </button>
          ))}
          <div className="prt-node__context-divider" />
          <button
            className="prt-node__context-item prt-node__context-item--danger"
            onClick={() => { onDelete(id); setContextMenu(null); }}
          >
            Delete
          </button>
        </div>
      )}
    </div>
  );
}
