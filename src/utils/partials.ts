import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Read an extracted WordPress HTML partial (build-time only).
 * Paths are relative to the project root; the build always runs from there.
 */
export function readPartial(relPath: string): string {
  return readFileSync(join(process.cwd(), relPath), 'utf8');
}
