import { describe, it, expect } from 'vitest';
import { treeReducer } from './treeStore.tsx';
import type { PRTTree } from '../types/prt.ts';

function makeTree(overrides?: Partial<PRTTree>): PRTTree {
  return {
    schemaVersion: 1,
    id: 'tree-1',
    title: 'Test PRT',
    goal: 'Achieve the objective',
    successCriteria: '',
    nodes: [],
    edges: [],
    createdAt: '2025-01-01T00:00:00.000Z',
    updatedAt: '2025-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('treeReducer', () => {
  // --- CREATE_TREE ---
  it('CREATE_TREE returns a new tree with given title and goal', () => {
    const result = treeReducer(null, {
      type: 'CREATE_TREE',
      payload: { title: 'My PRT', goal: 'Eliminate constraint' },
    });
    expect(result).not.toBeNull();
    expect(result!.title).toBe('My PRT');
    expect(result!.goal).toBe('Eliminate constraint');
    expect(result!.successCriteria).toBe('');
    expect(result!.nodes).toHaveLength(0);
    expect(result!.edges).toHaveLength(0);
    expect(result!.id).toBeTruthy();
    expect(result!.createdAt).toBeTruthy();
  });

  it('CREATE_TREE accepts optional successCriteria', () => {
    const result = treeReducer(null, {
      type: 'CREATE_TREE',
      payload: { title: 'My PRT', goal: 'Goal', successCriteria: 'Revenue up 20%' },
    });
    expect(result!.successCriteria).toBe('Revenue up 20%');
  });

  // --- SET_TREE ---
  it('SET_TREE replaces state with the provided tree', () => {
    const tree = makeTree({ title: 'Original' });
    const replacement = makeTree({ id: 'tree-2', title: 'Imported' });
    const result = treeReducer(tree, { type: 'SET_TREE', payload: { tree: replacement } });
    expect(result!.id).toBe('tree-2');
    expect(result!.title).toBe('Imported');
  });

  it('SET_TREE works from null state', () => {
    const tree = makeTree();
    const result = treeReducer(null, { type: 'SET_TREE', payload: { tree } });
    expect(result!.id).toBe('tree-1');
  });

  // --- UPDATE_META ---
  it('UPDATE_META updates title', () => {
    const tree = makeTree({ title: 'Old Title' });
    const result = treeReducer(tree, {
      type: 'UPDATE_META',
      payload: { title: 'New Title' },
    });
    expect(result!.title).toBe('New Title');
    expect(result!.goal).toBe('Achieve the objective'); // unchanged
    expect(result!.updatedAt).not.toBe(tree.updatedAt);
  });

  it('UPDATE_META updates goal', () => {
    const tree = makeTree({ goal: 'Old goal' });
    const result = treeReducer(tree, {
      type: 'UPDATE_META',
      payload: { goal: 'New goal' },
    });
    expect(result!.goal).toBe('New goal');
    expect(result!.title).toBe('Test PRT'); // unchanged
  });

  it('UPDATE_META updates successCriteria', () => {
    const tree = makeTree();
    const result = treeReducer(tree, {
      type: 'UPDATE_META',
      payload: { successCriteria: 'NPS > 50' },
    });
    expect(result!.successCriteria).toBe('NPS > 50');
  });

  it('UPDATE_META on null state returns null', () => {
    const result = treeReducer(null, {
      type: 'UPDATE_META',
      payload: { title: 'Anything' },
    });
    expect(result).toBeNull();
  });

  // --- ADD_NODE ---
  it('ADD_NODE adds an objective node', () => {
    const tree = makeTree();
    const result = treeReducer(tree, {
      type: 'ADD_NODE',
      payload: { nodeType: 'objective', text: 'Double throughput', successCriteria: '2x output' },
    });
    expect(result!.nodes).toHaveLength(1);
    expect(result!.nodes[0].type).toBe('objective');
    expect(result!.nodes[0].text).toBe('Double throughput');
    expect(result!.nodes[0].successCriteria).toBe('2x output');
    expect(result!.nodes[0].id).toBeTruthy();
  });

  it('ADD_NODE adds an intermediate-objective node with notes', () => {
    const tree = makeTree();
    const result = treeReducer(tree, {
      type: 'ADD_NODE',
      payload: { nodeType: 'intermediate-objective', text: 'Reduce WIP', notes: 'DBR applied' },
    });
    expect(result!.nodes[0].type).toBe('intermediate-objective');
    expect(result!.nodes[0].notes).toBe('DBR applied');
  });

  it('ADD_NODE adds an intermediate-objective with sourceInjectionText', () => {
    const tree = makeTree();
    const result = treeReducer(tree, {
      type: 'ADD_NODE',
      payload: { nodeType: 'intermediate-objective', text: 'WIP under control', sourceInjectionText: 'Implement drum-buffer-rope' },
    });
    expect(result!.nodes[0].sourceInjectionText).toBe('Implement drum-buffer-rope');
  });

  it('ADD_NODE adds an obstacle node', () => {
    const tree = makeTree();
    const result = treeReducer(tree, {
      type: 'ADD_NODE',
      payload: { nodeType: 'obstacle', text: 'Insufficient capacity' },
    });
    expect(result!.nodes[0].type).toBe('obstacle');
  });

  it('ADD_NODE adds an entity node without optional fields', () => {
    const tree = makeTree();
    const result = treeReducer(tree, {
      type: 'ADD_NODE',
      payload: { nodeType: 'entity', text: 'Resource pool is flexible' },
    });
    expect(result!.nodes[0].type).toBe('entity');
    expect(result!.nodes[0].successCriteria).toBeUndefined();
    expect(result!.nodes[0].notes).toBeUndefined();
    expect(result!.nodes[0].sourceInjectionText).toBeUndefined();
  });

  it('ADD_NODE with explicit position uses that position', () => {
    const tree = makeTree();
    const result = treeReducer(tree, {
      type: 'ADD_NODE',
      payload: { nodeType: 'entity', text: 'A', position: { x: 100, y: 200 } },
    });
    expect(result!.nodes[0].position).toEqual({ x: 100, y: 200 });
  });

  it('ADD_NODE without position defaults to {x:0, y:0}', () => {
    const tree = makeTree();
    const result = treeReducer(tree, {
      type: 'ADD_NODE',
      payload: { nodeType: 'entity', text: 'A' },
    });
    expect(result!.nodes[0].position).toEqual({ x: 0, y: 0 });
  });

  it('ADD_NODE on null state returns null', () => {
    const result = treeReducer(null, {
      type: 'ADD_NODE',
      payload: { nodeType: 'entity', text: 'A' },
    });
    expect(result).toBeNull();
  });

  // --- REMOVE_NODE ---
  it('REMOVE_NODE removes the node and its connected edges', () => {
    const tree = makeTree({
      nodes: [
        { id: 'n1', type: 'objective', text: 'Objective', position: { x: 0, y: 0 } },
        { id: 'n2', type: 'intermediate-objective', text: 'IO', position: { x: 0, y: 0 } },
        { id: 'n3', type: 'obstacle', text: 'Obstacle', position: { x: 0, y: 0 } },
      ],
      edges: [
        { id: 'e1', source: 'n2', target: 'n1' },
        { id: 'e2', source: 'n3', target: 'n2' },
      ],
    });
    const result = treeReducer(tree, { type: 'REMOVE_NODE', payload: { nodeId: 'n2' } });
    expect(result!.nodes).toHaveLength(2);
    expect(result!.nodes.map((n) => n.id)).toEqual(['n1', 'n3']);
    expect(result!.edges).toHaveLength(0);
  });

  it('REMOVE_NODE only removes edges connected to the deleted node', () => {
    const tree = makeTree({
      nodes: [
        { id: 'n1', type: 'objective', text: 'A', position: { x: 0, y: 0 } },
        { id: 'n2', type: 'entity', text: 'B', position: { x: 0, y: 0 } },
        { id: 'n3', type: 'entity', text: 'C', position: { x: 0, y: 0 } },
      ],
      edges: [
        { id: 'e1', source: 'n2', target: 'n1' },
        { id: 'e2', source: 'n3', target: 'n1' },
      ],
    });
    const result = treeReducer(tree, { type: 'REMOVE_NODE', payload: { nodeId: 'n2' } });
    expect(result!.nodes).toHaveLength(2);
    expect(result!.edges).toHaveLength(1);
    expect(result!.edges[0].id).toBe('e2');
  });

  it('REMOVE_NODE on null state returns null', () => {
    const result = treeReducer(null, { type: 'REMOVE_NODE', payload: { nodeId: 'n1' } });
    expect(result).toBeNull();
  });

  // --- UPDATE_NODE ---
  it('UPDATE_NODE updates text', () => {
    const tree = makeTree({
      nodes: [{ id: 'n1', type: 'obstacle', text: 'Old text', position: { x: 0, y: 0 } }],
    });
    const result = treeReducer(tree, {
      type: 'UPDATE_NODE',
      payload: { nodeId: 'n1', updates: { text: 'New text' } },
    });
    expect(result!.nodes[0].text).toBe('New text');
  });

  it('UPDATE_NODE sets manuallyPositioned flag', () => {
    const tree = makeTree({
      nodes: [{ id: 'n1', type: 'entity', text: 'A', position: { x: 0, y: 0 } }],
    });
    const result = treeReducer(tree, {
      type: 'UPDATE_NODE',
      payload: { nodeId: 'n1', updates: { position: { x: 50, y: 60 }, manuallyPositioned: true } },
    });
    expect(result!.nodes[0].position).toEqual({ x: 50, y: 60 });
    expect(result!.nodes[0].manuallyPositioned).toBe(true);
  });

  it('UPDATE_NODE for objective syncs text to tree.goal', () => {
    const tree = makeTree({
      goal: 'Old goal',
      nodes: [{ id: 'n1', type: 'objective', text: 'Old goal', position: { x: 0, y: 0 } }],
    });
    const result = treeReducer(tree, {
      type: 'UPDATE_NODE',
      payload: { nodeId: 'n1', updates: { text: 'New goal' } },
    });
    expect(result!.nodes[0].text).toBe('New goal');
    expect(result!.goal).toBe('New goal');
  });

  it('UPDATE_NODE for objective syncs successCriteria to tree.successCriteria', () => {
    const tree = makeTree({
      successCriteria: '',
      nodes: [{ id: 'n1', type: 'objective', text: 'Goal', position: { x: 0, y: 0 } }],
    });
    const result = treeReducer(tree, {
      type: 'UPDATE_NODE',
      payload: { nodeId: 'n1', updates: { successCriteria: 'Throughput doubles' } },
    });
    expect(result!.nodes[0].successCriteria).toBe('Throughput doubles');
    expect(result!.successCriteria).toBe('Throughput doubles');
  });

  it('UPDATE_NODE for non-objective does not sync to tree.goal', () => {
    const tree = makeTree({
      goal: 'Original goal',
      nodes: [{ id: 'n1', type: 'obstacle', text: 'Old', position: { x: 0, y: 0 } }],
    });
    const result = treeReducer(tree, {
      type: 'UPDATE_NODE',
      payload: { nodeId: 'n1', updates: { text: 'Updated obstacle' } },
    });
    expect(result!.goal).toBe('Original goal'); // unchanged
  });

  it('UPDATE_NODE on null state returns null', () => {
    const result = treeReducer(null, {
      type: 'UPDATE_NODE',
      payload: { nodeId: 'n1', updates: { text: 'X' } },
    });
    expect(result).toBeNull();
  });

  // --- BATCH_ADD_NODES ---
  it('BATCH_ADD_NODES adds multiple heterogeneous nodes', () => {
    const tree = makeTree();
    const result = treeReducer(tree, {
      type: 'BATCH_ADD_NODES',
      payload: {
        nodes: [
          { type: 'objective', text: 'Achieve throughput goal', successCriteria: '2x' },
          { type: 'intermediate-objective', text: 'Reduce WIP', notes: 'Use DBR' },
          { type: 'obstacle', text: 'Machine is bottleneck' },
          { type: 'entity', text: 'We have the expertise' },
        ],
      },
    });
    expect(result!.nodes).toHaveLength(4);
    expect(result!.nodes[0].type).toBe('objective');
    expect(result!.nodes[0].successCriteria).toBe('2x');
    expect(result!.nodes[1].type).toBe('intermediate-objective');
    expect(result!.nodes[1].notes).toBe('Use DBR');
    expect(result!.nodes[2].type).toBe('obstacle');
    expect(result!.nodes[3].type).toBe('entity');
    // All IDs unique
    expect(new Set(result!.nodes.map((n) => n.id)).size).toBe(4);
  });

  it('BATCH_ADD_NODES preserves existing nodes', () => {
    const tree = makeTree({
      nodes: [
        { id: 'existing-1', type: 'objective', text: 'Already here', position: { x: 0, y: 0 } },
      ],
    });
    const result = treeReducer(tree, {
      type: 'BATCH_ADD_NODES',
      payload: { nodes: [{ type: 'entity', text: 'New entity' }] },
    });
    expect(result!.nodes).toHaveLength(2);
    expect(result!.nodes[0].id).toBe('existing-1');
    expect(result!.nodes[1].text).toBe('New entity');
  });

  it('BATCH_ADD_NODES on null state returns null', () => {
    const result = treeReducer(null, {
      type: 'BATCH_ADD_NODES',
      payload: { nodes: [{ type: 'entity', text: 'A' }] },
    });
    expect(result).toBeNull();
  });

  // --- ADD_EDGE ---
  it('ADD_EDGE creates an edge between two nodes', () => {
    const tree = makeTree({
      nodes: [
        { id: 'n1', type: 'obstacle', text: 'A', position: { x: 0, y: 0 } },
        { id: 'n2', type: 'intermediate-objective', text: 'B', position: { x: 0, y: 0 } },
      ],
    });
    const result = treeReducer(tree, {
      type: 'ADD_EDGE',
      payload: { source: 'n1', target: 'n2' },
    });
    expect(result!.edges).toHaveLength(1);
    expect(result!.edges[0].source).toBe('n1');
    expect(result!.edges[0].target).toBe('n2');
    expect(result!.edges[0].id).toBeTruthy();
  });

  it('ADD_EDGE rejects self-loops', () => {
    const tree = makeTree({
      nodes: [{ id: 'n1', type: 'entity', text: 'A', position: { x: 0, y: 0 } }],
    });
    const result = treeReducer(tree, {
      type: 'ADD_EDGE',
      payload: { source: 'n1', target: 'n1' },
    });
    expect(result!.edges).toHaveLength(0);
  });

  it('ADD_EDGE rejects duplicate edges (same source+target)', () => {
    const tree = makeTree({
      nodes: [
        { id: 'n1', type: 'entity', text: 'A', position: { x: 0, y: 0 } },
        { id: 'n2', type: 'entity', text: 'B', position: { x: 0, y: 0 } },
      ],
      edges: [{ id: 'e1', source: 'n1', target: 'n2' }],
    });
    const result = treeReducer(tree, {
      type: 'ADD_EDGE',
      payload: { source: 'n1', target: 'n2' },
    });
    expect(result!.edges).toHaveLength(1); // no duplicate added
  });

  it('ADD_EDGE allows reverse direction of existing edge', () => {
    const tree = makeTree({
      nodes: [
        { id: 'n1', type: 'entity', text: 'A', position: { x: 0, y: 0 } },
        { id: 'n2', type: 'entity', text: 'B', position: { x: 0, y: 0 } },
      ],
      edges: [{ id: 'e1', source: 'n1', target: 'n2' }],
    });
    const result = treeReducer(tree, {
      type: 'ADD_EDGE',
      payload: { source: 'n2', target: 'n1' },
    });
    expect(result!.edges).toHaveLength(2);
  });

  it('ADD_EDGE on null state returns null', () => {
    const result = treeReducer(null, {
      type: 'ADD_EDGE',
      payload: { source: 'n1', target: 'n2' },
    });
    expect(result).toBeNull();
  });

  // --- REMOVE_EDGE ---
  it('REMOVE_EDGE removes the edge', () => {
    const tree = makeTree({
      edges: [
        { id: 'e1', source: 'n1', target: 'n2' },
        { id: 'e2', source: 'n2', target: 'n3' },
      ],
    });
    const result = treeReducer(tree, { type: 'REMOVE_EDGE', payload: { edgeId: 'e1' } });
    expect(result!.edges).toHaveLength(1);
    expect(result!.edges[0].id).toBe('e2');
  });

  it('REMOVE_EDGE on null state returns null', () => {
    const result = treeReducer(null, { type: 'REMOVE_EDGE', payload: { edgeId: 'e1' } });
    expect(result).toBeNull();
  });

  // --- UPDATE_EDGE ---
  it('UPDATE_EDGE updates edge fields', () => {
    const tree = makeTree({
      edges: [{ id: 'e1', source: 'n1', target: 'n2' }],
    });
    const result = treeReducer(tree, {
      type: 'UPDATE_EDGE',
      payload: { edgeId: 'e1', updates: { target: 'n3' } },
    });
    expect(result!.edges[0].target).toBe('n3');
  });

  it('UPDATE_EDGE on null state returns null', () => {
    const result = treeReducer(null, {
      type: 'UPDATE_EDGE',
      payload: { edgeId: 'e1', updates: { target: 'n2' } },
    });
    expect(result).toBeNull();
  });

  // --- RESET_MANUAL_POSITIONS ---
  it('RESET_MANUAL_POSITIONS clears all manuallyPositioned flags', () => {
    const tree = makeTree({
      nodes: [
        { id: 'n1', type: 'entity', text: 'A', position: { x: 10, y: 20 }, manuallyPositioned: true },
        { id: 'n2', type: 'entity', text: 'B', position: { x: 30, y: 40 } },
      ],
    });
    const result = treeReducer(tree, { type: 'RESET_MANUAL_POSITIONS' });
    expect(result!.nodes[0].manuallyPositioned).toBe(false);
    expect(result!.nodes[1].manuallyPositioned).toBe(false);
  });

  it('RESET_MANUAL_POSITIONS on null state returns null', () => {
    const result = treeReducer(null, { type: 'RESET_MANUAL_POSITIONS' });
    expect(result).toBeNull();
  });

  // --- updatedAt ---
  it('all mutating actions update updatedAt', () => {
    const tree = makeTree();
    const actions: Parameters<typeof treeReducer>[1][] = [
      { type: 'UPDATE_META', payload: { title: 'X' } },
      { type: 'ADD_NODE', payload: { nodeType: 'entity', text: 'A' } },
    ];
    for (const action of actions) {
      const result = treeReducer(tree, action);
      expect(result!.updatedAt).not.toBe(tree.updatedAt);
    }
  });
});
