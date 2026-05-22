import { useState, useEffect, useCallback } from 'react';
import { TreeProvider, useTreeStore, saveToLocalStorage } from '../state/treeStore.tsx';
import { SetupPanel } from './SetupPanel.tsx';
import { Canvas } from './Canvas.tsx';
import { Sidebar } from './Sidebar.tsx';
import { FileControls } from './FileControls.tsx';
import { NodeDetailPanel } from './NodeDetailPanel.tsx';
import { ValidationPanel } from './ValidationPanel.tsx';
import type { PRTTree } from '../types/prt.ts';
import '../styles/app.css';

type Phase = 'setup' | 'build';

function AppContent() {
  const { state, dispatch, lastSaved } = useTreeStore();
  const [phase, setPhase] = useState<Phase>('setup');

  // Auto-create tree on mount if none exists
  useEffect(() => {
    if (!state) {
      dispatch({ type: 'CREATE_TREE', payload: { title: 'Prerequisite Tree', goal: '', successCriteria: '' } });
    }
  }, [state, dispatch]);

  // If restored from localStorage with nodes, skip to build phase
  useEffect(() => {
    if (state && state.nodes.length > 0 && phase === 'setup') {
      setPhase('build');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSaveNow = useCallback(() => {
    if (state) saveToLocalStorage(state);
  }, [state]);

  const handleNew = useCallback(() => {
    dispatch({ type: 'CREATE_TREE', payload: { title: 'Prerequisite Tree', goal: '', successCriteria: '' } });
    setPhase('setup');
  }, [dispatch]);

  const handleImport = useCallback((tree: PRTTree) => {
    dispatch({ type: 'SET_TREE', payload: { tree } });
    setPhase('build');
  }, [dispatch]);

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [isDetailPanelOpen, setIsDetailPanelOpen] = useState(false);
  const [isValidationPanelOpen, setIsValidationPanelOpen] = useState(false);

  // Ctrl+S global save + Escape priority chain (capture phase)
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        handleSaveNow();
      }
      if (e.key === 'Escape' && phase === 'build') {
        if (isValidationPanelOpen) {
          setIsValidationPanelOpen(false);
          e.stopPropagation();
        }
        // detail panel + deselect handled by Canvas
      }
    };
    window.addEventListener('keydown', handler, true);
    return () => window.removeEventListener('keydown', handler, true);
  }, [handleSaveNow, phase, isValidationPanelOpen]);

  const handleNodeSelect = useCallback((nodeId: string | null) => {
    setSelectedNodeId(nodeId);
    setIsDetailPanelOpen(nodeId !== null);
  }, []);

  if (!state) return null;

  const handleTitleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    dispatch({ type: 'UPDATE_META', payload: { title: e.target.value } });
  };

  const handleStartBuilding = () => setPhase('build');
  const handleBackToSetup = () => setPhase('setup');

  if (phase === 'setup') {
    return (
      <div className="app-layout app-layout--setup">
        <div className="topbar">
          <h1 className="topbar__brand">PRT Builder</h1>
          <input
            className="topbar__input topbar__input--title"
            type="text"
            placeholder="Tree title..."
            value={state.title}
            onChange={handleTitleChange}
          />
          <FileControls
            tree={state}
            lastSaved={lastSaved}
            onImport={handleImport}
            onNew={handleNew}
            onSaveNow={handleSaveNow}
          />
        </div>
        <div className="setup-main">
          <SetupPanel onStartBuilding={handleStartBuilding} />
        </div>
      </div>
    );
  }

  // Build phase
  return (
    <div className="app-layout app-layout--build">
      <div className="topbar">
        <h1 className="topbar__brand">PRT Builder</h1>
        <input
          className="topbar__input topbar__input--title"
          type="text"
          placeholder="Tree title..."
          value={state.title}
          onChange={handleTitleChange}
        />
        <FileControls
          tree={state}
          lastSaved={lastSaved}
          onImport={handleImport}
          onNew={handleNew}
          onSaveNow={handleSaveNow}
        />
        <button
          className={`btn btn--small${isValidationPanelOpen ? ' btn--primary' : ' btn--secondary'}`}
          onClick={() => setIsValidationPanelOpen((o) => !o)}
        >
          Validate
        </button>
        <button className="btn btn--secondary btn--small" onClick={handleBackToSetup}>
          Setup
        </button>
      </div>
      <Sidebar selectedNodeId={selectedNodeId} onNodeSelect={handleNodeSelect} />
      <div className="canvas-area">
        <Canvas
          selectedNodeId={selectedNodeId}
          onNodeSelect={handleNodeSelect}
          isDetailPanelOpen={isDetailPanelOpen}
          onDetailPanelClose={() => setIsDetailPanelOpen(false)}
        />
        {isValidationPanelOpen && (
          <ValidationPanel onClose={() => setIsValidationPanelOpen(false)} />
        )}
        {isDetailPanelOpen && selectedNodeId && (
          <NodeDetailPanel
            nodeId={selectedNodeId}
            onClose={() => setIsDetailPanelOpen(false)}
          />
        )}
      </div>
    </div>
  );
}

function App() {
  return (
    <TreeProvider>
      <div className="app-shell">
        <AppContent />
        <footer className="app-disclaimer">
          Personal educational project. Not affiliated with Gartner; views are my own.{' '}
          {/* placeholder REPO_URL — fill in when GitHub repo is published */}
          <a href="<REPO_URL>" target="_blank" rel="noopener noreferrer">
            Source on GitHub →
          </a>
        </footer>
      </div>
    </TreeProvider>
  );
}

export default App;
