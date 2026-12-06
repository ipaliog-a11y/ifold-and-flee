import type { Action, Cell, Dir, GameState, GuardState, LevelDef, StepResult } from './types';

export type { Action, Cell, Dir, GameState, LevelDef };

export const DIRS: Record<Dir, Cell> = {
  N: { x: 0, y: 1 },
  E: { x: 1, y: 0 },
  S: { x: 0, y: -1 },
  W: { x: -1, y: 0 },
};

export const DIR_LIST: readonly Dir[] = ['N', 'E', 'S', 'W'];

export function sameCell(a: Cell, b: Cell): boolean {
  return a.x === b.x && a.y === b.y;
}

export function cellKey(cell: Cell): string {
  return `${cell.x},${cell.y}`;
}

export function addDir(cell: Cell, dir: Dir): Cell {
  const step = DIRS[dir];
  return { x: cell.x + step.x, y: cell.y + step.y };
}

export function manhattan(a: Cell, b: Cell): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

export function facingOf(from: Cell, to: Cell): Dir {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'E' : 'W';
  return dy > 0 ? 'N' : 'S';
}

export function cloneState(state: GameState): GameState {
  return {
    levelId: state.levelId,
    courier: { ...state.courier },
    hinges: { ...state.hinges },
    guards: state.guards.map((guard) => ({ ...guard, at: { ...guard.at } })),
    status: state.status,
    lose: state.lose,
    turn: state.turn,
  };
}

export function createState(level: LevelDef): GameState {
  const hinges: Record<string, 0 | 1> = {};
  for (const hinge of level.hinges) hinges[hinge.id] = hinge.start;
  return {
    levelId: level.id,
    courier: { ...level.start },
    hinges,
    guards: level.guards.map((guard) => ({
      id: guard.id,
      at: { ...guard.at },
      facing: guard.facing,
      patrolIndex: guard.patrolIndex,
      dir: guard.dir,
    })),
    status: 'play',
    lose: null,
    turn: 0,
  };
}

export function walkableSet(level: LevelDef, hinges: Record<string, 0 | 1>): Set<string> {
  const open = new Set<string>();
  for (const cell of level.streets) open.add(cellKey(cell));
  for (const hinge of level.hinges) {
    const pose = hinges[hinge.id] ?? hinge.start;
    open.add(cellKey(hinge.covers[pose]));
  }
  return open;
}

export function isWalkable(level: LevelDef, hinges: Record<string, 0 | 1>, cell: Cell): boolean {
  return walkableSet(level, hinges).has(cellKey(cell));
}

export function guardSees(guard: GuardState, courier: Cell, open: Set<string>, limit = 24): boolean {
  let cursor = guard.at;
  for (let i = 0; i < limit; i += 1) {
    cursor = addDir(cursor, guard.facing);
    if (!open.has(cellKey(cursor))) return false;
    if (sameCell(cursor, courier)) return true;
  }
  return false;
}

/** Squares a guard can currently see, nearest first. */
export function sightLine(guard: GuardState, open: Set<string>, limit = 24): Cell[] {
  const cells: Cell[] = [];
  let cursor = guard.at;
  for (let i = 0; i < limit; i += 1) {
    cursor = addDir(cursor, guard.facing);
    if (!open.has(cellKey(cursor))) break;
    cells.push({ ...cursor });
  }
  return cells;
}

function seenByAny(guards: GuardState[], courier: Cell, open: Set<string>): boolean {
  return guards.some((guard) => guardSees(guard, courier, open));
}

function advanceGuard(level: LevelDef, guard: GuardState, open: Set<string>): GuardState {
  const def = level.guards.find((entry) => entry.id === guard.id);
  if (!def || def.patrol.length <= 1) return guard;

  const attempt = (dir: 1 | -1): { index: number; cell: Cell } | null => {
    const index = guard.patrolIndex + dir;
    if (index < 0 || index >= def.patrol.length) return null;
    const cell = def.patrol[index];
    if (manhattan(guard.at, cell) !== 1) return null;
    if (!open.has(cellKey(cell))) return null;
    return { index, cell };
  };

  let dir = guard.dir;
  let step = attempt(dir);
  if (!step) {
    dir = dir === 1 ? -1 : 1;
    step = attempt(dir);
  }
  if (!step) return { ...guard, dir, at: { ...guard.at } };
  return {
    ...guard,
    at: { ...step.cell },
    patrolIndex: step.index,
    dir,
    facing: facingOf(guard.at, step.cell),
  };
}

function withTurn(state: GameState, status: GameState['status'], lose: GameState['lose']): GameState {
  return { ...state, status, lose, turn: state.turn + 1 };
}

/** Player action has already been written onto `state`. Guards then answer. */
function resolve(level: LevelDef, state: GameState): GameState {
  const open = walkableSet(level, state.hinges);
  if (state.guards.some((guard) => sameCell(guard.at, state.courier))) {
    return withTurn(state, 'lose', 'caught');
  }
  if (sameCell(state.courier, level.exit)) return withTurn(state, 'win', null);
  if (seenByAny(state.guards, state.courier, open)) return withTurn(state, 'lose', 'spotted');

  const guards = state.guards.map((guard) => advanceGuard(level, guard, open));
  const moved: GameState = { ...state, guards };
  if (guards.some((guard) => sameCell(guard.at, moved.courier))) return withTurn(moved, 'lose', 'caught');
  if (seenByAny(guards, moved.courier, open)) return withTurn(moved, 'lose', 'spotted');
  return withTurn(moved, 'play', null);
}

function describe(state: GameState, calm: string): string {
  if (state.status === 'win') return 'The letter drops through the slot.';
  if (state.lose === 'spotted') return 'A guard has a clear line down the street.';
  if (state.lose === 'caught') return 'A guard reaches your square.';
  return calm;
}

export function apply(level: LevelDef, state: GameState, action: Action): StepResult {
  if (state.status !== 'play') {
    return { state, changed: false, note: 'This sheet has already settled.' };
  }

  if (action.type === 'fold') {
    const hinge = level.hinges.find((entry) => entry.id === action.hingeId);
    if (!hinge) return { state, changed: false, note: 'That hinge is not on this sheet.' };
    const pose = state.hinges[hinge.id] ?? hinge.start;
    const lifting = hinge.covers[pose];
    const occupied =
      sameCell(lifting, state.courier) || state.guards.some((guard) => sameCell(guard.at, lifting));
    if (occupied) return { state, changed: false, note: 'Someone is standing on that sheet.' };
    const next = cloneState(state);
    next.hinges[hinge.id] = pose === 0 ? 1 : 0;
    const resolved = resolve(level, next);
    return {
      state: resolved,
      changed: true,
      note: describe(resolved, `${hinge.name} folds over. One street closes, another opens.`),
    };
  }

  if (action.type === 'wait') {
    const resolved = resolve(level, cloneState(state));
    return { state: resolved, changed: true, note: describe(resolved, 'You hold still. The guards take their step.') };
  }

  const dest = addDir(state.courier, action.dir);
  if (!isWalkable(level, state.hinges, dest)) {
    return { state, changed: false, note: 'That gap is open paper air.' };
  }
  const next = cloneState(state);
  next.courier = dest;
  const resolved = resolve(level, next);
  return { state: resolved, changed: true, note: describe(resolved, 'One square along the paper street.') };
}

export function neighborMoves(level: LevelDef, state: GameState): { dir: Dir; cell: Cell }[] {
  if (state.status !== 'play') return [];
  const open = walkableSet(level, state.hinges);
  const moves: { dir: Dir; cell: Cell }[] = [];
  for (const dir of DIR_LIST) {
    const cell = addDir(state.courier, dir);
    if (open.has(cellKey(cell))) moves.push({ dir, cell });
  }
  return moves;
}

export function hingeAt(level: LevelDef, cell: Cell): string | null {
  for (const hinge of level.hinges) {
    if (hinge.covers.some((cover) => sameCell(cover, cell))) return hinge.id;
  }
  return null;
}

export function validateLevel(level: LevelDef): string[] {
  const errors: string[] = [];
  const inside = (cell: Cell) => cell.x >= 0 && cell.y >= 0 && cell.x < level.width && cell.y < level.height;
  const streets = new Set<string>();
  for (const cell of level.streets) {
    const key = cellKey(cell);
    if (streets.has(key)) errors.push(`duplicate street ${key}`);
    streets.add(key);
    if (!inside(cell)) errors.push(`street ${key} out of bounds`);
  }
  if (!streets.has(cellKey(level.start))) errors.push('start is not a fixed street');
  if (!streets.has(cellKey(level.exit))) errors.push('exit is not a fixed street');
  if (sameCell(level.start, level.exit)) errors.push('start and exit are the same square');

  const covers = new Set<string>();
  const ids = new Set<string>();
  for (const hinge of level.hinges) {
    if (ids.has(hinge.id)) errors.push(`duplicate hinge ${hinge.id}`);
    ids.add(hinge.id);
    const [a, b] = hinge.covers;
    if (!inside(a) || !inside(b)) errors.push(`${hinge.id} leaves the sheet`);
    if (manhattan(a, b) !== 1) errors.push(`${hinge.id} covers must share an edge`);
    for (const cell of hinge.covers) {
      const key = cellKey(cell);
      if (streets.has(key)) errors.push(`${hinge.id} overlaps street ${key}`);
      if (covers.has(key)) errors.push(`${hinge.id} overlaps another hinge at ${key}`);
      covers.add(key);
    }
  }

  const state = createState(level);
  const open = walkableSet(level, state.hinges);
  for (const guard of level.guards) {
    if (!sameCell(guard.at, guard.patrol[guard.patrolIndex] ?? { x: -99, y: -99 })) {
      errors.push(`${guard.id} does not start on its patrol index`);
    }
    if (!open.has(cellKey(guard.at))) errors.push(`${guard.id} starts off a street`);
    if (sameCell(guard.at, level.start)) errors.push(`${guard.id} starts on the courier`);
    for (let i = 1; i < guard.patrol.length; i += 1) {
      if (manhattan(guard.patrol[i - 1], guard.patrol[i]) !== 1) {
        errors.push(`${guard.id} patrol step ${i} is not one square`);
      }
    }
  }
  return errors;
}
