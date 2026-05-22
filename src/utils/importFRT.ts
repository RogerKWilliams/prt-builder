/**
 * Import utility for FRT Builder JSON files.
 * Extracts injection nodes (core and supplementary) as IO candidates.
 */

import { checkSchemaVersion } from './importJson.ts';

export type FRTImportInjection = {
  id: string;
  text: string;
  injectionKind: 'core' | 'supplementary';
};

export type FRTImportResult =
  | { ok: true; treeTitle: string; injections: FRTImportInjection[] }
  | { ok: false; error: string };

function validateFRTTree(data: unknown): boolean {
  if (typeof data !== 'object' || data === null) return false;
  const obj = data as Record<string, unknown>;
  if (typeof obj.id !== 'string') return false;
  if (!Array.isArray(obj.nodes)) return false;
  for (const node of obj.nodes) {
    if (typeof node !== 'object' || node === null) return false;
    const n = node as Record<string, unknown>;
    if (typeof n.id !== 'string' || typeof n.text !== 'string' || typeof n.type !== 'string') {
      return false;
    }
  }
  return true;
}

export function importFRTFromFile(file: File): Promise<FRTImportResult> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result as string);
        const schema = checkSchemaVersion(parsed);
        if (!schema.ok) {
          resolve({ ok: false, error: schema.error });
          return;
        }
        if (!validateFRTTree(parsed)) {
          resolve({
            ok: false,
            error: 'File does not contain a valid FRT. Expected fields: id, nodes (array with id, text, type).',
          });
          return;
        }
        const nodes = parsed.nodes as Array<Record<string, unknown>>;
        const injections: FRTImportInjection[] = nodes
          .filter((n) => n.type === 'injection')
          .map((n) => ({
            id: n.id as string,
            text: n.text as string,
            injectionKind: (n.injectionKind === 'supplementary' ? 'supplementary' : 'core'),
          }));

        if (injections.length === 0) {
          resolve({
            ok: false,
            error: 'FRT file contains no injection nodes. Make sure the FRT has at least one injection.',
          });
          return;
        }

        resolve({
          ok: true,
          treeTitle: (parsed.title as string) ?? 'Untitled FRT',
          injections,
        });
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
