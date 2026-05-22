import { describe, it, expect } from 'vitest';
import { importTreeFromFile, checkSchemaVersion } from './importJson.ts';
import { importFRTFromFile } from './importFRT.ts';

const baseTree = {
  id: 'tree-1',
  title: 'Test PRT',
  goal: 'Goal',
  successCriteria: '',
  nodes: [],
  edges: [],
  createdAt: '2025-01-01T00:00:00.000Z',
  updatedAt: '2025-01-01T00:00:00.000Z',
};

const baseFRT = {
  id: 'frt-1',
  title: 'Test FRT',
  goal: 'goal',
  nodes: [
    { id: 'n1', text: 'Inject', type: 'injection', injectionKind: 'core' },
  ],
  edges: [],
  createdAt: '2025-01-01T00:00:00.000Z',
  updatedAt: '2025-01-01T00:00:00.000Z',
};

function jsonFile(payload: unknown, name = 'file.json'): File {
  return new File([JSON.stringify(payload)], name, { type: 'application/json' });
}

describe('checkSchemaVersion', () => {
  it('accepts missing schemaVersion as v1 (back-compat)', () => {
    expect(checkSchemaVersion({ id: 'x' }).ok).toBe(true);
  });

  it('accepts schemaVersion: 1', () => {
    expect(checkSchemaVersion({ schemaVersion: 1 }).ok).toBe(true);
  });

  it('rejects schemaVersion: 2 with the descriptive error', () => {
    const result = checkSchemaVersion({ schemaVersion: 2 });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/newer version/i);
  });

  it('rejects non-numeric schemaVersion', () => {
    const result = checkSchemaVersion({ schemaVersion: '1' });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/must be a number/i);
  });
});

describe('importTreeFromFile schemaVersion handling', () => {
  it('accepts a file with no schemaVersion (back-compat)', async () => {
    const result = await importTreeFromFile(jsonFile(baseTree));
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.tree.schemaVersion).toBe(1);
  });

  it('accepts a file with schemaVersion: 1', async () => {
    const result = await importTreeFromFile(jsonFile({ ...baseTree, schemaVersion: 1 }));
    expect(result.ok).toBe(true);
  });

  it('rejects schemaVersion: 2 with the descriptive error', async () => {
    const result = await importTreeFromFile(jsonFile({ ...baseTree, schemaVersion: 2 }));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/newer version/i);
  });

  it('rejects non-numeric schemaVersion', async () => {
    const result = await importTreeFromFile(jsonFile({ ...baseTree, schemaVersion: '1' }));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/must be a number/i);
  });
});

describe('importFRTFromFile cross-tool schemaVersion handling', () => {
  it('accepts an FRT file with no schemaVersion (back-compat)', async () => {
    const result = await importFRTFromFile(jsonFile(baseFRT));
    expect(result.ok).toBe(true);
  });

  it('accepts an FRT file with schemaVersion: 1', async () => {
    const result = await importFRTFromFile(jsonFile({ ...baseFRT, schemaVersion: 1 }));
    expect(result.ok).toBe(true);
  });

  it('rejects an FRT file with schemaVersion: 2', async () => {
    const result = await importFRTFromFile(jsonFile({ ...baseFRT, schemaVersion: 2 }));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/newer version/i);
  });
});
