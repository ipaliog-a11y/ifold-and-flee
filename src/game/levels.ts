import type { Cell, LevelDef } from './types';

function cells(pairs: readonly (readonly [number, number])[]): Cell[] {
  return pairs.map(([x, y]) => ({ x, y }));
}

/**
 * Three authored sheets. Folding is the only way a gap becomes a street:
 * each hinge is one piece of card that can lie on exactly one of two squares.
 */
export const LEVELS: readonly LevelDef[] = [
  {
    id: 'crease',
    index: 0,
    title: 'First Crease',
    kicker: 'Sheet 1',
    blurb: 'Swing the street across the canal.',
    coach:
      'The brass sheet is lying in the canal. Fold Bridge so it spans the gap, then walk to the red post. The guard watches only the right-hand lane.',
    width: 5,
    height: 5,
    streets: cells([
      [0, 0],
      [0, 1],
      [0, 2],
      [2, 2],
      [2, 3],
      [2, 4],
      [3, 2],
      [3, 1],
      [3, 0],
    ]),
    hinges: [
      {
        id: 'bridge',
        name: 'Bridge',
        covers: [
          { x: 1, y: 2 },
          { x: 1, y: 1 },
        ],
        start: 1,
      },
    ],
    start: { x: 0, y: 0 },
    exit: { x: 2, y: 4 },
    guards: [
      {
        id: 'lane',
        name: 'Lane',
        at: { x: 3, y: 0 },
        facing: 'N',
        patrol: [{ x: 3, y: 0 }],
        patrolIndex: 0,
        dir: 1,
      },
    ],
    buildings: [
      { x: -1.55, z: 1.15, w: 1.2, d: 1.25, h: 1.25, kind: 'shop', awning: true },
      { x: -1.4, z: 3.35, w: 1.05, d: 1.15, h: 1.85, kind: 'tall', awning: false },
      { x: 0.85, z: 5.25, w: 1.45, d: 0.95, h: 1.15, kind: 'post', awning: true },
      { x: 3.15, z: 5.2, w: 1.2, d: 0.9, h: 1.55, kind: 'cream', awning: false },
      { x: 5.2, z: 2.55, w: 1.05, d: 1.35, h: 1.7, kind: 'ink', awning: true },
      { x: 5.15, z: 0.35, w: 1.0, d: 1.05, h: 1.05, kind: 'shop', awning: true },
      { x: 1.2, z: -1.2, w: 1.55, d: 0.82, h: 0.62, kind: 'cream', awning: true },
    ],
    trees: [
      { x: -0.75, z: 4.65, scale: 1.05, variant: 0 },
      { x: 4.55, z: 4.15, scale: 0.95, variant: 1 },
      { x: 4.7, z: 1.15, scale: 0.8, variant: 2 },
      { x: 2.35, z: -0.55, scale: 0.85, variant: 3 },
    ],
    lamps: [
      { x: 0.18, z: 2.82 },
      { x: 3.78, z: 2.18 },
      { x: 2.18, z: 4.78 },
    ],
    props: [
      { kind: 'boat', x: 1.55, z: 0.42, variant: 0 },
      { kind: 'boat', x: 4.35, z: 3.4, variant: 1 },
      { kind: 'crate', x: 4.55, z: 0.55, variant: 0 },
      { kind: 'planter', x: -0.35, z: 0.35, variant: 0 },
    ],
  },
  {
    id: 'sheet',
    index: 1,
    title: 'One Sheet',
    kicker: 'Sheet 2',
    blurb: 'Laying a street down lifts it somewhere else.',
    coach:
      'Lane and Span are each one piece of card. Fold both so your path runs north of the patrol. Until Span lifts, the guard can see straight along the bottom street.',
    width: 6,
    height: 6,
    streets: cells([
      [0, 0],
      [0, 1],
      [0, 2],
      [1, 2],
      [2, 4],
      [2, 5],
      [3, 2],
      [4, 2],
      [5, 2],
    ]),
    hinges: [
      {
        id: 'lane',
        name: 'Lane',
        covers: [
          { x: 1, y: 3 },
          { x: 0, y: 3 },
        ],
        start: 1,
      },
      {
        id: 'span',
        name: 'Span',
        covers: [
          { x: 2, y: 3 },
          { x: 2, y: 2 },
        ],
        start: 1,
      },
    ],
    start: { x: 0, y: 0 },
    exit: { x: 2, y: 5 },
    guards: [
      {
        id: 'beat',
        name: 'Beat',
        at: { x: 5, y: 2 },
        facing: 'W',
        patrol: [
          { x: 5, y: 2 },
          { x: 4, y: 2 },
          { x: 3, y: 2 },
          { x: 2, y: 2 },
        ],
        patrolIndex: 0,
        dir: 1,
      },
    ],
    buildings: [
      { x: -1.6, z: 1.4, w: 1.15, d: 1.4, h: 1.45, kind: 'shop', awning: true },
      { x: -1.45, z: 3.7, w: 1.1, d: 1.2, h: 2.05, kind: 'tall', awning: false },
      { x: 0.7, z: 6.25, w: 1.6, d: 0.95, h: 1.2, kind: 'post', awning: true },
      { x: 3.4, z: 6.2, w: 1.35, d: 0.9, h: 1.65, kind: 'ink', awning: false },
      { x: 6.25, z: 3.5, w: 1.05, d: 1.45, h: 1.85, kind: 'shop', awning: true },
      { x: 6.2, z: 0.85, w: 1.0, d: 1.15, h: 1.15, kind: 'cream', awning: true },
      { x: 3.3, z: -1.15, w: 1.7, d: 0.8, h: 0.58, kind: 'cream', awning: true },
      { x: 3.65, z: 0.85, w: 0.9, d: 0.72, h: 0.68, kind: 'shop', awning: true },
    ],
    trees: [
      { x: 5.45, z: 5.15, scale: 1.1, variant: 1 },
      { x: -0.7, z: 5.35, scale: 0.9, variant: 0 },
      { x: 4.55, z: 0.55, scale: 0.85, variant: 2 },
      { x: 0.55, z: -0.6, scale: 0.8, variant: 4 },
    ],
    lamps: [
      { x: 0.2, z: 2.2 },
      { x: 1.8, z: 4.2 },
      { x: 5.15, z: 2.75 },
      { x: 3.2, z: 5.75 },
    ],
    props: [
      { kind: 'crate', x: 4.45, z: 1.15, variant: 1 },
      { kind: 'crate', x: 5.45, z: 1.25, variant: 0 },
      { kind: 'planter', x: 3.55, z: 5.45, variant: 1 },
      { kind: 'boat', x: 3.4, z: 3.55, variant: 0 },
    ],
  },
  {
    id: 'lantern',
    index: 2,
    title: 'Behind the Lantern',
    kicker: 'Sheet 3',
    blurb: 'Cross after the chevrons pass, and leave before they swing back.',
    coach:
      'Chevrons are a guard’s view, and they only point one way. Step onto the middle row once they have walked past, fold Step, and leave north before they turn. Fold Screen to cut the standing guard’s line, then deliver.',
    width: 6,
    height: 7,
    streets: cells([
      [0, 0],
      [1, 0],
      [2, 0],
      [2, 1],
      [0, 2],
      [1, 2],
      [2, 2],
      [3, 2],
      [4, 2],
      [5, 2],
      [2, 4],
      [2, 5],
      [2, 6],
      [4, 6],
      [5, 6],
      [4, 5],
      [5, 5],
    ]),
    hinges: [
      {
        id: 'step',
        name: 'Step',
        covers: [
          { x: 2, y: 3 },
          { x: 1, y: 3 },
        ],
        start: 1,
      },
      {
        id: 'screen',
        name: 'Screen',
        covers: [
          { x: 3, y: 6 },
          { x: 3, y: 5 },
        ],
        start: 1,
      },
    ],
    start: { x: 0, y: 0 },
    exit: { x: 5, y: 6 },
    guards: [
      {
        id: 'lantern',
        name: 'Lantern',
        at: { x: 0, y: 2 },
        facing: 'E',
        patrol: [
          { x: 0, y: 2 },
          { x: 1, y: 2 },
          { x: 2, y: 2 },
          { x: 3, y: 2 },
          { x: 4, y: 2 },
          { x: 5, y: 2 },
        ],
        patrolIndex: 0,
        dir: 1,
      },
      {
        id: 'west',
        name: 'West',
        at: { x: 5, y: 5 },
        facing: 'W',
        patrol: [{ x: 5, y: 5 }],
        patrolIndex: 0,
        dir: 1,
      },
    ],
    buildings: [
      { x: -1.65, z: 1.2, w: 1.2, d: 1.35, h: 1.4, kind: 'shop', awning: true },
      { x: -1.5, z: 3.6, w: 1.1, d: 1.25, h: 2.15, kind: 'tall', awning: false },
      { x: -1.35, z: 5.7, w: 1.05, d: 1.05, h: 1.55, kind: 'ink', awning: true },
      { x: 1.15, z: 7.25, w: 1.5, d: 0.95, h: 1.25, kind: 'post', awning: true },
      { x: 3.7, z: 7.3, w: 1.45, d: 0.9, h: 1.75, kind: 'cream', awning: false },
      { x: 6.3, z: 4.6, w: 1.05, d: 1.5, h: 2.0, kind: 'ink', awning: false },
      { x: 6.25, z: 1.5, w: 1.0, d: 1.25, h: 1.2, kind: 'shop', awning: true },
      { x: 2.6, z: -1.15, w: 1.8, d: 0.78, h: 0.55, kind: 'cream', awning: true },
    ],
    trees: [
      { x: 5.5, z: 6.45, scale: 1, variant: 2 },
      { x: -0.65, z: 0.4, scale: 0.9, variant: 0 },
      { x: 6.55, z: 3.1, scale: 0.85, variant: 1 },
      { x: 0.4, z: 6.55, scale: 1.05, variant: 3 },
      { x: 1.3, z: -0.55, scale: 0.75, variant: 4 },
    ],
    lamps: [
      { x: 0.2, z: 0.8 },
      { x: 2.8, z: 2.2 },
      { x: 5.15, z: 4.2 },
      { x: 4.2, z: 6.75 },
      { x: 1.2, z: 4.8 },
    ],
    props: [
      { kind: 'crate', x: 0.55, z: 1.15, variant: 0 },
      { kind: 'planter', x: 5.45, z: 6.15, variant: 1 },
      { kind: 'boat', x: 3.45, z: 0.55, variant: 1 },
      { kind: 'boat', x: 4.4, z: 3.45, variant: 0 },
    ],
  },
];

export function levelByIndex(index: number): LevelDef {
  const level = LEVELS[index];
  if (!level) throw new Error(`No sheet ${index}`);
  return level;
}
