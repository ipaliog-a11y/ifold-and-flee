export type Dir = 'N' | 'E' | 'S' | 'W';

export interface Cell {
  x: number;
  y: number;
}

export interface HingeDef {
  id: string;
  /** Short label for the paper controls. */
  name: string;
  /** Two orthogonal squares. Exactly one is covered. */
  covers: [Cell, Cell];
  /** Which cover is down when the sheet is first opened. */
  start: 0 | 1;
}

export interface GuardDef {
  id: string;
  name: string;
  at: Cell;
  facing: Dir;
  /** Orthogonal steps, walked back and forth. */
  patrol: Cell[];
  patrolIndex: number;
  dir: 1 | -1;
}

export type BuildingKind = 'shop' | 'tall' | 'post' | 'ink' | 'cream';

export interface BuildingDef {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  kind: BuildingKind;
  awning: boolean;
}

export interface TreeDef {
  x: number;
  z: number;
  scale: number;
  variant: number;
}

export interface LampDef {
  x: number;
  z: number;
}

export interface PropDef {
  kind: 'boat' | 'crate' | 'planter';
  x: number;
  z: number;
  variant: number;
}

export interface LevelDef {
  id: string;
  index: number;
  title: string;
  kicker: string;
  blurb: string;
  coach: string;
  width: number;
  height: number;
  streets: Cell[];
  hinges: HingeDef[];
  start: Cell;
  exit: Cell;
  guards: GuardDef[];
  buildings: BuildingDef[];
  trees: TreeDef[];
  lamps: LampDef[];
  props: PropDef[];
}

export interface GuardState {
  id: string;
  at: Cell;
  facing: Dir;
  patrolIndex: number;
  dir: 1 | -1;
}

export interface GameState {
  levelId: string;
  courier: Cell;
  hinges: Record<string, 0 | 1>;
  guards: GuardState[];
  status: 'play' | 'win' | 'lose';
  lose: 'spotted' | 'caught' | null;
  turn: number;
}

export type Action =
  | { type: 'move'; dir: Dir }
  | { type: 'fold'; hingeId: string }
  | { type: 'wait' };

export interface StepResult {
  state: GameState;
  changed: boolean;
  note: string;
}
