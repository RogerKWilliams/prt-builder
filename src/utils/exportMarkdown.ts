import type { PRTTree, PRTNode, PRTEdge } from '../types/prt.ts';

/**
 * Exports a PRTTree as a human-readable Markdown string.
 */
export function exportTreeAsMarkdown(tree: PRTTree): string {
  const lines: string[] = [];

  lines.push(...renderHeader(tree));
  lines.push(...renderIntermediateObjectives(tree));
  lines.push(...renderUnresolvedItems(tree));
  lines.push(...renderSummary(tree));

  return lines.join('\n');
}

// --- Section renderers ---

function renderHeader(tree: PRTTree): string[] {
  const lines: string[] = [];
  lines.push(`# PRT: ${tree.title}`);
  if (tree.goal) {
    lines.push(`**Goal:** ${tree.goal}`);
  }
  if (tree.successCriteria) {
    lines.push(`**Success Criteria:** ${tree.successCriteria}`);
  }
  lines.push('');
  return lines;
}

/**
 * Returns IOs in topological sequence order (prerequisites first).
 * Only considers IO→IO and IO→Objective edges.
 */
function topoSortIOs(tree: PRTTree): PRTNode[] {
  const ios = tree.nodes.filter((n) => n.type === 'intermediate-objective');
  const ioIds = new Set(ios.map((n) => n.id));
  const objectiveIds = new Set(
    tree.nodes.filter((n) => n.type === 'objective').map((n) => n.id)
  );

  // Only edges where source is IO and target is IO or Objective
  const relevantEdges = tree.edges.filter(
    (e) => ioIds.has(e.source) && (ioIds.has(e.target) || objectiveIds.has(e.target))
  );

  // Build in-degree map for IOs
  const inDegree = new Map<string, number>();
  for (const io of ios) {
    inDegree.set(io.id, 0);
  }
  for (const edge of relevantEdges) {
    if (ioIds.has(edge.target)) {
      inDegree.set(edge.target, (inDegree.get(edge.target) ?? 0) + 1);
    }
  }

  // Adjacency: source IO → target IOs (not counting edges to objective)
  const adjacency = new Map<string, string[]>();
  for (const edge of relevantEdges) {
    if (ioIds.has(edge.target)) {
      const list = adjacency.get(edge.source) ?? [];
      list.push(edge.target);
      adjacency.set(edge.source, list);
    }
  }

  // Kahn's algorithm
  const queue: string[] = [];
  for (const [id, deg] of inDegree) {
    if (deg === 0) queue.push(id);
  }

  const sorted: string[] = [];
  while (queue.length > 0) {
    const current = queue.shift()!;
    sorted.push(current);
    for (const neighbor of adjacency.get(current) ?? []) {
      const newDeg = (inDegree.get(neighbor) ?? 0) - 1;
      inDegree.set(neighbor, newDeg);
      if (newDeg === 0) queue.push(neighbor);
    }
  }

  // Any IOs not reached by topo sort (disconnected) append at end
  const sortedSet = new Set(sorted);
  for (const io of ios) {
    if (!sortedSet.has(io.id)) sorted.push(io.id);
  }

  const nodeMap = new Map(tree.nodes.map((n) => [n.id, n]));
  return sorted.map((id) => nodeMap.get(id)).filter((n): n is PRTNode => n !== undefined);
}

/**
 * Maps each IO id to the obstacles that point to it (obstacle→IO edges).
 */
function buildObstacleMap(tree: PRTTree): Map<string, PRTNode[]> {
  const obstacleIds = new Set(
    tree.nodes.filter((n) => n.type === 'obstacle').map((n) => n.id)
  );
  const ioIds = new Set(
    tree.nodes.filter((n) => n.type === 'intermediate-objective').map((n) => n.id)
  );
  const nodeMap = new Map(tree.nodes.map((n) => [n.id, n]));

  const map = new Map<string, PRTNode[]>();
  for (const edge of tree.edges) {
    if (obstacleIds.has(edge.source) && ioIds.has(edge.target)) {
      const list = map.get(edge.target) ?? [];
      const obstacle = nodeMap.get(edge.source);
      if (obstacle) list.push(obstacle);
      map.set(edge.target, list);
    }
  }
  return map;
}

function renderIntermediateObjectives(tree: PRTTree): string[] {
  const sortedIOs = topoSortIOs(tree);
  if (sortedIOs.length === 0) return [];

  const obstacleMap = buildObstacleMap(tree);

  const lines: string[] = [];
  lines.push('## Intermediate Objectives');

  for (let i = 0; i < sortedIOs.length; i++) {
    const io = sortedIOs[i];
    lines.push(`${i + 1}. **${io.text}**`);

    if (io.sourceInjectionText) {
      lines.push(`   - *Source injection:* ${io.sourceInjectionText}`);
    }

    const obstacles = obstacleMap.get(io.id) ?? [];
    for (const obs of obstacles) {
      lines.push(`   - Overcomes obstacle: ${obs.text}`);
    }

    if (io.notes) {
      lines.push(`   - *Action notes:* ${io.notes}`);
    }
  }

  lines.push('');
  return lines;
}

function renderUnresolvedItems(tree: PRTTree): string[] {
  const obstacles = tree.nodes.filter((n) => n.type === 'obstacle');
  const ios = tree.nodes.filter((n) => n.type === 'intermediate-objective');
  const ioIds = new Set(ios.map((n) => n.id));
  const objectiveIds = new Set(
    tree.nodes.filter((n) => n.type === 'objective').map((n) => n.id)
  );

  // Obstacles without any outgoing edge to an IO
  const connectedObstacleIds = new Set<string>(
    tree.edges
      .filter((e) => ioIds.has(e.target) && obstacles.some((o) => o.id === e.source))
      .map((e: PRTEdge) => e.source)
  );
  const unresolvedObstacles = obstacles.filter((o) => !connectedObstacleIds.has(o.id));

  // IOs at end of a chain that eventually reaches the objective — do reachability from each IO
  const reachesObjective = computeIOsReachingObjective(ios, tree.edges, objectiveIds);
  const disconnectedIOs = ios.filter((io) => !reachesObjective.has(io.id));

  if (unresolvedObstacles.length === 0 && disconnectedIOs.length === 0) return [];

  const lines: string[] = [];
  lines.push('## Unresolved Items');

  if (unresolvedObstacles.length > 0) {
    lines.push('### Obstacles Without IO Connections');
    for (const obs of unresolvedObstacles) {
      lines.push(`- ${obs.text}`);
    }
    lines.push('');
  }

  if (disconnectedIOs.length > 0) {
    lines.push('### IOs Not Connected to Objective');
    for (const io of disconnectedIOs) {
      lines.push(`- ${io.text}`);
    }
    lines.push('');
  }

  return lines;
}

/**
 * Returns the set of IO ids that have a path to any objective node.
 */
function computeIOsReachingObjective(
  ios: PRTNode[],
  edges: PRTEdge[],
  objectiveIds: Set<string>
): Set<string> {
  // Build reverse adjacency: target → [sources]
  // We want to know: from an IO, can we reach an objective following edges?
  // Use forward adjacency and BFS/DFS from each IO
  const adjacency = new Map<string, string[]>();
  for (const edge of edges) {
    const list = adjacency.get(edge.source) ?? [];
    list.push(edge.target);
    adjacency.set(edge.source, list);
  }

  const result = new Set<string>();

  for (const io of ios) {
    if (bfsReaches(io.id, objectiveIds, adjacency)) {
      result.add(io.id);
    }
  }

  return result;
}

function bfsReaches(
  startId: string,
  targetIds: Set<string>,
  adjacency: Map<string, string[]>
): boolean {
  const visited = new Set<string>();
  const queue = [startId];
  while (queue.length > 0) {
    const current = queue.shift()!;
    if (targetIds.has(current)) return true;
    if (visited.has(current)) continue;
    visited.add(current);
    for (const neighbor of adjacency.get(current) ?? []) {
      queue.push(neighbor);
    }
  }
  return false;
}

function renderSummary(tree: PRTTree): string[] {
  const objectives = tree.nodes.filter((n) => n.type === 'objective');
  const ios = tree.nodes.filter((n) => n.type === 'intermediate-objective');
  const obstacles = tree.nodes.filter((n) => n.type === 'obstacle');
  const entities = tree.nodes.filter((n) => n.type === 'entity');

  const ioIds = new Set(ios.map((n) => n.id));
  const objectiveIds = new Set(objectives.map((n) => n.id));

  // Obstacles connected to at least one IO
  const connectedObstacleIds = new Set<string>(
    tree.edges
      .filter((e) => ioIds.has(e.target) && obstacles.some((o) => o.id === e.source))
      .map((e: PRTEdge) => e.source)
  );

  // IOs connected to objective (reachability)
  const reachesObjective = computeIOsReachingObjective(ios, tree.edges, objectiveIds);

  const lines: string[] = [];
  lines.push('## Summary');
  lines.push(`- **Objectives:** ${objectives.length}`);
  lines.push(`- **Intermediate objectives:** ${ios.length} (${reachesObjective.size} connected to objective)`);
  lines.push(`- **Obstacles:** ${obstacles.length} (${connectedObstacleIds.size} addressed by IOs)`);
  lines.push(`- **Entities:** ${entities.length}`);
  lines.push(`- **Edges:** ${tree.edges.length}`);
  lines.push('');
  return lines;
}

/**
 * Triggers a Markdown file download.
 */
export function downloadMarkdown(tree: PRTTree): void {
  const md = exportTreeAsMarkdown(tree);
  const blob = new Blob([md], { type: 'text/markdown' });
  const url = URL.createObjectURL(blob);

  const safeName = tree.title
    .replace(/[^a-zA-Z0-9_\- ]/g, '')
    .replace(/\s+/g, '-')
    .toLowerCase();
  const timestamp = new Date().toISOString().slice(0, 10);
  const filename = `${safeName || 'prt'}-${timestamp}.md`;

  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
