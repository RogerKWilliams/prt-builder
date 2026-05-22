import { describe, it, expect } from 'vitest';
import {
  computeLayout,
  IO_X,
  OBSTACLE_X,
  OBJECTIVE_Y,
  ROW_HEIGHT,
  NODE_WIDTH,
  NODE_HEIGHT,
} from './layout.ts';
import type { PRTNode, PRTEdge } from '../types/prt.ts';

// --- Helpers ---

function node(id: string, type: PRTNode['type'], overrides?: Partial<PRTNode>): PRTNode {
  return {
    id,
    type,
    text: id,
    position: { x: 0, y: 0 },
    ...overrides,
  };
}

function edge(id: string, source: string, target: string): PRTEdge {
  return { id, source, target };
}

// --- Tests ---

describe('computeLayout', () => {
  it('returns empty positions for empty input', () => {
    const { positions } = computeLayout([], []);
    expect(positions.size).toBe(0);
  });

  it('places a single objective at top centre', () => {
    const nodes = [node('obj', 'objective')];
    const { positions } = computeLayout(nodes, []);

    expect(positions.size).toBe(1);
    const pos = positions.get('obj')!;
    expect(pos.x).toBe(IO_X);
    expect(pos.y).toBe(OBJECTIVE_Y);
  });

  it('places objective + 3 sequenced IOs in a vertical spine', () => {
    // Edges: IO1 → IO2 → IO3 → Objective (IO1 done first, IO3 last)
    const nodes = [
      node('obj', 'objective'),
      node('io1', 'intermediate-objective'),
      node('io2', 'intermediate-objective'),
      node('io3', 'intermediate-objective'),
    ];
    const edges = [
      edge('e1', 'io1', 'io2'),
      edge('e2', 'io2', 'io3'),
      edge('e3', 'io3', 'obj'),
    ];

    const { positions } = computeLayout(nodes, edges);

    const objY = positions.get('obj')!.y;
    const io3Y = positions.get('io3')!.y; // closest to objective → top of spine
    const io2Y = positions.get('io2')!.y;
    const io1Y = positions.get('io1')!.y; // farthest from objective → bottom

    // Objective at top
    expect(objY).toBe(OBJECTIVE_Y);

    // IOs form a strict downward spine below the objective
    expect(io3Y).toBeGreaterThan(objY);
    expect(io2Y).toBeGreaterThan(io3Y);
    expect(io1Y).toBeGreaterThan(io2Y);

    // All IOs share the same x as the objective
    for (const ioId of ['io1', 'io2', 'io3']) {
      expect(positions.get(ioId)!.x).toBe(IO_X);
    }

    // Rows are spaced by ROW_HEIGHT
    expect(io3Y).toBe(OBJECTIVE_Y + ROW_HEIGHT);
    expect(io2Y).toBe(OBJECTIVE_Y + ROW_HEIGHT * 2);
    expect(io1Y).toBe(OBJECTIVE_Y + ROW_HEIGHT * 3);
  });

  it('places a paired obstacle to the left of its IO at the same Y', () => {
    const nodes = [
      node('obj', 'objective'),
      node('io1', 'intermediate-objective'),
      node('obs1', 'obstacle'),
    ];
    const edges = [
      edge('e1', 'io1', 'obj'),   // IO→Objective
      edge('e2', 'obs1', 'io1'), // Obstacle→IO
    ];

    const { positions } = computeLayout(nodes, edges);

    const ioPos = positions.get('io1')!;
    const obsPos = positions.get('obs1')!;

    // Same Y
    expect(obsPos.y).toBe(ioPos.y);

    // Obstacle to the left of IO
    expect(obsPos.x).toBe(OBSTACLE_X);
    expect(ioPos.x).toBe(IO_X);
  });

  it('stacks multiple obstacles vertically and centres IO relative to the group', () => {
    const nodes = [
      node('obj', 'objective'),
      node('io1', 'intermediate-objective'),
      node('obs1', 'obstacle'),
      node('obs2', 'obstacle'),
      node('obs3', 'obstacle'),
    ];
    const edges = [
      edge('e1', 'io1', 'obj'),
      edge('e2', 'obs1', 'io1'),
      edge('e3', 'obs2', 'io1'),
      edge('e4', 'obs3', 'io1'),
    ];

    const { positions } = computeLayout(nodes, edges);

    const OBSTACLE_SPACING = NODE_HEIGHT + 20;
    const groupHeight = 2 * OBSTACLE_SPACING + NODE_HEIGHT; // 3 obstacles

    const baseRowY = OBJECTIVE_Y + ROW_HEIGHT;
    const expectedIOY = baseRowY + Math.round((groupHeight - NODE_HEIGHT) / 2);

    // IO centred relative to obstacle group
    expect(positions.get('io1')!.y).toBe(expectedIOY);

    // Obstacles at correct stacked positions
    const obsYs = ['obs1', 'obs2', 'obs3'].map((id) => positions.get(id)!.y);
    expect(obsYs[0]).toBe(baseRowY);
    expect(obsYs[1]).toBe(baseRowY + OBSTACLE_SPACING);
    expect(obsYs[2]).toBe(baseRowY + 2 * OBSTACLE_SPACING);

    // All obstacles at OBSTACLE_X
    for (const id of ['obs1', 'obs2', 'obs3']) {
      expect(positions.get(id)!.x).toBe(OBSTACLE_X);
    }
  });

  it('places unpaired obstacles in staging area below the tree', () => {
    const nodes = [
      node('obj', 'objective'),
      node('io1', 'intermediate-objective'),
      node('unpaired', 'obstacle'),
    ];
    const edges = [
      edge('e1', 'io1', 'obj'),
      // unpaired has no edge to any IO
    ];

    const { positions } = computeLayout(nodes, edges);

    const ioY = positions.get('io1')!.y;
    const unpairedY = positions.get('unpaired')!.y;

    // Staging area is below the tree
    expect(unpairedY).toBeGreaterThan(ioY);
  });

  it('preserves manually positioned nodes and does not reposition them', () => {
    const nodes = [
      node('obj', 'objective', { manuallyPositioned: true, position: { x: 999, y: 888 } }),
      node('io1', 'intermediate-objective'),
    ];
    const edges = [edge('e1', 'io1', 'obj')];

    const { positions } = computeLayout(nodes, edges);

    // Manual node keeps its exact position
    expect(positions.get('obj')).toEqual({ x: 999, y: 888 });

    // Auto node gets a computed position
    expect(positions.has('io1')).toBe(true);
    expect(positions.get('io1')).not.toEqual({ x: 0, y: 0 });
  });

  it('handles mixed: some IOs with obstacles, some without', () => {
    const nodes = [
      node('obj', 'objective'),
      node('io1', 'intermediate-objective'),
      node('io2', 'intermediate-objective'),
      node('obs1', 'obstacle'),
    ];
    const edges = [
      edge('e1', 'io1', 'io2'),
      edge('e2', 'io2', 'obj'),
      edge('e3', 'obs1', 'io2'), // only io2 has an obstacle
    ];

    const { positions } = computeLayout(nodes, edges);

    // io2 is closer to objective → appears above io1
    expect(positions.get('io2')!.y).toBeLessThan(positions.get('io1')!.y);

    // obs1 paired with io2 at same Y
    expect(positions.get('obs1')!.y).toBe(positions.get('io2')!.y);

    // io1 has no obstacle, no obstacle position beside it
    expect(positions.get('io1')!.x).toBe(IO_X);
  });

  it('places disconnected entity nodes in staging area', () => {
    const nodes = [
      node('obj', 'objective'),
      node('io1', 'intermediate-objective'),
      node('entity1', 'entity'),
    ];
    const edges = [edge('e1', 'io1', 'obj')];
    // entity1 is disconnected from spine

    const { positions } = computeLayout(nodes, edges);

    const ioY = positions.get('io1')!.y;
    const entityY = positions.get('entity1')!.y;

    expect(entityY).toBeGreaterThan(ioY);
  });

  it('places entity connected to spine node to the right of its neighbour', () => {
    const nodes = [
      node('obj', 'objective'),
      node('io1', 'intermediate-objective'),
      node('entity1', 'entity'),
    ];
    const edges = [
      edge('e1', 'io1', 'obj'),
      edge('e2', 'entity1', 'io1'), // entity connected to spine node
    ];

    const { positions } = computeLayout(nodes, edges);

    const ioPos = positions.get('io1')!;
    const entityPos = positions.get('entity1')!;

    // Entity placed at same Y as its spine neighbour
    expect(entityPos.y).toBe(ioPos.y);
    // Entity placed to the right of the IO
    expect(entityPos.x).toBe(ioPos.x + NODE_WIDTH + 20);
  });

  it('handles obstacle connected to multiple IOs — pairs with closest to objective', () => {
    // io1 → io2 → obj; obs1 → io1 AND obs1 → io2
    // io2 is closer to objective; obs1 should pair with io2
    const nodes = [
      node('obj', 'objective'),
      node('io1', 'intermediate-objective'),
      node('io2', 'intermediate-objective'),
      node('obs1', 'obstacle'),
    ];
    const edges = [
      edge('e1', 'io1', 'io2'),
      edge('e2', 'io2', 'obj'),
      edge('e3', 'obs1', 'io1'),
      edge('e4', 'obs1', 'io2'),
    ];

    const { positions } = computeLayout(nodes, edges);

    // obs1 should be paired with io2 (closer to objective)
    const io2Y = positions.get('io2')!.y;
    const obsY = positions.get('obs1')!.y;
    expect(obsY).toBe(io2Y);
  });

  it('handles all-disconnected nodes (no edges) by placing them all in staging', () => {
    const nodes = [
      node('obs1', 'obstacle'),
      node('obs2', 'obstacle'),
      node('entity1', 'entity'),
    ];
    const { positions } = computeLayout(nodes, []);

    expect(positions.size).toBe(3);
    for (const pos of positions.values()) {
      expect(pos.x).toBeGreaterThanOrEqual(0);
      expect(pos.y).toBeGreaterThanOrEqual(0);
    }
  });
});
