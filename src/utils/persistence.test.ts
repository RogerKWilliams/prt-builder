import { describe, it, expect } from 'vitest';
import { validatePRTTree } from './persistence.ts';
import type { PRTTree } from '../types/prt.ts';

function makeTree(overrides: Partial<PRTTree> = {}): PRTTree {
  return {
    schemaVersion: 1,
    id: 'tree-1',
    title: 'My PRT',
    goal: 'Achieve the objective',
    successCriteria: '',
    nodes: [],
    edges: [],
    createdAt: '2025-01-01T00:00:00.000Z',
    updatedAt: '2025-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('validatePRTTree', () => {
  it('accepts a valid tree with no nodes or edges', () => {
    expect(validatePRTTree(makeTree())).toBe(true);
  });

  it('accepts a valid tree with nodes and edges', () => {
    const tree = makeTree({
      nodes: [
        { id: 'n1', type: 'objective', text: 'Goal', position: { x: 0, y: 0 }, successCriteria: 'Done' },
        { id: 'n2', type: 'intermediate-objective', text: 'IO', position: { x: 0, y: 100 } },
        { id: 'n3', type: 'obstacle', text: 'Block', position: { x: 0, y: 200 } },
        { id: 'n4', type: 'entity', text: 'Entity', position: { x: 0, y: 300 } },
      ],
      edges: [
        { id: 'e1', source: 'n2', target: 'n1' },
        { id: 'e2', source: 'n3', target: 'n2' },
      ],
    });
    expect(validatePRTTree(tree)).toBe(true);
  });

  it('rejects null', () => {
    expect(validatePRTTree(null)).toBe(false);
  });

  it('rejects a string', () => {
    expect(validatePRTTree('not a tree')).toBe(false);
  });

  it('rejects missing id', () => {
    expect(validatePRTTree({ title: 'x', goal: 'y', successCriteria: '', nodes: [], edges: [], createdAt: 'c', updatedAt: 'u' })).toBe(false);
  });

  it('rejects missing title', () => {
    expect(validatePRTTree({ id: 'x', goal: 'y', successCriteria: '', nodes: [], edges: [], createdAt: 'c', updatedAt: 'u' })).toBe(false);
  });

  it('rejects missing goal', () => {
    expect(validatePRTTree({ id: 'x', title: 'y', successCriteria: '', nodes: [], edges: [], createdAt: 'c', updatedAt: 'u' })).toBe(false);
  });

  it('rejects missing successCriteria', () => {
    expect(validatePRTTree({ id: 'x', title: 'y', goal: 'z', nodes: [], edges: [], createdAt: 'c', updatedAt: 'u' })).toBe(false);
  });

  it('rejects missing nodes array', () => {
    expect(validatePRTTree({ id: 'x', title: 'y', goal: 'z', successCriteria: '', edges: [], createdAt: 'c', updatedAt: 'u' })).toBe(false);
  });

  it('rejects missing edges array', () => {
    expect(validatePRTTree({ id: 'x', title: 'y', goal: 'z', successCriteria: '', nodes: [], createdAt: 'c', updatedAt: 'u' })).toBe(false);
  });

  it('rejects invalid node type', () => {
    const tree = makeTree({
      nodes: [{ id: 'n1', text: 'Bad', type: 'banana' as never, position: { x: 0, y: 0 } }],
    });
    expect(validatePRTTree(tree)).toBe(false);
  });

  it('rejects all four valid node types are accepted', () => {
    const validTypes = ['objective', 'intermediate-objective', 'obstacle', 'entity'] as const;
    for (const type of validTypes) {
      const tree = makeTree({
        nodes: [{ id: 'n1', text: 'Node', type, position: { x: 0, y: 0 } }],
      });
      expect(validatePRTTree(tree)).toBe(true);
    }
  });

  it('rejects node missing position', () => {
    const tree = makeTree({
      nodes: [{ id: 'n1', text: 'A', type: 'entity' } as never],
    });
    expect(validatePRTTree(tree)).toBe(false);
  });

  it('rejects node with non-numeric position', () => {
    const tree = makeTree({
      nodes: [{ id: 'n1', text: 'A', type: 'entity', position: { x: 'bad', y: 0 } } as never],
    });
    expect(validatePRTTree(tree)).toBe(false);
  });

  it('rejects edge referencing non-existent source node', () => {
    const tree = makeTree({
      nodes: [{ id: 'n1', text: 'A', type: 'entity', position: { x: 0, y: 0 } }],
      edges: [{ id: 'e1', source: 'n999', target: 'n1' }],
    });
    expect(validatePRTTree(tree)).toBe(false);
  });

  it('rejects edge referencing non-existent target node', () => {
    const tree = makeTree({
      nodes: [{ id: 'n1', text: 'A', type: 'entity', position: { x: 0, y: 0 } }],
      edges: [{ id: 'e1', source: 'n1', target: 'n999' }],
    });
    expect(validatePRTTree(tree)).toBe(false);
  });

  it('rejects edge missing id', () => {
    const tree = makeTree({
      nodes: [
        { id: 'n1', text: 'A', type: 'entity', position: { x: 0, y: 0 } },
        { id: 'n2', text: 'B', type: 'entity', position: { x: 0, y: 0 } },
      ],
      edges: [{ source: 'n1', target: 'n2' } as never],
    });
    expect(validatePRTTree(tree)).toBe(false);
  });

  it('accepts IO node with optional notes and sourceInjectionText', () => {
    const tree = makeTree({
      nodes: [
        {
          id: 'n1',
          type: 'intermediate-objective',
          text: 'Reduce WIP',
          position: { x: 0, y: 0 },
          notes: 'Apply DBR',
          sourceInjectionText: 'Drum-buffer-rope',
        },
      ],
    });
    expect(validatePRTTree(tree)).toBe(true);
  });

  it('accepts a tree with no schemaVersion (back-compat for pre-versioning data)', () => {
    const tree = makeTree();
    delete (tree as Partial<PRTTree>).schemaVersion;
    expect(validatePRTTree(tree)).toBe(true);
  });

  it('rejects a tree with a future schemaVersion', () => {
    const tree = makeTree();
    (tree as Record<string, unknown>).schemaVersion = 2;
    expect(validatePRTTree(tree)).toBe(false);
  });

  it('rejects a tree with non-numeric schemaVersion', () => {
    const tree = makeTree();
    (tree as Record<string, unknown>).schemaVersion = '1';
    expect(validatePRTTree(tree)).toBe(false);
  });
});
