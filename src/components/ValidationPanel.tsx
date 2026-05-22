import { useMemo } from 'react';
import { useTreeStore } from '../state/treeStore.tsx';
import { validateTree } from '../utils/validation.ts';
import type { ValidationFlag, FlagCategory } from '../utils/validation.ts';

interface ValidationPanelProps {
  onClose: () => void;
}

const CATEGORY_LABELS: Record<FlagCategory, string> = {
  structural: 'Structural',
  completeness: 'Completeness',
};

function groupFlags(flags: ValidationFlag[]): Map<FlagCategory, ValidationFlag[]> {
  const grouped = new Map<FlagCategory, ValidationFlag[]>();
  for (const flag of flags) {
    const list = grouped.get(flag.category) ?? [];
    list.push(flag);
    grouped.set(flag.category, list);
  }
  return grouped;
}

export function ValidationPanel({ onClose }: ValidationPanelProps) {
  const { state } = useTreeStore();

  const result = useMemo(() => {
    if (!state) return null;
    return validateTree(state);
  }, [state]);

  if (!result) return null;

  const { flags, stats } = result;
  const grouped = groupFlags(flags);

  return (
    <div className="validation-panel">
      <div className="validation-panel__header">
        <h2>Validation</h2>
        <button className="validation-panel__close" onClick={onClose} aria-label="Close">&times;</button>
      </div>

      {/* Summary bar */}
      <div className="validation-panel__summary">
        <span className={stats.obstaclesAddressed === stats.obstacleCount && stats.obstacleCount > 0 ? 'validation-panel__ok' : stats.obstacleCount > 0 ? 'validation-panel__warn' : ''}>
          {stats.obstaclesAddressed}/{stats.obstacleCount} obstacles addressed
        </span>
        <span className="validation-panel__sep">&middot;</span>
        <span className={stats.iosConnectedToObjective === stats.ioCount && stats.ioCount > 0 ? 'validation-panel__ok' : stats.ioCount > 0 ? 'validation-panel__warn' : ''}>
          {stats.iosConnectedToObjective}/{stats.ioCount} IOs connected
        </span>
      </div>

      {/* Flags grouped by category */}
      {flags.length === 0 ? (
        <div className="validation-panel__section">
          <p className="validation-panel__all-ok">No issues found</p>
        </div>
      ) : (
        <>
          {(['structural', 'completeness'] as FlagCategory[]).map((cat) => {
            const catFlags = grouped.get(cat);
            if (!catFlags || catFlags.length === 0) return null;
            return (
              <div key={cat} className="validation-panel__section">
                <h3>{CATEGORY_LABELS[cat]}</h3>
                <ul className="validation-panel__list">
                  {catFlags.map((f) => (
                    <li key={f.id} className="validation-panel__list-item">
                      {f.message}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </>
      )}

      {/* Tree statistics */}
      <div className="validation-panel__section">
        <h3>Tree Statistics</h3>
        <table className="validation-panel__stats">
          <tbody>
            <tr><td>Total nodes</td><td>{stats.totalNodes}</td></tr>
            <tr><td>Objective</td><td>{stats.objectiveCount}</td></tr>
            <tr><td>Intermediate Objectives</td><td>{stats.ioCount}</td></tr>
            <tr><td>Obstacles</td><td>{stats.obstacleCount}</td></tr>
            <tr><td>Entities</td><td>{stats.entityCount}</td></tr>
            <tr><td>Edges</td><td>{stats.edgeCount}</td></tr>
            {stats.iosWithNotes > 0 && (
              <tr><td>IOs with notes</td><td>{stats.iosWithNotes}</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
