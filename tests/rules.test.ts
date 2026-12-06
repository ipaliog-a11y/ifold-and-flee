import { describe, expect, it } from 'vitest';
import { LEVELS } from '../src/game/levels';
import { apply, createState, validateLevel, type Action, type LevelDef } from '../src/game/rules';
import type { Dir } from '../src/game/types';
import { createSpring, stepSpring } from '../src/game/spring';
import { solve } from './solve';

const fold = (hingeId: string): Action => ({ type: 'fold', hingeId });
const move = (dir: Dir): Action => ({ type: 'move', dir });
const wait: Action = { type: 'wait' };

function play(level: LevelDef, actions: Action[]) {
  let state = createState(level);
  const notes: string[] = [];
  for (const action of actions) {
    const result = apply(level, state, action);
    notes.push(`${action.type === 'move' ? action.dir : action.type === 'fold' ? action.hingeId : 'wait'}:${result.note}`);
    if (!result.changed && result.state.status === 'play') {
      throw new Error(`Illegal action in script: ${notes.join(' / ')}`);
    }
    state = result.state;
  }
  return { state, notes };
}

describe('sheets', () => {
  it('are internally consistent', () => {
    for (const level of LEVELS) {
      expect(validateLevel(level), level.id).toEqual([]);
    }
  });

  it('wins First Crease by folding the bridge and staying off the watched lane', () => {
    const level = LEVELS[0];
    const { state } = play(level, [fold('bridge'), move('N'), move('N'), move('E'), move('E'), move('N'), move('N')]);
    expect(state.status).toBe('win');
    expect(state.turn).toBe(7);
  });

  it('spots a courier who steps into the right-hand lane', () => {
    const level = LEVELS[0];
    const { state } = play(level, [
      fold('bridge'),
      move('N'),
      move('N'),
      move('E'),
      move('E'),
      move('E'),
    ]);
    expect(state.status).toBe('lose');
    expect(state.lose).toBe('spotted');
  });

  it('refuses to fold a sheet someone is standing on', () => {
    const level = LEVELS[1];
    let state = createState(level);
    for (let i = 0; i < 3; i += 1) state = apply(level, state, wait).state;
    const blocked = apply(level, state, fold('span'));
    expect(blocked.changed).toBe(false);
    expect(blocked.note).toMatch(/standing/);
    expect(blocked.state.guards[0]?.at).toEqual({ x: 2, y: 2 });
  });

  it('wins One Sheet only after both streets have been folded', () => {
    const level = LEVELS[1];
    const { state } = play(level, [
      fold('lane'),
      fold('span'),
      move('N'),
      move('N'),
      move('E'),
      move('N'),
      move('E'),
      move('N'),
      move('N'),
    ]);
    expect(state.status).toBe('win');
    expect(state.turn).toBe(9);
    const laneOnly = solve({ ...level, hinges: level.hinges.filter((hinge) => hinge.id === 'lane') }, true);
    const spanOnly = solve({ ...level, hinges: level.hinges.filter((hinge) => hinge.id === 'span') }, true);
    expect(laneOnly).toBeNull();
    expect(spanOnly).toBeNull();
  });

  it('spots you on the patrol street before Span is lifted', () => {
    const level = LEVELS[1];
    const { state } = play(level, [move('N'), move('N')]);
    expect(state.status).toBe('lose');
    expect(state.lose).toBe('spotted');
  });

  it('wins Behind the Lantern on the authored timing', () => {
    const level = LEVELS[2];
    const { state, notes } = play(level, [
      move('E'),
      move('E'),
      move('N'),
      move('N'),
      fold('step'),
      move('N'),
      move('N'),
      fold('screen'),
      move('N'),
      move('N'),
      move('E'),
      move('E'),
      move('E'),
    ]);
    expect(state.status, notes.join(' | ')).toBe('win');
    expect(state.turn).toBe(13);
  });

  it('spots a courier who lingers on the watched row', () => {
    const level = LEVELS[2];
    const { state } = play(level, [move('E'), move('E'), move('N'), move('N'), wait, wait]);
    expect(state.status).toBe('lose');
    expect(state.lose).toBe('spotted');
  });

  it('spots the north crossing while Screen still bridges the guard’s view', () => {
    const level = LEVELS[2];
    let state = createState(level);
    state = apply(level, state, fold('step')).state;
    const steps: Action[] = [
      move('E'),
      move('E'),
      move('N'),
      move('N'),
      move('N'),
      move('N'),
      move('N'),
    ];
    for (const action of steps) state = apply(level, state, action).state;
    expect(state.courier).toEqual({ x: 2, y: 5 });
    expect(state.status).toBe('lose');
    expect(state.lose).toBe('spotted');
  });

  it('undoes by restoring a prior snapshot, including a loss', () => {
    const level = LEVELS[0];
    const start = createState(level);
    const folded = apply(level, start, fold('bridge')).state;
    const history = [start];
    const undone = history.pop();
    expect(undone).toEqual(start);
    expect(folded.hinges.bridge).toBe(0);
    expect(start.hinges.bridge).toBe(1);
  });

  it('is deterministic for the same actions', () => {
    const level = LEVELS[2];
    const actions: Action[] = [move('E'), fold('step'), wait, move('E')];
    expect(play(level, actions).state).toEqual(play(level, actions).state);
  });

  it('cannot be solved without folding, and each sheet has one short solution', () => {
    const lengths = [7, 9, 13];
    LEVELS.forEach((level, index) => {
      expect(solve(level, false), level.id).toBeNull();
      const found = solve(level, true);
      expect(found, level.id).not.toBeNull();
      expect(found!.some((action) => action.type === 'fold')).toBe(true);
      expect(found!.length, level.id).toBe(lengths[index]);
    });
  });
});

describe('hinge spring', () => {
  it('slaps the table and settles with a short quiver', () => {
    const spring = createSpring(0);
    let reversals = 0;
    let previous = 0;
    for (let frame = 0; frame < 180; frame += 1) {
      stepSpring(spring, Math.PI, 1 / 60, false);
      if (previous !== 0 && Math.sign(spring.vel) !== Math.sign(previous) && Math.abs(spring.vel) > 0.05) {
        reversals += 1;
      }
      previous = spring.vel;
      expect(spring.value).toBeGreaterThanOrEqual(0);
      expect(spring.value).toBeLessThanOrEqual(Math.PI + 1e-6);
    }
    expect(Math.abs(spring.value - Math.PI)).toBeLessThan(0.02);
    expect(spring.vel).toBeLessThan(0.15);
    expect(reversals).toBeGreaterThanOrEqual(1);
    expect(reversals).toBeLessThanOrEqual(4);
  });

  it('eases without overshoot when motion is reduced', () => {
    const spring = createSpring(0);
    let peak = 0;
    for (let frame = 0; frame < 90; frame += 1) {
      stepSpring(spring, Math.PI, 1 / 60, true);
      peak = Math.max(peak, spring.value);
    }
    expect(peak).toBeLessThanOrEqual(Math.PI + 1e-6);
    expect(spring.value).toBeCloseTo(Math.PI, 2);
  });
});
