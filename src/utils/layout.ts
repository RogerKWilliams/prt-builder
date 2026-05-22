import type { PRTNode, PRTEdge } from '../types/prt.ts';

// --- Layout constants ---

export const ROW_HEIGHT = 120;
export const IO_X = 400;
export const OBSTACLE_X = 100;
export const NODE_WIDTH = 240;
export const NODE_HEIGHT = 80;
export const OBJECTIVE_Y = 60;

const OBSTACLE_SPACING = NODE_HEIGHT + 20; // 100px between top edges of stacked obstacles
const STAGING_GAP = 80;
const STAGING_X_START = 80;
const STAGING_COL_GAP = NODE_WIDTH + 40; // 280px
const STAGING_ROW_HEIGHT = NODE_HEIGHT + 120; // 200px

export interface LayoutResult {
  positions: Map<string, { x: number; y: number }>;
}

/**
 * Compute PRT-specific paired layout.
 *
 * - Objective at top center (IO_X, OBJECTIVE_Y).
 * - IOs form a vertical spine below the objective, ordered so the IO
 *   closest to the objective (last implemented) appears at the top.
 * - Obstacles sit to the left of their paired IO at the same Y.
 * - IOs with multiple obstacles: obstacles stack vertically, IO vertically
 *   centred relative to the group.
 * - Unpaired obstacles and disconnected entity nodes go to a staging grid
 *   below the main tree.
 * - Entity nodes connected to a spine node are positioned to the right of
 *   their connected neighbour.
 * - Nodes with manuallyPositioned === true keep their current position.
 */
export function computeLayout(nodes: PRTNode[], edges: PRTEdge[]): LayoutResult {
  const positions = new Map<string, { x: number; y: number }>();

  if (nodes.length === 0) return { positions };

  // --- Preserve manually positioned nodes ---
  const autoNodes = nodes.filter((n) => !n.manuallyPositioned);
  const manualNodes = nodes.filter((n) => n.manuallyPositioned);
  for (const n of manualNodes) {
    positions.set(n.id, { x: n.position.x, y: n.position.y });
  }

  if (autoNodes.length === 0) return { positions };

  const autoNodeIds = new Set(autoNodes.map((n) => n.id));

  // Partition by type
  const objective = autoNodes.find((n) => n.type === 'objective');
  const ios = autoNodes.filter((n) => n.type === 'intermediate-objective');
  const obstacles = autoNodes.filter((n) => n.type === 'obstacle');
  const entities = autoNodes.filter((n) => n.type === 'entity');

  // --- Step 1: Topological sort of IOs ---
  // Edge semantics: IO → IO means "achieve source before target".
  // Kahn's algorithm produces prerequisites first (bottommost visually).
  // We reverse at the end so the IO closest to the objective appears at top.

  const ioIds = new Set(ios.map((n) => n.id));
  // Include ALL objective nodes (even manually positioned) for sequencing
  const objectiveIds = new Set(
    nodes.filter((n) => n.type === 'objective').map((n) => n.id)
  );

  // Edges relevant to IO sequencing: IO→IO and IO→Objective
  const seqEdges = edges.filter(
    (e) => ioIds.has(e.source) && (ioIds.has(e.target) || objectiveIds.has(e.target))
  );

  const inDegree = new Map<string, number>();
  for (const io of ios) inDegree.set(io.id, 0);

  const adjacency = new Map<string, string[]>();
  for (const e of seqEdges) {
    if (ioIds.has(e.target)) {
      inDegree.set(e.target, (inDegree.get(e.target) ?? 0) + 1);
      const list = adjacency.get(e.source) ?? [];
      list.push(e.target);
      adjacency.set(e.source, list);
    }
  }

  // Kahn's BFS
  const queue: string[] = [];
  for (const [id, deg] of inDegree) {
    if (deg === 0) queue.push(id);
  }

  const topoOrder: string[] = [];
  while (queue.length > 0) {
    const current = queue.shift()!;
    topoOrder.push(current);
    for (const neighbor of adjacency.get(current) ?? []) {
      const newDeg = (inDegree.get(neighbor) ?? 0) - 1;
      inDegree.set(neighbor, newDeg);
      if (newDeg === 0) queue.push(neighbor);
    }
  }

  // Append IOs not reached by topo sort (cycles / disconnected)
  const topoSet = new Set(topoOrder);
  for (const io of ios) {
    if (!topoSet.has(io.id)) topoOrder.push(io.id);
  }

  // Reverse so objective-adjacent IOs appear at top
  const visualIOOrder = [...topoOrder].reverse();

  // --- Step 2: Pair obstacles with IOs ---
  // Obstacle → IO edges (both source and target must be auto-nodes)
  const obstacleIds = new Set(obstacles.map((n) => n.id));
  const obstacleIOEdges = edges.filter(
    (e) => obstacleIds.has(e.source) && ioIds.has(e.target) && autoNodeIds.has(e.source)
  );

  // For each obstacle, collect candidate IOs
  const obstacleCandidateIOs = new Map<string, string[]>();
  for (const e of obstacleIOEdges) {
    const list = obstacleCandidateIOs.get(e.source) ?? [];
    list.push(e.target);
    obstacleCandidateIOs.set(e.source, list);
  }

  // IO visual priority: lower visual index = closer to objective = preferred pairing
  const ioVisualIndex = new Map<string, number>();
  for (let i = 0; i < visualIOOrder.length; i++) {
    ioVisualIndex.set(visualIOOrder[i], i);
  }

  // Pair each obstacle with the IO that appears earliest (closest to objective)
  const pairedObstacleToIO = new Map<string, string>();
  const ioToObstacles = new Map<string, string[]>();

  for (const [obstacleId, ioList] of obstacleCandidateIOs) {
    let bestIO = ioList[0];
    let bestIdx = ioVisualIndex.get(ioList[0]) ?? Infinity;
    for (const ioId of ioList) {
      const idx = ioVisualIndex.get(ioId) ?? Infinity;
      if (idx < bestIdx) {
        bestIdx = idx;
        bestIO = ioId;
      }
    }
    pairedObstacleToIO.set(obstacleId, bestIO);
    const list = ioToObstacles.get(bestIO) ?? [];
    list.push(obstacleId);
    ioToObstacles.set(bestIO, list);
  }

  // --- Step 3: Position paired rows ---
  if (objective) {
    positions.set(objective.id, { x: IO_X, y: OBJECTIVE_Y });
  }

  let currentY = OBJECTIVE_Y + ROW_HEIGHT;

  for (const ioId of visualIOOrder) {
    const pairedObstacles = ioToObstacles.get(ioId) ?? [];

    if (pairedObstacles.length <= 1) {
      // Simple row: IO (and optional single obstacle) at currentY
      positions.set(ioId, { x: IO_X, y: currentY });
      if (pairedObstacles.length === 1) {
        positions.set(pairedObstacles[0], { x: OBSTACLE_X, y: currentY });
      }
      currentY += ROW_HEIGHT;
    } else {
      // Stack obstacles vertically; vertically centre IO relative to group
      const groupHeight = (pairedObstacles.length - 1) * OBSTACLE_SPACING + NODE_HEIGHT;
      const ioY = currentY + Math.round((groupHeight - NODE_HEIGHT) / 2);
      positions.set(ioId, { x: IO_X, y: ioY });
      for (let j = 0; j < pairedObstacles.length; j++) {
        positions.set(pairedObstacles[j], {
          x: OBSTACLE_X,
          y: currentY + j * OBSTACLE_SPACING,
        });
      }
      // Advance past the obstacle group plus the same trailing gap as a single row
      currentY += groupHeight + (ROW_HEIGHT - NODE_HEIGHT);
    }
  }

  // --- Step 4: Entity nodes ---
  const spineNodeIds = new Set<string>([
    ...(objective ? [objective.id] : []),
    ...visualIOOrder,
    ...[...pairedObstacleToIO.keys()],
  ]);

  const stagingNodes: PRTNode[] = [];

  for (const entity of entities) {
    let connectedSpineId: string | null = null;
    for (const e of edges) {
      if (e.source === entity.id && spineNodeIds.has(e.target)) {
        connectedSpineId = e.target;
        break;
      }
      if (e.target === entity.id && spineNodeIds.has(e.source)) {
        connectedSpineId = e.source;
        break;
      }
    }
    if (connectedSpineId && positions.has(connectedSpineId)) {
      const sp = positions.get(connectedSpineId)!;
      positions.set(entity.id, { x: sp.x + NODE_WIDTH + 20, y: sp.y });
    } else {
      stagingNodes.push(entity);
    }
  }

  // Unpaired obstacles go to staging
  for (const obs of obstacles) {
    if (!pairedObstacleToIO.has(obs.id)) {
      stagingNodes.push(obs);
    }
  }

  // --- Staging area ---
  if (stagingNodes.length > 0) {
    let maxY = 0;
    for (const pos of positions.values()) {
      if (pos.y + NODE_HEIGHT > maxY) maxY = pos.y + NODE_HEIGHT;
    }
    const stagingBaseY = positions.size > 0 ? maxY + STAGING_GAP : OBJECTIVE_Y + STAGING_GAP;

    const aspectRatio = 16 / 9;
    const cols = Math.max(
      1,
      Math.round(
        Math.sqrt((stagingNodes.length * aspectRatio * STAGING_ROW_HEIGHT) / STAGING_COL_GAP)
      )
    );

    for (let i = 0; i < stagingNodes.length; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      positions.set(stagingNodes[i].id, {
        x: STAGING_X_START + col * STAGING_COL_GAP,
        y: stagingBaseY + row * STAGING_ROW_HEIGHT,
      });
    }
  }

  return { positions };
}
