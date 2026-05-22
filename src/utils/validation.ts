import type { PRTEdge, PRTTree } from '../types/prt.ts';

export type FlagCategory = 'structural' | 'completeness';

export type ValidationFlag = {
  id: string;
  category: FlagCategory;
  message: string;
  targetId?: string;
};

export type ValidationStats = {
  objectiveCount: number;
  ioCount: number;
  obstacleCount: number;
  entityCount: number;
  totalNodes: number;
  edgeCount: number;
  obstaclesAddressed: number;
  iosConnectedToObjective: number;
  iosWithNotes: number;
};

export type ValidationResult = {
  flags: ValidationFlag[];
  stats: ValidationStats;
};

function truncate(text: string, maxLen = 40): string {
  if (text.length <= maxLen) return text;
  return text.slice(0, maxLen - 1).trimEnd() + '\u2026';
}

function buildAdjacency(edges: PRTEdge[]): Map<string, string[]> {
  const adj = new Map<string, string[]>();
  for (const e of edges) {
    const targets = adj.get(e.source) ?? [];
    targets.push(e.target);
    adj.set(e.source, targets);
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
    for (const next of adj.get(current) ?? []) {
      if (!visited.has(next)) queue.push(next);
    }
  }
  return false;
}

export function validateTree(tree: PRTTree): ValidationResult {
  const { nodes, edges } = tree;
  const flags: ValidationFlag[] = [];

  const objective = nodes.find((n) => n.type === 'objective') ?? null;
  const ios = nodes.filter((n) => n.type === 'intermediate-objective');
  const obstacles = nodes.filter((n) => n.type === 'obstacle');

  // --- Structural: objective missing ---
  if (!objective) {
    flags.push({
      id: 'objective-missing',
      category: 'structural',
      message: 'No objective node defined',
    });
  }

  // Build forward adjacency
  const adj = buildAdjacency(edges);

  // Connected node IDs (any edge touches them)
  const connectedIds = new Set<string>();
  for (const e of edges) {
    connectedIds.add(e.source);
    connectedIds.add(e.target);
  }

  const ioIds = new Set(ios.map((n) => n.id));

  // --- Completeness: unresolved obstacles (no edge to any IO) ---
  for (const obs of obstacles) {
    const hasIOEdge = edges.some((e) => e.source === obs.id && ioIds.has(e.target));
    if (!hasIOEdge) {
      flags.push({
        id: `unresolved-obstacle-${obs.id}`,
        category: 'completeness',
        message: `"${truncate(obs.text)}" is not linked to any IO`,
        targetId: obs.id,
      });
    }
  }

  // --- Completeness: orphaned IOs (no path to objective) ---
  if (objective) {
    for (const io of ios) {
      if (!isReachable(io.id, objective.id, adj)) {
        flags.push({
          id: `orphaned-io-${io.id}`,
          category: 'completeness',
          message: `"${truncate(io.text)}" has no path to the objective`,
          targetId: io.id,
        });
      }
    }
  }

  // --- Completeness: IO without obstacle (advisory) ---
  for (const io of ios) {
    const hasObstacleEdge = edges.some(
      (e) => e.target === io.id && nodes.find((n) => n.id === e.source)?.type === 'obstacle'
    );
    if (!hasObstacleEdge) {
      flags.push({
        id: `io-without-obstacle-${io.id}`,
        category: 'completeness',
        message: `"${truncate(io.text)}" has no obstacles linked to it`,
        targetId: io.id,
      });
    }
  }

  // --- Structural: disconnected nodes (no edges at all) ---
  for (const node of nodes) {
    if (!connectedIds.has(node.id)) {
      flags.push({
        id: `disconnected-${node.id}`,
        category: 'structural',
        message: `"${truncate(node.text)}" is not connected to anything`,
        targetId: node.id,
      });
    }
  }

  // --- Stats ---
  const obstaclesAddressed = obstacles.filter((obs) =>
    edges.some((e) => e.source === obs.id && ioIds.has(e.target))
  ).length;

  const iosConnectedToObjective = objective
    ? ios.filter((io) => isReachable(io.id, objective.id, adj)).length
    : 0;

  const iosWithNotes = ios.filter((io) => (io.notes ?? '').trim().length > 0).length;

  const stats: ValidationStats = {
    objectiveCount: nodes.filter((n) => n.type === 'objective').length,
    ioCount: ios.length,
    obstacleCount: obstacles.length,
    entityCount: nodes.filter((n) => n.type === 'entity').length,
    totalNodes: nodes.length,
    edgeCount: edges.length,
    obstaclesAddressed,
    iosConnectedToObjective,
    iosWithNotes,
  };

  return { flags, stats };
}
