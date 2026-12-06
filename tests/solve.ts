import { apply, cellKey, createState, type Action, type GameState, type LevelDef } from '../src/game/rules';
import { DIR_LIST } from '../src/game/rules';

function keyOf(state: GameState): string {
  const hinges = Object.keys(state.hinges)
    .sort()
    .map((id) => `${id}:${state.hinges[id]}`)
    .join('|');
  const guards = state.guards
    .map((guard) => `${guard.id}:${cellKey(guard.at)}:${guard.facing}:${guard.patrolIndex}:${guard.dir}`)
    .join('|');
  return `${cellKey(state.courier)}#${hinges}#${guards}`;
}

/** Breadth-first search over the deterministic rules. Returns one shortest winning line. */
export function solve(level: LevelDef, allowFold = true, maxNodes = 20000): Action[] | null {
  const start = createState(level);
  const queue: { state: GameState; actions: Action[] }[] = [{ state: start, actions: [] }];
  const seen = new Set<string>([keyOf(start)]);
  let nodes = 0;

  while (queue.length > 0) {
    const current = queue.shift();
    if (!current) break;
    nodes += 1;
    if (nodes > maxNodes) return null;

    const actions: Action[] = [];
    if (allowFold) {
      for (const hinge of level.hinges) actions.push({ type: 'fold', hingeId: hinge.id });
    }
    for (const dir of DIR_LIST) actions.push({ type: 'move', dir });
    actions.push({ type: 'wait' });

    for (const action of actions) {
      const result = apply(level, current.state, action);
      if (!result.changed) continue;
      if (result.state.status === 'win') return [...current.actions, action];
      if (result.state.status === 'lose') continue;
      const key = keyOf(result.state);
      if (seen.has(key)) continue;
      seen.add(key);
      queue.push({ state: result.state, actions: [...current.actions, action] });
    }
  }
  return null;
}
