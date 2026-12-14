export * from './types.js';
export * from './validation.js';
export { spec } from './spec.js';
import { spec } from './spec.js';
import type { EntitySpec } from './types.js';

export function getEntity(name: string): EntitySpec | undefined {
  return spec.entities.find((e) => e.name === name);
}
export * from './acces.js';
