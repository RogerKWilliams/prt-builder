import { describe, it, expect } from 'vitest';
import { validateTree } from './validation.ts';
import type { PRTNode, PRTEdge, PRTTree } from '../types/prt.ts';

function makeNode(id: string, overrides?: Partial<PRTNode>): PRTNode {
  return { id, type: 'entity', text: id, position: { x: 0, y: 0 }, ...overrides };
}

function makeEdge(source: string, target: string): PRTEdge {
  return { id: `${source}-${target}`, source, target };
}

function makeTree(nodes: PRTNode[], edges: PRTEdge[]): PRTTree {
  return {
    schemaVersion: 1,
    id: 'test',
    title: 'Test',
    goal: '',
    successCriteria: '',
    nodes,
    edges,
    createdAt: '',
    updatedAt: '',
  };
}

describe('validateTree', () => {
  it('empty tree: objective-missing flag fires', () => {
    const result = validateTree(makeTree([], []));
    expect(result.flags.some((f) => f.id === 'objective-missing')).toBe(true);
  });

  it('empty tree: stats are all zeros', () => {
    const result = validateTree(makeTree([], []));
    expect(result.stats.totalNodes).toBe(0);
    expect(result.stats.ioCount).toBe(0);
    expect(result.stats.obstacleCount).toBe(0);
    expect(result.stats.obstaclesAddressed).toBe(0);
    expect(result.stats.iosConnectedToObjective).toBe(0);
  });

  it('complete connected tree: no flags', () => {
    // obj ← io1 ← obs1
    const nodes = [
      makeNode('obj', { type: 'objective', text: 'The Goal' }),
      makeNode('io1', { type: 'intermediate-objective', text: 'IO 1' }),
      makeNode('obs1', { type: 'obstacle', text: 'Obstacle 1' }),
    ];
    const edges = [
      makeEdge('obs1', 'io1'),
      makeEdge('io1', 'obj'),
    ];
    const result = validateTree(makeTree(nodes, edges));
    expect(result.flags).toHaveLength(0);
  });

  it('unresolved obstacle: fires when obstacle has no edge to IO', () => {
    const nodes = [
      makeNode('obj', { type: 'objective', text: 'Goal' }),
      makeNode('io1', { type: 'intermediate-objective', text: 'IO 1' }),
      makeNode('obs1', { type: 'obstacle', text: 'Loose Obstacle' }),
    ];
    const edges = [makeEdge('io1', 'obj')];
    const result = validateTree(makeTree(nodes, edges));
    const flag = result.flags.find((f) => f.id === `unresolved-obstacle-obs1`);
    expect(flag).toBeDefined();
    expect(flag?.targetId).toBe('obs1');
    expect(flag?.category).toBe('completeness');
  });

  it('orphaned IO: fires when IO has no path to objective', () => {
    const nodes = [
      makeNode('obj', { type: 'objective', text: 'Goal' }),
      makeNode('io1', { type: 'intermediate-objective', text: 'Connected IO' }),
      makeNode('io2', { type: 'intermediate-objective', text: 'Orphaned IO' }),
      makeNode('obs1', { type: 'obstacle', text: 'Obs' }),
      makeNode('obs2', { type: 'obstacle', text: 'Obs2' }),
    ];
    const edges = [
      makeEdge('obs1', 'io1'),
      makeEdge('io1', 'obj'),   // io1 connected to obj
      makeEdge('obs2', 'io2'),  // io2 not connected to obj
    ];
    const result = validateTree(makeTree(nodes, edges));
    const orphanFlag = result.flags.find((f) => f.id === `orphaned-io-io2`);
    expect(orphanFlag).toBeDefined();
    expect(orphanFlag?.targetId).toBe('io2');
    // io1 should NOT be flagged
    expect(result.flags.find((f) => f.id === `orphaned-io-io1`)).toBeUndefined();
  });

  it('orphaned IO: IO connected via chain IO→IO→Objective is not orphaned', () => {
    // io1 → io2 → obj
    const nodes = [
      makeNode('obj', { type: 'objective', text: 'Goal' }),
      makeNode('io1', { type: 'intermediate-objective', text: 'IO 1' }),
      makeNode('io2', { type: 'intermediate-objective', text: 'IO 2' }),
      makeNode('obs1', { type: 'obstacle', text: 'Obs 1' }),
      makeNode('obs2', { type: 'obstacle', text: 'Obs 2' }),
    ];
    const edges = [
      makeEdge('obs1', 'io1'),
      makeEdge('obs2', 'io2'),
      makeEdge('io1', 'io2'),
      makeEdge('io2', 'obj'),
    ];
    const result = validateTree(makeTree(nodes, edges));
    expect(result.flags.find((f) => f.category === 'completeness' && f.id.startsWith('orphaned-io'))).toBeUndefined();
  });

  it('disconnected node: fires when node has no edges at all', () => {
    const nodes = [
      makeNode('obj', { type: 'objective', text: 'Goal' }),
      makeNode('io1', { type: 'intermediate-objective', text: 'IO 1' }),
      makeNode('obs1', { type: 'obstacle', text: 'Obs' }),
      makeNode('floater', { type: 'entity', text: 'Floating entity' }),
    ];
    const edges = [
      makeEdge('obs1', 'io1'),
      makeEdge('io1', 'obj'),
    ];
    const result = validateTree(makeTree(nodes, edges));
    const flag = result.flags.find((f) => f.id === `disconnected-floater`);
    expect(flag).toBeDefined();
    expect(flag?.category).toBe('structural');
  });

  it('io-without-obstacle: fires when IO has no incoming obstacle edge', () => {
    const nodes = [
      makeNode('obj', { type: 'objective', text: 'Goal' }),
      makeNode('io1', { type: 'intermediate-objective', text: 'IO No Obstacle' }),
    ];
    const edges = [makeEdge('io1', 'obj')];
    const result = validateTree(makeTree(nodes, edges));
    const flag = result.flags.find((f) => f.id === `io-without-obstacle-io1`);
    expect(flag).toBeDefined();
    expect(flag?.category).toBe('completeness');
  });

  it('io-without-obstacle: does not fire when obstacle is linked', () => {
    const nodes = [
      makeNode('obj', { type: 'objective', text: 'Goal' }),
      makeNode('io1', { type: 'intermediate-objective', text: 'IO 1' }),
      makeNode('obs1', { type: 'obstacle', text: 'Obs' }),
    ];
    const edges = [makeEdge('obs1', 'io1'), makeEdge('io1', 'obj')];
    const result = validateTree(makeTree(nodes, edges));
    expect(result.flags.find((f) => f.id === `io-without-obstacle-io1`)).toBeUndefined();
  });

  it('objective-missing: does not fire when objective exists', () => {
    const nodes = [makeNode('obj', { type: 'objective', text: 'Goal' })];
    const result = validateTree(makeTree(nodes, []));
    expect(result.flags.find((f) => f.id === 'objective-missing')).toBeUndefined();
  });

  it('stats: correct counts for a mixed tree', () => {
    const nodes = [
      makeNode('obj', { type: 'objective', text: 'Goal' }),
      makeNode('io1', { type: 'intermediate-objective', text: 'IO 1', notes: 'some notes' }),
      makeNode('io2', { type: 'intermediate-objective', text: 'IO 2' }),
      makeNode('obs1', { type: 'obstacle', text: 'Obs 1' }),
      makeNode('obs2', { type: 'obstacle', text: 'Obs 2' }),
      makeNode('ent1', { type: 'entity', text: 'Entity 1' }),
    ];
    const edges = [
      makeEdge('obs1', 'io1'),
      makeEdge('io1', 'obj'),
      makeEdge('io2', 'obj'),
      makeEdge('ent1', 'io2'),
      // obs2 not linked → unresolved
    ];
    const result = validateTree(makeTree(nodes, edges));
    expect(result.stats.totalNodes).toBe(6);
    expect(result.stats.objectiveCount).toBe(1);
    expect(result.stats.ioCount).toBe(2);
    expect(result.stats.obstacleCount).toBe(2);
    expect(result.stats.entityCount).toBe(1);
    expect(result.stats.edgeCount).toBe(4);
    expect(result.stats.obstaclesAddressed).toBe(1);
    expect(result.stats.iosConnectedToObjective).toBe(2);
    expect(result.stats.iosWithNotes).toBe(1);
  });

  it('stats: obstaclesAddressed reflects how many obstacles have IO edges', () => {
    const nodes = [
      makeNode('obj', { type: 'objective', text: 'Goal' }),
      makeNode('io1', { type: 'intermediate-objective', text: 'IO 1' }),
      makeNode('obs1', { type: 'obstacle', text: 'Addressed' }),
      makeNode('obs2', { type: 'obstacle', text: 'Not addressed' }),
    ];
    const edges = [makeEdge('obs1', 'io1'), makeEdge('io1', 'obj')];
    const result = validateTree(makeTree(nodes, edges));
    expect(result.stats.obstaclesAddressed).toBe(1);
  });
});
