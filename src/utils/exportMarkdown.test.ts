import { describe, it, expect } from 'vitest';
import { exportTreeAsMarkdown } from './exportMarkdown.ts';
import type { PRTTree } from '../types/prt.ts';

function makeTree(overrides: Partial<PRTTree> = {}): PRTTree {
  return {
    schemaVersion: 1,
    id: 'tree-1',
    title: 'My PRT',
    goal: 'Achieve system goal',
    successCriteria: 'All IOs achieved and obstacle-free',
    nodes: [],
    edges: [],
    createdAt: '2025-01-01T00:00:00.000Z',
    updatedAt: '2025-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('exportTreeAsMarkdown', () => {
  it('includes title, goal, and success criteria in header', () => {
    const md = exportTreeAsMarkdown(makeTree());
    expect(md).toContain('# PRT: My PRT');
    expect(md).toContain('**Goal:** Achieve system goal');
    expect(md).toContain('**Success Criteria:** All IOs achieved and obstacle-free');
  });

  it('renders IOs as numbered list', () => {
    const tree = makeTree({
      nodes: [
        { id: 'io1', type: 'intermediate-objective', text: 'Reduce WIP', position: { x: 0, y: 0 } },
        { id: 'io2', type: 'intermediate-objective', text: 'Improve flow', position: { x: 0, y: 0 } },
        { id: 'obj', type: 'objective', text: 'Achieve goal', position: { x: 0, y: 0 }, successCriteria: 'Done' },
      ],
      edges: [
        { id: 'e1', source: 'io1', target: 'obj' },
        { id: 'e2', source: 'io2', target: 'obj' },
      ],
    });
    const md = exportTreeAsMarkdown(tree);
    expect(md).toContain('## Intermediate Objectives');
    expect(md).toContain('1.');
    expect(md).toContain('2.');
    expect(md).toContain('Reduce WIP');
    expect(md).toContain('Improve flow');
  });

  it('renders IOs in topological sequence order (prerequisite first)', () => {
    // IO_A → IO_B → Objective: A is prerequisite for B
    const tree = makeTree({
      nodes: [
        { id: 'io-a', type: 'intermediate-objective', text: 'Step A', position: { x: 0, y: 0 } },
        { id: 'io-b', type: 'intermediate-objective', text: 'Step B', position: { x: 0, y: 0 } },
        { id: 'obj', type: 'objective', text: 'Goal', position: { x: 0, y: 0 }, successCriteria: 'Done' },
      ],
      edges: [
        { id: 'e1', source: 'io-a', target: 'io-b' },
        { id: 'e2', source: 'io-b', target: 'obj' },
      ],
    });
    const md = exportTreeAsMarkdown(tree);
    const posA = md.indexOf('Step A');
    const posB = md.indexOf('Step B');
    // Step A (prerequisite) must appear before Step B
    expect(posA).toBeLessThan(posB);
  });

  it('renders source injection reference under IO', () => {
    const tree = makeTree({
      nodes: [
        {
          id: 'io1',
          type: 'intermediate-objective',
          text: 'Buffer capacity',
          position: { x: 0, y: 0 },
          sourceInjectionText: 'Add buffer at constraint',
        },
        { id: 'obj', type: 'objective', text: 'Goal', position: { x: 0, y: 0 }, successCriteria: 'Done' },
      ],
      edges: [{ id: 'e1', source: 'io1', target: 'obj' }],
    });
    const md = exportTreeAsMarkdown(tree);
    expect(md).toContain('Source injection:');
    expect(md).toContain('Add buffer at constraint');
  });

  it('renders obstacles grouped under their paired IO', () => {
    const tree = makeTree({
      nodes: [
        { id: 'obs1', type: 'obstacle', text: 'Lack of buffer', position: { x: 0, y: 0 } },
        { id: 'obs2', type: 'obstacle', text: 'High variability', position: { x: 0, y: 0 } },
        { id: 'io1', type: 'intermediate-objective', text: 'Stabilize flow', position: { x: 0, y: 0 } },
        { id: 'obj', type: 'objective', text: 'Goal', position: { x: 0, y: 0 }, successCriteria: 'Done' },
      ],
      edges: [
        { id: 'e1', source: 'obs1', target: 'io1' },
        { id: 'e2', source: 'obs2', target: 'io1' },
        { id: 'e3', source: 'io1', target: 'obj' },
      ],
    });
    const md = exportTreeAsMarkdown(tree);
    expect(md).toContain('Stabilize flow');
    expect(md).toContain('Overcomes obstacle: Lack of buffer');
    expect(md).toContain('Overcomes obstacle: High variability');
  });

  it('renders action notes under IO', () => {
    const tree = makeTree({
      nodes: [
        {
          id: 'io1',
          type: 'intermediate-objective',
          text: 'Reduce setup time',
          position: { x: 0, y: 0 },
          notes: 'Run SMED workshop in Q2',
        },
        { id: 'obj', type: 'objective', text: 'Goal', position: { x: 0, y: 0 }, successCriteria: 'Done' },
      ],
      edges: [{ id: 'e1', source: 'io1', target: 'obj' }],
    });
    const md = exportTreeAsMarkdown(tree);
    expect(md).toContain('Action notes:');
    expect(md).toContain('Run SMED workshop in Q2');
  });

  it('renders unresolved obstacles (no IO connection)', () => {
    const tree = makeTree({
      nodes: [
        { id: 'obs1', type: 'obstacle', text: 'Orphan obstacle', position: { x: 0, y: 0 } },
        { id: 'io1', type: 'intermediate-objective', text: 'Connected IO', position: { x: 0, y: 0 } },
        { id: 'obj', type: 'objective', text: 'Goal', position: { x: 0, y: 0 }, successCriteria: 'Done' },
      ],
      edges: [{ id: 'e1', source: 'io1', target: 'obj' }],
    });
    const md = exportTreeAsMarkdown(tree);
    expect(md).toContain('## Unresolved Items');
    expect(md).toContain('Obstacles Without IO Connections');
    expect(md).toContain('Orphan obstacle');
  });

  it('renders unresolved IOs (not connected to objective)', () => {
    const tree = makeTree({
      nodes: [
        { id: 'io1', type: 'intermediate-objective', text: 'Floating IO', position: { x: 0, y: 0 } },
        { id: 'obj', type: 'objective', text: 'Goal', position: { x: 0, y: 0 }, successCriteria: 'Done' },
      ],
      // No edge from io1 to obj
      edges: [],
    });
    const md = exportTreeAsMarkdown(tree);
    expect(md).toContain('## Unresolved Items');
    expect(md).toContain('IOs Not Connected to Objective');
    expect(md).toContain('Floating IO');
  });

  it('renders summary statistics', () => {
    const tree = makeTree({
      nodes: [
        { id: 'obj', type: 'objective', text: 'Goal', position: { x: 0, y: 0 }, successCriteria: 'Done' },
        { id: 'io1', type: 'intermediate-objective', text: 'IO One', position: { x: 0, y: 0 } },
        { id: 'io2', type: 'intermediate-objective', text: 'IO Two', position: { x: 0, y: 0 } },
        { id: 'obs1', type: 'obstacle', text: 'Obstacle A', position: { x: 0, y: 0 } },
        { id: 'obs2', type: 'obstacle', text: 'Obstacle B', position: { x: 0, y: 0 } },
        { id: 'ent1', type: 'entity', text: 'Entity', position: { x: 0, y: 0 } },
      ],
      edges: [
        { id: 'e1', source: 'obs1', target: 'io1' },
        { id: 'e2', source: 'io1', target: 'obj' },
        { id: 'e3', source: 'io2', target: 'obj' },
      ],
    });
    const md = exportTreeAsMarkdown(tree);
    expect(md).toContain('## Summary');
    expect(md).toContain('**Objectives:** 1');
    expect(md).toContain('**Intermediate objectives:** 2');
    expect(md).toContain('**Obstacles:** 2 (1 addressed by IOs)');
    expect(md).toContain('**Entities:** 1');
    expect(md).toContain('**Edges:** 3');
  });

  it('handles empty tree — omits IO/unresolved sections, shows summary', () => {
    const md = exportTreeAsMarkdown(makeTree());
    expect(md).not.toContain('## Intermediate Objectives');
    expect(md).not.toContain('## Unresolved Items');
    expect(md).toContain('## Summary');
    expect(md).toContain('**Objectives:** 0');
    expect(md).toContain('**Intermediate objectives:** 0');
  });
});
