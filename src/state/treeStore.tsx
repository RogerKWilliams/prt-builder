import { createContext, useContext, useReducer, useEffect, useRef, useState, useCallback } from 'react';
import type { ReactNode } from 'react';
import { v4 as uuidv4 } from 'uuid';
import type { PRTTree, PRTNode, PRTEdge, PRTNodeType } from '../types/prt.ts';
import { validatePRTTree } from '../utils/importJson.ts';

// --- Actions ---

export type TreeAction =
  | { type: 'CREATE_TREE'; payload: { title: string; goal: string; successCriteria?: string } }
  | { type: 'SET_TREE'; payload: { tree: PRTTree } }
  | { type: 'UPDATE_META'; payload: { title?: string; goal?: string; successCriteria?: string } }
  | { type: 'ADD_NODE'; payload: { nodeType: PRTNodeType; text: string; position?: { x: number; y: number }; successCriteria?: string; notes?: string; sourceInjectionText?: string } }
  | { type: 'REMOVE_NODE'; payload: { nodeId: string } }
  | { type: 'UPDATE_NODE'; payload: { nodeId: string; updates: Partial<Pick<PRTNode, 'text' | 'type' | 'position' | 'manuallyPositioned' | 'successCriteria' | 'notes' | 'sourceInjectionText'>> } }
  | { type: 'BATCH_ADD_NODES'; payload: { nodes: Array<{ type: PRTNodeType; text: string; successCriteria?: string; notes?: string; sourceInjectionText?: string }> } }
  | { type: 'ADD_EDGE'; payload: { source: string; target: string; sourceHandle?: string | null; targetHandle?: string | null } }
  | { type: 'REMOVE_EDGE'; payload: { edgeId: string } }
  | { type: 'UPDATE_EDGE'; payload: { edgeId: string; updates: Partial<Pick<PRTEdge, 'source' | 'target' | 'sourceHandle' | 'targetHandle'>> } }
  | { type: 'RESET_MANUAL_POSITIONS' };

// --- Reducer ---

export function treeReducer(state: PRTTree | null, action: TreeAction): PRTTree | null {
  switch (action.type) {
    case 'CREATE_TREE': {
      const now = new Date().toISOString();
      return {
        schemaVersion: 1,
        id: uuidv4(),
        title: action.payload.title,
        goal: action.payload.goal,
        successCriteria: action.payload.successCriteria ?? '',
        nodes: [],
        edges: [],
        createdAt: now,
        updatedAt: now,
      };
    }

    case 'SET_TREE':
      return action.payload.tree;

    case 'UPDATE_META': {
      if (!state) return state;
      return {
        ...state,
        ...(action.payload.title !== undefined && { title: action.payload.title }),
        ...(action.payload.goal !== undefined && { goal: action.payload.goal }),
        ...(action.payload.successCriteria !== undefined && { successCriteria: action.payload.successCriteria }),
        updatedAt: new Date().toISOString(),
      };
    }

    case 'ADD_NODE': {
      if (!state) return state;
      const newNode: PRTNode = {
        id: uuidv4(),
        type: action.payload.nodeType,
        text: action.payload.text,
        position: action.payload.position ?? { x: 0, y: 0 },
        ...(action.payload.successCriteria !== undefined && { successCriteria: action.payload.successCriteria }),
        ...(action.payload.notes !== undefined && { notes: action.payload.notes }),
        ...(action.payload.sourceInjectionText !== undefined && { sourceInjectionText: action.payload.sourceInjectionText }),
      };
      return {
        ...state,
        nodes: [...state.nodes, newNode],
        updatedAt: new Date().toISOString(),
      };
    }

    case 'BATCH_ADD_NODES': {
      if (!state) return state;
      const newNodes: PRTNode[] = action.payload.nodes.map((n, i) => ({
        id: uuidv4(),
        type: n.type,
        text: n.text,
        position: { x: (i % 3) * 300, y: Math.floor(i / 3) * 180 },
        ...(n.successCriteria !== undefined && { successCriteria: n.successCriteria }),
        ...(n.notes !== undefined && { notes: n.notes }),
        ...(n.sourceInjectionText !== undefined && { sourceInjectionText: n.sourceInjectionText }),
      }));
      return {
        ...state,
        nodes: [...state.nodes, ...newNodes],
        updatedAt: new Date().toISOString(),
      };
    }

    case 'REMOVE_NODE': {
      if (!state) return state;
      const { nodeId } = action.payload;
      return {
        ...state,
        nodes: state.nodes.filter((n) => n.id !== nodeId),
        edges: state.edges.filter((e) => e.source !== nodeId && e.target !== nodeId),
        updatedAt: new Date().toISOString(),
      };
    }

    case 'UPDATE_NODE': {
      if (!state) return state;
      const updatedNodes = state.nodes.map((n) =>
        n.id === action.payload.nodeId ? { ...n, ...action.payload.updates } : n
      );
      // If the updated node is an objective, sync goal/successCriteria to tree level
      const updatedNode = updatedNodes.find((n) => n.id === action.payload.nodeId);
      const isObjectiveSync =
        updatedNode?.type === 'objective' &&
        ('text' in action.payload.updates || 'successCriteria' in action.payload.updates);
      return {
        ...state,
        nodes: updatedNodes,
        ...(isObjectiveSync && {
          goal: updatedNode.text,
          successCriteria: updatedNode.successCriteria ?? state.successCriteria,
        }),
        updatedAt: new Date().toISOString(),
      };
    }

    case 'ADD_EDGE': {
      if (!state) return state;
      const { source, target, sourceHandle, targetHandle } = action.payload;
      // Reject self-loops
      if (source === target) return state;
      // Reject duplicates
      const duplicate = state.edges.some((e) => e.source === source && e.target === target);
      if (duplicate) return state;
      const newEdge: PRTEdge = {
        id: uuidv4(),
        source,
        target,
        ...(sourceHandle != null && { sourceHandle }),
        ...(targetHandle != null && { targetHandle }),
      };
      return {
        ...state,
        edges: [...state.edges, newEdge],
        updatedAt: new Date().toISOString(),
      };
    }

    case 'REMOVE_EDGE': {
      if (!state) return state;
      return {
        ...state,
        edges: state.edges.filter((e) => e.id !== action.payload.edgeId),
        updatedAt: new Date().toISOString(),
      };
    }

    case 'UPDATE_EDGE': {
      if (!state) return state;
      return {
        ...state,
        edges: state.edges.map((e) =>
          e.id === action.payload.edgeId ? { ...e, ...action.payload.updates } : e
        ),
        updatedAt: new Date().toISOString(),
      };
    }

    case 'RESET_MANUAL_POSITIONS': {
      if (!state) return state;
      return {
        ...state,
        nodes: state.nodes.map((n) => ({ ...n, manuallyPositioned: false })),
        updatedAt: new Date().toISOString(),
      };
    }

    default:
      return state;
  }
}

// --- Persistence helpers ---

const STORAGE_KEY = 'prt-builder-tree';
const TIMESTAMP_KEY = 'prt-builder-last-saved';

export function saveToLocalStorage(tree: PRTTree): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tree));
  localStorage.setItem(TIMESTAMP_KEY, new Date().toISOString());
}

function loadFromLocalStorage(): PRTTree | null {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!validatePRTTree(parsed)) return null;
    return { ...parsed, schemaVersion: 1 } as PRTTree;
  } catch {
    return null;
  }
}

function getLastSavedTimestamp(): string | null {
  return localStorage.getItem(TIMESTAMP_KEY);
}

function clearLocalStorage(): void {
  localStorage.removeItem(STORAGE_KEY);
  localStorage.removeItem(TIMESTAMP_KEY);
}

function debounce<T extends (...args: Parameters<T>) => void>(
  fn: T,
  ms: number,
): [(...args: Parameters<T>) => void, () => void] {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const debounced = (...args: Parameters<T>) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
  const cancel = () => {
    if (timer) clearTimeout(timer);
  };
  return [debounced, cancel];
}

// --- Context ---

type TreeContextValue = {
  state: PRTTree | null;
  dispatch: React.Dispatch<TreeAction>;
  lastSaved: string | null;
};

const TreeContext = createContext<TreeContextValue | null>(null);

interface TreeProviderProps {
  children: ReactNode;
}

function getInitialState(): PRTTree | null {
  return loadFromLocalStorage();
}

export function TreeProvider({ children }: TreeProviderProps) {
  const [state, dispatch] = useReducer(treeReducer, null, getInitialState);
  const [lastSaved, setLastSaved] = useState<string | null>(getLastSavedTimestamp);

  const debouncedSaveRef = useRef<ReturnType<typeof debounce<(tree: PRTTree) => void>> | null>(null);
  if (!debouncedSaveRef.current) {
    debouncedSaveRef.current = debounce((tree: PRTTree) => {
      saveToLocalStorage(tree);
      setLastSaved(new Date().toISOString());
    }, 2000);
  }

  useEffect(() => {
    if (state) {
      debouncedSaveRef.current![0](state);
    }
    return () => {
      debouncedSaveRef.current![1]();
    };
  }, [state]);

  const wrappedDispatch = useCallback<React.Dispatch<TreeAction>>((action) => {
    if (action.type === 'CREATE_TREE') {
      clearLocalStorage();
      setLastSaved(null);
    }
    dispatch(action);
  }, []);

  return (
    <TreeContext.Provider value={{ state, dispatch: wrappedDispatch, lastSaved }}>
      {children}
    </TreeContext.Provider>
  );
}

export function useTreeStore(): TreeContextValue {
  const ctx = useContext(TreeContext);
  if (!ctx) {
    throw new Error('useTreeStore must be used within a TreeProvider');
  }
  return ctx;
}
