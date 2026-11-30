import { emptyProject } from './defaults';
import { SCHEMA_VERSION, type Project } from './types';

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** Fill in any settings missing from `raw` using `base`; arrays are taken as-is. */
function fill<T>(base: T, raw: unknown): T {
  if (!isObj(base) || !isObj(raw)) return (raw === undefined ? base : (raw as T));
  const out: Record<string, unknown> = { ...base };
  for (const [k, v] of Object.entries(raw)) {
    const b = (base as Record<string, unknown>)[k];
    out[k] = isObj(b) && isObj(v) ? fill(b, v) : v;
  }
  return out as T;
}

export class ProjectFileError extends Error {}

/** Turn parsed JSON (any older schema) into a current Project. */
export function migrate(raw: unknown): Project {
  if (!isObj(raw) || !Array.isArray(raw.tasks) || !isObj(raw.meta))
    throw new ProjectFileError('This file is not a Planner project.');
  const version = typeof raw.schemaVersion === 'number' ? raw.schemaVersion : 0;
  if (version > SCHEMA_VERSION)
    throw new ProjectFileError('This project was saved by a newer version of Planner. Please download the latest Planner.html.');
  // Future: if (version < 2) { ...transform raw... }
  const mode = raw.mode === 'simple' ? 'simple' : 'complete';
  const p = fill(emptyProject(mode), raw);
  p.schemaVersion = SCHEMA_VERSION;
  for (const t of p.tasks) {
    t.deps ??= [];
    t.segments ??= [{ start: 1, end: 1 }];
  }
  for (const m of p.milestones) m.deps ??= [];
  return p;
}
