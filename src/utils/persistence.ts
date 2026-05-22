import type { PRTTree, PRTNodeType } from '../types/prt.ts';
import { checkSchemaVersion } from './importJson.ts';

export type ImportResult =
  | { ok: true; tree: PRTTree }
  | { ok: false; error: string };

const VALID_NODE_TYPES: PRTNodeType[] = ['objective', 'intermediate-objective', 'obstacle', 'entity'];

/**
 * Validates a parsed object as a valid PRTTree.
 */
export function validatePRTTree(obj: unknown): obj is PRTTree {
  if (!obj || typeof obj !== 'object') return false;
  const t = obj as Record<string, unknown>;

  const schema = checkSchemaVersion(obj);
  if (!schema.ok) return false;

  // Required top-level fields
  if (typeof t.id !== 'string') return false;
  if (typeof t.title !== 'string') return false;
  if (typeof t.goal !== 'string') return false;
  if (typeof t.successCriteria !== 'string') return false;
  if (typeof t.createdAt !== 'string') return false;
  if (typeof t.updatedAt !== 'string') return false;

  if (!Array.isArray(t.nodes)) return false;
  if (!Array.isArray(t.edges)) return false;

  // Collect node IDs for edge reference validation
  const nodeIds = new Set<string>();

  for (const node of t.nodes) {
    if (!node || typeof node !== 'object') return false;
    const n = node as Record<string, unknown>;
    if (typeof n.id !== 'string') return false;
    if (typeof n.text !== 'string') return false;
    if (typeof n.type !== 'string') return false;
    if (!VALID_NODE_TYPES.includes(n.type as PRTNodeType)) return false;
    // position is required on PRTNode
    if (!n.position || typeof n.position !== 'object') return false;
    const pos = n.position as Record<string, unknown>;
    if (typeof pos.x !== 'number' || typeof pos.y !== 'number') return false;

    nodeIds.add(n.id as string);
  }

  for (const edge of t.edges) {
    if (!edge || typeof edge !== 'object') return false;
    const e = edge as Record<string, unknown>;
    if (typeof e.id !== 'string') return false;
    if (typeof e.source !== 'string') return false;
    if (typeof e.target !== 'string') return false;

    // Edge references must point to existing nodes
    if (!nodeIds.has(e.source as string)) return false;
    if (!nodeIds.has(e.target as string)) return false;
  }

  return true;
}

/**
 * Reads a File object and parses/validates it as a PRTTree.
 */
export function importTreeFromFile(file: File): Promise<ImportResult> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result as string);
        if (!validatePRTTree(parsed)) {
          resolve({
            ok: false,
            error: 'File does not contain a valid PRT tree. Expected fields: id, title, goal, successCriteria, nodes, edges, createdAt, updatedAt. Check that node types are valid and edge references point to existing nodes.',
          });
          return;
        }
        resolve({ ok: true, tree: parsed as PRTTree });
      } catch {
        resolve({ ok: false, error: 'File is not valid JSON.' });
      }
    };
    reader.onerror = () => {
      resolve({ ok: false, error: 'Failed to read file.' });
    };
    reader.readAsText(file);
  });
}
