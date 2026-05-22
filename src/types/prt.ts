export type PRTNodeType = 'objective' | 'intermediate-objective' | 'obstacle' | 'entity';

export type PRTNode = {
  id: string;
  type: PRTNodeType;
  text: string;
  position: { x: number; y: number };
  manuallyPositioned?: boolean;
  // objective only
  successCriteria?: string;
  // intermediate-objective only
  notes?: string;
  sourceInjectionText?: string;
};

export type PRTEdge = {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string | null;
  targetHandle?: string | null;
};

export type PRTTree = {
  schemaVersion: 1;
  id: string;
  title: string;
  goal: string;
  successCriteria: string;
  nodes: PRTNode[];
  edges: PRTEdge[];
  createdAt: string;
  updatedAt: string;
};
