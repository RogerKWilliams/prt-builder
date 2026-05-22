import { useState, useRef } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { useTreeStore } from '../state/treeStore.tsx';
import { importFRTFromFile } from '../utils/importFRT.ts';
import type { FRTImportInjection } from '../utils/importFRT.ts';
import { IOEditor } from './IOEditor.tsx';
import type { IOEntry } from './IOEditor.tsx';

interface SetupPanelProps {
  onStartBuilding: () => void;
}

export function SetupPanel({ onStartBuilding }: SetupPanelProps) {
  const { state, dispatch } = useTreeStore();

  // --- Goal section ---
  const [goalText, setGoalText] = useState('');
  const [criteriaText, setCriteriaText] = useState('');

  // --- IO section ---
  const [importedInjections, setImportedInjections] = useState<FRTImportInjection[]>([]);
  const [selectedInjectionIds, setSelectedInjectionIds] = useState<Set<string>>(new Set());
  const [ioEntries, setIoEntries] = useState<IOEntry[]>([]);
  const [manualIOText, setManualIOText] = useState('');
  const [frtError, setFrtError] = useState<string | null>(null);
  const frtFileRef = useRef<HTMLInputElement>(null);

  // --- Obstacles section ---
  const [obstaclesText, setObstaclesText] = useState('');

  // --- Derived ---
  const hasGoal = goalText.trim().length > 0;
  const manualIOLines = manualIOText
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  const obstacleLines = obstaclesText
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  const hasIO =
    ioEntries.some((e) => e.ioText.trim().length > 0) || manualIOLines.length > 0;
  const hasObstacle = obstacleLines.length > 0;
  const canStart = hasGoal && (hasIO || hasObstacle);

  // --- FRT Import ---
  const handleImportFRT = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFrtError(null);
    const result = await importFRTFromFile(file);
    if (!result.ok) {
      setFrtError(result.error);
    } else {
      setImportedInjections(result.injections);
      setSelectedInjectionIds(new Set());
    }
    if (frtFileRef.current) frtFileRef.current.value = '';
  };

  const handleToggleInjection = (injId: string) => {
    const inj = importedInjections.find((i) => i.id === injId);
    if (!inj) return;
    const next = new Set(selectedInjectionIds);
    if (next.has(injId)) {
      next.delete(injId);
      setIoEntries((prev) => prev.filter((e) => e.id !== injId));
    } else {
      next.add(injId);
      setIoEntries((prev) => [
        ...prev,
        { id: injId, ioText: inj.text, sourceInjectionText: inj.text, injectionKind: inj.injectionKind },
      ]);
    }
    setSelectedInjectionIds(next);
  };

  const handleIOChange = (id: string, ioText: string) => {
    setIoEntries((prev) => prev.map((e) => (e.id === id ? { ...e, ioText } : e)));
  };

  const handleIORemove = (id: string) => {
    setIoEntries((prev) => prev.filter((e) => e.id !== id));
    setSelectedInjectionIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  };

  const handleAddManualIO = () => {
    setIoEntries((prev) => [...prev, { id: uuidv4(), ioText: '' }]);
  };

  // --- Start Building ---
  const handleStartBuilding = () => {
    if (!state || !canStart) return;

    const nodes: Array<{
      type: 'objective' | 'intermediate-objective' | 'obstacle';
      text: string;
      successCriteria?: string;
      sourceInjectionText?: string;
    }> = [];

    // Objective node
    nodes.push({
      type: 'objective',
      text: goalText.trim(),
      successCriteria: criteriaText.trim(),
    });

    // IO nodes from FRT import (IOEditor rows)
    for (const entry of ioEntries) {
      if (entry.ioText.trim().length === 0) continue;
      nodes.push({
        type: 'intermediate-objective',
        text: entry.ioText.trim(),
        ...(entry.sourceInjectionText ? { sourceInjectionText: entry.sourceInjectionText } : {}),
      });
    }

    // IO nodes from manual textarea
    for (const line of manualIOLines) {
      nodes.push({ type: 'intermediate-objective', text: line });
    }

    // Obstacle nodes
    for (const line of obstacleLines) {
      nodes.push({ type: 'obstacle', text: line });
    }

    dispatch({ type: 'BATCH_ADD_NODES', payload: { nodes } });
    dispatch({
      type: 'UPDATE_META',
      payload: { goal: goalText.trim(), successCriteria: criteriaText.trim() },
    });
    onStartBuilding();
  };

  return (
    <div className="setup-panel">

      {/* --- Section 1: Goal --- */}
      <section className="setup-section">
        <h2>Goal</h2>
        <p className="setup-section__hint">
          The objective this PRT will achieve. Be specific about the desired future state.
        </p>
        <textarea
          className="setup-textarea"
          placeholder="Describe the goal you want to achieve..."
          value={goalText}
          onChange={(e) => setGoalText(e.target.value)}
          rows={3}
        />
        <label className="setup-section__sublabel">
          Success criteria
          <span className="setup-section__sublabel-hint">
            What evidence would show this goal has been achieved?
          </span>
        </label>
        <textarea
          className="setup-textarea"
          placeholder="Describe what success looks like — measurable indicators, milestones, or observable outcomes..."
          value={criteriaText}
          onChange={(e) => setCriteriaText(e.target.value)}
          rows={3}
        />
      </section>

      {/* --- Section 2: Intermediate Objectives --- */}
      <section className="setup-section">
        <h2>Intermediate Objectives</h2>
        <p className="setup-section__hint">
          The conditions that must exist to achieve the goal. Import injections from an FRT analysis
          as IO candidates, or enter manually.
        </p>

        <div className="setup-section__import-row">
          <label className="btn btn--secondary">
            Import from FRT
            <input
              ref={frtFileRef}
              type="file"
              accept=".json"
              onChange={handleImportFRT}
              hidden
            />
          </label>
          <button className="btn btn--secondary" onClick={handleAddManualIO}>
            Add IO manually
          </button>
        </div>
        {frtError && <p className="setup-error">{frtError}</p>}

        {importedInjections.length > 0 && (
          <div className="injection-checklist">
            <p className="injection-checklist__label">
              Select injections to include as IO candidates:
            </p>
            {importedInjections.map((inj) => (
              <label key={inj.id} className="injection-checklist__item">
                <input
                  type="checkbox"
                  checked={selectedInjectionIds.has(inj.id)}
                  onChange={() => handleToggleInjection(inj.id)}
                />
                <span className="injection-checklist__text">{inj.text}</span>
                <span className={`injection-checklist__kind injection-checklist__kind--${inj.injectionKind}`}>
                  {inj.injectionKind}
                </span>
              </label>
            ))}
          </div>
        )}

        {ioEntries.length > 0 && (
          <div className="io-list">
            {ioEntries.map((entry) => (
              <IOEditor
                key={entry.id}
                entry={entry}
                onChange={handleIOChange}
                onRemove={handleIORemove}
              />
            ))}
          </div>
        )}

        <div className="setup-section__manual-io">
          <label className="setup-section__sublabel">
            Additional IOs (one per line)
            <span className="setup-section__sublabel-hint">
              IOs not derived from an FRT injection
            </span>
          </label>
          <textarea
            className="setup-textarea"
            placeholder={"Implement cross-functional review process\nEstablish feedback loop with front-line staff\n..."}
            value={manualIOText}
            onChange={(e) => setManualIOText(e.target.value)}
            rows={4}
          />
          {manualIOLines.length > 0 && (
            <p className="setup-section__count">
              {manualIOLines.length} IO{manualIOLines.length === 1 ? '' : 's'} entered
            </p>
          )}
        </div>
      </section>

      {/* --- Section 3: Obstacles --- */}
      <section className="setup-section">
        <h2>Obstacles</h2>
        <p className="setup-section__hint">
          What currently exists in reality that prevents achieving the goal or these IOs?
          State as current conditions ("X exists", "Y is true") — one per line.
        </p>
        <textarea
          className="setup-textarea"
          placeholder={"Current approval process takes 6+ weeks\nTeams operate in silos with no shared metrics\nLegacy system cannot support real-time data\n..."}
          value={obstaclesText}
          onChange={(e) => setObstaclesText(e.target.value)}
          rows={6}
        />
        {obstacleLines.length > 0 && (
          <p className="setup-section__count">
            {obstacleLines.length} obstacle{obstacleLines.length === 1 ? '' : 's'} entered
          </p>
        )}
      </section>

      {/* --- Start Building --- */}
      <div className="setup-actions">
        <button
          className="btn btn--primary btn--large"
          onClick={handleStartBuilding}
          disabled={!canStart}
        >
          Start Building
        </button>
        {!canStart && (
          <p className="setup-actions__hint">
            {!hasGoal && 'Enter a goal statement. '}
            {hasGoal && !hasIO && !hasObstacle && 'Add at least one obstacle or intermediate objective.'}
          </p>
        )}
      </div>
    </div>
  );
}
