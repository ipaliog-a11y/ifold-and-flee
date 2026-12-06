import * as THREE from 'three';
import './style.css';
import { Foley } from './audio/foley';
import { LEVELS, levelByIndex } from './game/levels';
import { apply, cloneState, createState, hingeAt, neighborMoves, sameCell, type Action, type GameState } from './game/rules';
import { Stage } from './render/stage';
import { Hud } from './ui/hud';

const canvasEl = document.querySelector<HTMLCanvasElement>('#view');
const hudEl = document.querySelector<HTMLElement>('#hud');
if (!canvasEl || !hudEl) throw new Error('Fold & Flee is missing its page');
const canvas: HTMLCanvasElement = canvasEl;
const hudRoot: HTMLElement = hudEl;

const stage = new Stage(canvas);
const foley = new Foley();
const history: GameState[] = [];
let levelIndex = 0;
let level = levelByIndex(0);
let state = createState(level);
let begun = false;
let selected = level.hinges[0]?.id ?? null;
let coachOn = true;

const motionMedia = window.matchMedia('(prefers-reduced-motion: reduce)');
let reduced = readMotion();
let muted = readFlag('fold-flee-mute');

const hud = new Hud(hudRoot, {
  onBegin: begin,
  onFold: (id) => act({ type: 'fold', hingeId: id }),
  onUndo: undo,
  onWait: () => act({ type: 'wait' }),
  onReset: reset,
  onMute: toggleMute,
  onMotion: toggleMotion,
  onNext: nextSheet,
  onRetry: reset,
  onLevel: (index) => goto(index),
  onHint: () => {
    coachOn = true;
    hud.showCoach(level.coach);
  },
  onCoachHide: () => {
    coachOn = false;
  },
  onHelp: () => undefined,
});

stage.setReduced(reduced);
stage.load(level, state);
stage.setSelected(selected);
stage.start();
paint(true);
hud.setAudio(muted);
hud.setMotion(reduced);
foley.setMuted(muted);
resize();
window.addEventListener('resize', resize);
window.addEventListener('keydown', onKey, { capture: true });
canvas.addEventListener('pointerdown', onPointer);

function begin(): void {
  begun = true;
  foley.unlock();
  hud.begin();
  coachOn = window.matchMedia('(min-width: 721px)').matches;
  if (coachOn) hud.showCoach(level.coach);
  else hud.hideCoach();
}

function act(action: Action): void {
  if (!begun || hud.helpOpen || state.status !== 'play') return;
  foley.unlock();
  const result = apply(level, state, action);
  hud.note(result.note);
  if (!result.changed) {
    foley.tap();
    return;
  }
  history.push(cloneState(state));
  if (history.length > 200) history.shift();
  state = result.state;
  if (action.type === 'fold') {
    selected = action.hingeId;
    stage.setSelected(selected);
    foley.fold();
  } else if (action.type === 'move') foley.step();
  else foley.tap();
  if (state.status === 'win') foley.win();
  if (state.status === 'lose') foley.lose();
  stage.sync(state, reduced);
  paint(false);
  if (state.status !== 'play') hud.focusNext();
}

function undo(): void {
  if (!begun) return;
  const previous = history.pop();
  if (!previous) {
    hud.note('Nothing to undo on this sheet.');
    foley.tap();
    return;
  }
  state = previous;
  stage.sync(state, reduced);
  foley.tap();
  hud.note('The last turn lifts back off the page.');
  paint(false);
}

function reset(): void {
  if (!begun) return;
  history.length = 0;
  state = createState(level);
  selected = level.hinges[0]?.id ?? null;
  stage.setSelected(selected);
  stage.sync(state, true);
  foley.tap();
  hud.note('The sheet is back to its first fold.');
  coachOn = true;
  paint(false);
}

function goto(index: number): void {
  if (!begun) return;
  levelIndex = (index + LEVELS.length) % LEVELS.length;
  level = levelByIndex(levelIndex);
  history.length = 0;
  state = createState(level);
  selected = level.hinges[0]?.id ?? null;
  coachOn = true;
  stage.load(level, state);
  stage.setSelected(selected);
  hud.note(level.blurb);
  paint(false);
  resize();
}

function nextSheet(): void {
  goto(levelIndex + 1);
}

function toggleMute(): void {
  muted = !muted;
  foley.unlock();
  foley.setMuted(muted);
  hud.setAudio(muted);
  writeFlag('fold-flee-mute', muted);
}

function toggleMotion(): void {
  reduced = !reduced;
  stage.setReduced(reduced);
  hud.setMotion(reduced);
  try {
    localStorage.setItem('fold-flee-motion', reduced ? 'calm' : 'full');
  } catch {
    /* private mode */
  }
}

function paint(snapNote: boolean): void {
  hud.render(level, state, selected);
  if (coachOn && state.status === 'play') hud.showCoach(level.coach);
  if (snapNote) hud.note(level.blurb);
}

function onPointer(event: PointerEvent): void {
  if (!begun || hud.helpOpen || state.status !== 'play') return;
  const rect = canvas.getBoundingClientRect();
  const ndc = new THREE.Vector2(
    ((event.clientX - rect.left) / rect.width) * 2 - 1,
    -((event.clientY - rect.top) / rect.height) * 2 + 1,
  );
  const hit = stage.pick(ndc);
  if (!hit) {
    hud.note('Tap a street, or a brass hinge.');
    return;
  }
  if (hit.kind === 'pin' && hit.hingeId) {
    selected = hit.hingeId;
    stage.setSelected(selected);
    hud.render(level, state, selected);
    act({ type: 'fold', hingeId: hit.hingeId });
    return;
  }
  const cell = { x: hit.x, y: hit.y };
  const step = neighborMoves(level, state).find((entry) => sameCell(entry.cell, cell));
  if (step) {
    act({ type: 'move', dir: step.dir });
    return;
  }
  const hingeId = hingeAt(level, cell);
  if (hingeId) {
    selected = hingeId;
    stage.setSelected(selected);
    hud.render(level, state, selected);
    act({ type: 'fold', hingeId });
    return;
  }
  hud.note('You can only step one square.');
}

function onKey(event: KeyboardEvent): void {
  const key = event.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key) || event.key === ' ') {
    event.preventDefault();
  }
  if (!begun) {
    if (key === 'enter') {
      event.preventDefault();
      begin();
    }
    return;
  }
  if (key === 'escape' && hud.helpOpen) {
    hud.setHelp(false);
    return;
  }
  if (hud.helpOpen) return;
  if (key === 'z' || key === 'backspace') {
    event.preventDefault();
    undo();
    return;
  }
  if (key === 'r') {
    reset();
    return;
  }
  if (key === 'm') {
    toggleMute();
    return;
  }
  if (key === 'n') {
    toggleMotion();
    return;
  }
  if (key === '?' || key === 'h') {
    hud.setHelp(true);
    return;
  }
  if (state.status !== 'play') return;
  const arrows: Record<string, Action> = {
    arrowup: { type: 'move', dir: 'N' },
    w: { type: 'move', dir: 'N' },
    arrowright: { type: 'move', dir: 'E' },
    d: { type: 'move', dir: 'E' },
    arrowdown: { type: 'move', dir: 'S' },
    s: { type: 'move', dir: 'S' },
    arrowleft: { type: 'move', dir: 'W' },
    a: { type: 'move', dir: 'W' },
  };
  if (key === ' ' || key === 'spacebar') {
    act({ type: 'wait' });
    return;
  }
  if (arrows[key]) {
    act(arrows[key]);
    return;
  }
  if (key === 'q' || key === 'e') {
    const ids = level.hinges.map((hinge) => hinge.id);
    const index = Math.max(0, ids.indexOf(selected ?? ids[0] ?? ''));
    const delta = key === 'q' ? -1 : 1;
    selected = ids[(index + delta + ids.length) % ids.length] ?? null;
    stage.setSelected(selected);
    hud.render(level, state, selected);
    return;
  }
  if (key === 'f' && selected) {
    act({ type: 'fold', hingeId: selected });
    return;
  }
  const numeric = Number(key);
  if (numeric >= 1 && numeric <= level.hinges.length) {
    const hinge = level.hinges[numeric - 1];
    if (hinge) act({ type: 'fold', hingeId: hinge.id });
  }
}

function resize(): void {
  stage.resize(canvas.clientWidth, canvas.clientHeight);
}

function readFlag(key: string): boolean {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function writeFlag(key: string, value: boolean): void {
  try {
    localStorage.setItem(key, value ? '1' : '0');
  } catch {
    /* private mode */
  }
}

function readMotion(): boolean {
  try {
    const stored = localStorage.getItem('fold-flee-motion');
    if (stored === 'calm') return true;
    if (stored === 'full') return false;
  } catch {
    /* private mode */
  }
  return motionMedia.matches;
}
