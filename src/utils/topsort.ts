export class CycleError extends Error {
  constructor(public cycle: string[]) {
    super(`Circular dependency detected: ${cycle.join(" -> ")}`);
  }
}

/**
 * Kahn's-algorithm-style topological sort.
 * `deps` maps a node id to the ids it depends on (must be computed first).
 * Returns ids in an order where every dependency comes before its dependent.
 * Nodes not present as keys in `deps` are treated as having no dependencies.
 */
export function topSort(ids: string[], deps: Record<string, string[]>): string[] {
  const visited = new Set<string>();
  const inProgress = new Set<string>();
  const order: string[] = [];

  function visit(id: string, path: string[]) {
    if (visited.has(id)) return;
    if (inProgress.has(id)) throw new CycleError([...path, id]);
    inProgress.add(id);
    for (const dep of deps[id] ?? []) {
      if (!ids.includes(dep)) continue; // ignore refs to unknown ids here; caller validates separately
      visit(dep, [...path, id]);
    }
    inProgress.delete(id);
    visited.add(id);
    order.push(id);
  }

  for (const id of ids) visit(id, []);
  return order;
}
