import * as THREE from 'three';
import type { Cell, Dir, GameState, LevelDef } from '../game/types';
import { cellKey, guardSees, sameCell, sightLine, walkableSet } from '../game/rules';
import { createSpring, stepSpring, type Spring } from '../game/spring';
import { buildCourier, buildGuard, type Figure } from './actors';
import { createMaterialBag, paperMaterial, type MaterialBag } from './materials';
import { BUILDING_INK, PALETTE } from './palette';
import {
  awningTexture,
  canalTexture,
  createTextureBag,
  groundTexture,
  leafTexture,
  postTexture,
  roofTexture,
  streetTexture,
  stripeTexture,
  wallTexture,
  type TextureBag,
} from './textures';

const GROUND = 0.16;
const STREET = 0.055;
const CANAL = 0.022;

export interface PickHit {
  kind: 'pin' | 'cell';
  hingeId?: string;
  x: number;
  y: number;
}

interface HingeRig {
  id: string;
  anchor: THREE.Group;
  pivot: THREE.Group;
  swing: THREE.Group;
  axis: 'x' | 'z';
  spring: Spring;
  target: number;
  covers: [Cell, Cell];
  ghost: THREE.Object3D;
}

interface Mover {
  figure: Figure;
  from: THREE.Vector3;
  to: THREE.Vector3;
  yawFrom: number;
  yawTo: number;
  t: number;
  duration: number;
  moving: boolean;
}

interface Sway {
  object: THREE.Object3D;
  base: number;
  phase: number;
  amount: number;
}

interface Floater {
  object: THREE.Object3D;
  cx: number;
  cz: number;
  y: number;
  radius: number;
  phase: number;
}

/**
 * Pop-up sheet for one level.
 * Flat cards with thickness, hinged streets, and a macro-scale town around the puzzle.
 */
export class Diorama {
  readonly root = new THREE.Group();
  readonly pickables: THREE.Object3D[] = [];

  private readonly level: LevelDef;
  private readonly materials: MaterialBag;
  private readonly textures: TextureBag;
  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly hinges: HingeRig[] = [];
  private readonly sways: Sway[] = [];
  private readonly birds: Floater[] = [];
  private readonly smokes: { object: THREE.Object3D; baseY: number; phase: number }[] = [];
  private readonly courier: Mover;
  private readonly guards = new Map<string, Mover>();
  private readonly highlights: THREE.Mesh[] = [];
  private readonly chevrons: THREE.Object3D[] = [];
  private readonly selector: THREE.Group;

  constructor(level: LevelDef, state: GameState) {
    this.level = level;
    this.materials = createMaterialBag();
    this.textures = createTextureBag();
    this.buildTown();
    this.buildStreets();
    this.buildHinges(state);
    this.buildFigures();
    this.selector = this.buildSelector();
    this.root.add(this.selector);
    this.courier = this.makeMover(buildCourier(this.materials, this.textures, this.geos), state.courier, 'N');
    this.root.add(this.courier.figure.root);
    for (const guard of state.guards) {
      const mover = this.makeMover(buildGuard(this.materials, this.textures, this.geos), guard.at, guard.facing);
      this.guards.set(guard.id, mover);
      this.root.add(mover.figure.root);
    }
    this.layoutMarks(state, true);
    this.applyHinges(true, true);
  }

  dispose(): void {
    this.root.removeFromParent();
    for (const geometry of this.geos) geometry.dispose();
    this.materials.dispose();
    this.textures.dispose();
  }

  setSelected(id: string | null): void {
    const rig = this.hinges.find((hinge) => hinge.id === id);
    this.selector.visible = Boolean(rig);
    if (rig) {
      this.selector.position.copy(rig.anchor.position);
      this.selector.position.y = GROUND + 0.02;
      this.selector.rotation.y = rig.anchor.rotation.y;
    }
  }

  sync(next: GameState, snap: boolean, reduced: boolean): void {
    for (const rig of this.hinges) {
      const pose = next.hinges[rig.id] ?? 0;
      rig.target = pose === 0 ? 0 : Math.PI;
      if (snap) {
        rig.spring.value = rig.target;
        rig.spring.vel = 0;
      }
    }
    this.moveActor(this.courier, next.courier, this.inferFacing(this.courier, next.courier), snap, reduced);
    for (const guard of next.guards) {
      const mover = this.guards.get(guard.id);
      if (!mover) continue;
      this.moveActor(mover, guard.at, guard.facing, snap, reduced);
    }
    this.layoutMarks(next, snap);
    if (snap) this.applyHinges(true, reduced);
  }

  update(dt: number, elapsed: number, reduced: boolean): void {
    this.applyHinges(false, reduced, dt);
    this.advance(this.courier, dt, reduced);
    for (const mover of this.guards.values()) this.advance(mover, dt, reduced);
    const calm = reduced ? 0 : 1;
    for (const sway of this.sways) {
      sway.object.rotation.x = sway.base + Math.sin(elapsed * 0.8 + sway.phase) * sway.amount * calm;
    }
    for (const bird of this.birds) {
      const angle = elapsed * 0.18 * calm + bird.phase;
      bird.object.position.set(
        bird.cx + Math.cos(angle) * bird.radius,
        bird.y + Math.sin(angle * 2) * 0.06 * calm,
        bird.cz + Math.sin(angle) * bird.radius * 0.62,
      );
      bird.object.rotation.y = -angle + Math.PI / 2;
    }
    for (const puff of this.smokes) {
      const cycle = ((elapsed * 0.22 * calm + puff.phase) % 1 + 1) % 1;
      puff.object.position.y = puff.baseY + cycle * 0.7;
    }
  }

  private buildTown(): void {
    const pad = 8;
    const width = this.level.width + pad * 2;
    const depth = this.level.height + pad * 2;
    const groundMat = this.mat({ map: groundTexture(this.textures) });
    const ground = new THREE.Mesh(this.geo(new THREE.BoxGeometry(width, GROUND, depth)), groundMat);
    ground.position.set(this.level.width / 2, GROUND / 2, this.level.height / 2);
    ground.receiveShadow = true;
    const lip = this.mat({ color: PALETTE.lip });
    const southLip = new THREE.Mesh(this.geo(new THREE.BoxGeometry(width * 0.98, 0.02, 0.035)), lip);
    southLip.position.set(this.level.width / 2, GROUND + 0.01, this.level.height / 2 - depth / 2 + 0.03);
    this.root.add(ground, southLip);

    const canalMat = this.mat({ map: canalTexture(this.textures) });
    const streets = new Set(this.level.streets.map(cellKey));
    for (let y = 0; y < this.level.height; y += 1) {
      for (let x = 0; x < this.level.width; x += 1) {
        if (streets.has(`${x},${y}`)) continue;
        const slab = new THREE.Mesh(this.geo(new THREE.BoxGeometry(0.94, CANAL, 0.94)), canalMat);
        slab.position.set(x + 0.5, GROUND + CANAL / 2, y + 0.5);
        slab.receiveShadow = true;
        this.root.add(slab);
      }
    }

    for (const def of this.level.buildings) this.buildBuilding(def);
    for (const tree of this.level.trees) this.buildTree(tree.x, tree.z, tree.scale, tree.variant);
    for (const lamp of this.level.lamps) this.buildLamp(lamp.x, lamp.z);
    for (const prop of this.level.props) this.buildProp(prop.kind, prop.x, prop.z, prop.variant);
    this.buildPost();
    this.buildLife();
    this.buildForeground();
  }

  private buildStreets(): void {
    for (const cell of this.level.streets) {
      const kind = sameCell(cell, this.level.start) ? 'start' : sameCell(cell, this.level.exit) ? 'exit' : 'street';
      const tex = streetTexture(this.textures, cell.x * 17 + cell.y * 53, kind);
      this.addStreetSlab(cell, tex);
      this.addPicker(cell);
    }
    for (const hinge of this.level.hinges) {
      this.addPicker(hinge.covers[0]);
      this.addPicker(hinge.covers[1]);
    }
  }

  private addStreetSlab(cell: Cell, texture: THREE.Texture): void {
    const material = this.mat({ map: texture });
    const mesh = new THREE.Mesh(this.geo(new THREE.BoxGeometry(0.9, STREET, 0.9)), material);
    mesh.position.set(cell.x + 0.5, GROUND + STREET / 2, cell.y + 0.5);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.root.add(mesh);
    this.addLip(cell.x + 0.5, cell.y + 0.5, 0.9, STREET);
  }

  private addLip(x: number, z: number, size: number, height: number): void {
    const lip = this.mat({ color: PALETTE.lip });
    const south = new THREE.Mesh(this.geo(new THREE.BoxGeometry(size * 0.86, height * 0.45, 0.02)), lip);
    south.position.set(x, GROUND + height * 0.72, z - size / 2 + 0.012);
    const west = new THREE.Mesh(this.geo(new THREE.BoxGeometry(0.02, height * 0.45, size * 0.86)), lip);
    west.position.set(x - size / 2 + 0.012, GROUND + height * 0.72, z);
    this.root.add(south, west);
  }

  private addPicker(cell: Cell): void {
    const key = `${cell.x},${cell.y}`;
    if (this.pickables.some((object) => object.userData.cell === key && object.userData.kind === 'cell')) return;
    const material = this.mat({ color: '#ffffff', transparent: true });
    material.opacity = 0;
    material.depthWrite = false;
    const mesh = new THREE.Mesh(this.geo(new THREE.PlaneGeometry(0.92, 0.92)), material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(cell.x + 0.5, GROUND + 0.03, cell.y + 0.5);
    mesh.userData = { kind: 'cell', x: cell.x, y: cell.y, cell: key };
    this.pickables.push(mesh);
    this.root.add(mesh);
  }

  private buildHinges(state: GameState): void {
    const street = this.mat({ map: streetTexture(this.textures, 99, 'hinge') });
    const edge = this.mat({ color: PALETTE.edge });
    const lip = this.mat({ color: PALETTE.lip });
    const brass = this.mat({ color: PALETTE.brass });
    const ghostMat = this.mat({ color: PALETTE.brass });

    for (const hinge of this.level.hinges) {
      const [a, b] = hinge.covers;
      const anchor = new THREE.Group();
      const pivot = new THREE.Group();
      const swing = new THREE.Group();
      let axis: 'x' | 'z' = 'z';
      if (a.y === b.y) {
        axis = 'z';
        const edgeX = Math.max(a.x, b.x);
        anchor.position.set(edgeX, GROUND, a.y + 0.5);
        if (a.x + 0.5 > edgeX) anchor.rotation.y = Math.PI;
      } else {
        axis = 'x';
        const edgeZ = Math.max(a.y, b.y);
        anchor.position.set(a.x + 0.5, GROUND, edgeZ);
        if (a.y + 0.5 < edgeZ) anchor.rotation.y = Math.PI;
      }

      const w = 0.9;
      const d = 0.9;
      const orient = new THREE.Group();
      if (axis === 'x') orient.rotation.y = Math.PI / 2;
      const slab = new THREE.Mesh(this.geo(new THREE.BoxGeometry(w, STREET, d)), [edge, edge, street, street, edge, edge]);
      slab.position.set(-w / 2, STREET / 2, 0);
      slab.castShadow = true;
      slab.receiveShadow = true;
      const strip = new THREE.Mesh(this.geo(new THREE.BoxGeometry(0.07, STREET + 0.012, d * 0.84)), brass);
      strip.position.set(-0.03, STREET / 2, 0);
      strip.castShadow = true;
      const lips = [
        [-w / 2, STREET + 0.006, -d / 2 + 0.02, w * 0.9, 0.012, 0.028],
        [-w + 0.02, STREET + 0.006, 0, 0.028, 0.012, d * 0.9],
        [-w / 2, -0.006, -d / 2 + 0.02, w * 0.9, 0.012, 0.028],
        [-w + 0.02, -0.006, 0, 0.028, 0.012, d * 0.9],
      ];
      orient.add(slab, strip);
      for (const [x, y, z, lw, lh, ld] of lips) {
        const mark = new THREE.Mesh(this.geo(new THREE.BoxGeometry(lw, lh, ld)), lip);
        mark.position.set(x, y, z);
        orient.add(mark);
      }
      swing.add(orient);
      pivot.add(swing);
      anchor.add(pivot);

      const pin = new THREE.Mesh(this.geo(new THREE.BoxGeometry(0.08, 0.1, 0.46)), brass);
      pin.position.y = 0.06;
      if (axis === 'x') pin.rotation.y = Math.PI / 2;
      const hit = new THREE.Mesh(
        this.geo(new THREE.BoxGeometry(0.36, 0.24, 0.36)),
        this.invisible(),
      );
      hit.position.y = 0.12;
      hit.userData = { kind: 'pin', hingeId: hinge.id, x: a.x, y: a.y };
      this.pickables.push(hit);
      anchor.add(pin, hit);

      const ghost = new THREE.Group();
      const railA = this.geo(new THREE.BoxGeometry(0.84, 0.02, 0.05));
      const railB = this.geo(new THREE.BoxGeometry(0.05, 0.02, 0.76));
      for (const z of [-0.4, 0.4]) {
        const rail = new THREE.Mesh(railA, ghostMat);
        rail.position.set(0, 0.01, z);
        ghost.add(rail);
      }
      for (const x of [-0.4, 0.4]) {
        const rail = new THREE.Mesh(railB, ghostMat);
        rail.position.set(x, 0.01, 0);
        ghost.add(rail);
      }
      ghost.receiveShadow = true;
      this.root.add(anchor, ghost);

      const pose = state.hinges[hinge.id] ?? hinge.start;
      const target = pose === 0 ? 0 : Math.PI;
      this.hinges.push({
        id: hinge.id,
        anchor,
        pivot,
        swing,
        axis,
        spring: createSpring(target),
        target,
        covers: hinge.covers,
        ghost,
      });
    }
  }

  private buildFigures(): void {
    const token = this.mat({ color: PALETTE.cream });
    const chevron = this.mat({ color: PALETTE.post });
    for (let i = 0; i < 4; i += 1) {
      const mesh = new THREE.Mesh(this.geo(new THREE.BoxGeometry(0.42, 0.018, 0.42)), token);
      mesh.receiveShadow = true;
      mesh.visible = false;
      this.highlights.push(mesh);
      this.root.add(mesh);
    }
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.18);
    shape.lineTo(0.14, -0.08);
    shape.lineTo(0, -0.01);
    shape.lineTo(-0.14, -0.08);
    const geometry = this.geo(new THREE.ExtrudeGeometry(shape, { depth: 0.02, bevelEnabled: false }));
    for (let i = 0; i < 18; i += 1) {
      const holder = new THREE.Group();
      const mesh = new THREE.Mesh(geometry, chevron);
      mesh.rotation.x = -Math.PI / 2;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      holder.add(mesh);
      holder.visible = false;
      this.chevrons.push(holder);
      this.root.add(holder);
    }
  }

  private buildSelector(): THREE.Group {
    const group = new THREE.Group();
    const material = this.mat({ color: PALETTE.cream });
    const arm = this.geo(new THREE.BoxGeometry(0.54, 0.02, 0.045));
    for (const z of [-0.24, 0.24]) {
      const mesh = new THREE.Mesh(arm, material);
      mesh.position.set(0, 0.02, z);
      group.add(mesh);
    }
    const side = this.geo(new THREE.BoxGeometry(0.045, 0.02, 0.48));
    for (const x of [-0.24, 0.24]) {
      const mesh = new THREE.Mesh(side, material);
      mesh.position.set(x, 0.02, 0);
      group.add(mesh);
    }
    group.visible = false;
    return group;
  }

  private buildBuilding(def: LevelDef['buildings'][number]): void {
    const ink = BUILDING_INK[def.kind] ?? BUILDING_INK.shop;
    const wall = this.mat({ map: wallTexture(this.textures, ink.wall, ink.trim, def.x * 10 + def.z, false) });
    const door = this.mat({ map: wallTexture(this.textures, ink.wall, ink.trim, def.x * 10 + def.z + 1, true) });
    const roof = this.mat({ map: roofTexture(this.textures, ink.roof, Math.round(def.h * 10)) });
    const group = new THREE.Group();
    group.position.set(def.x, GROUND, def.z);
    const t = 0.05;
    const south = new THREE.Mesh(this.geo(new THREE.BoxGeometry(def.w, def.h, t)), door);
    south.position.set(0, def.h / 2, -def.d / 2 + t / 2);
    const north = new THREE.Mesh(this.geo(new THREE.BoxGeometry(def.w, def.h, t)), wall);
    north.position.set(0, def.h / 2, def.d / 2 - t / 2);
    const west = new THREE.Mesh(this.geo(new THREE.BoxGeometry(t, def.h, def.d)), wall);
    west.position.set(-def.w / 2 + t / 2, def.h / 2, 0);
    const east = new THREE.Mesh(this.geo(new THREE.BoxGeometry(t, def.h, def.d)), wall);
    east.position.set(def.w / 2 - t / 2, def.h / 2, 0);
    const top = new THREE.Mesh(this.geo(new THREE.BoxGeometry(def.w + 0.08, 0.05, def.d + 0.08)), roof);
    top.position.y = def.h + 0.03;
    for (const mesh of [south, north, west, east, top]) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    if (def.awning) {
      const awning = new THREE.Mesh(
        this.geo(new THREE.BoxGeometry(def.w * 0.78, 0.03, 0.36)),
        this.mat({ map: awningTexture(this.textures, ink.awning) }),
      );
      awning.position.set(0, def.h * 0.46, -def.d / 2 - 0.12);
      awning.castShadow = true;
      group.add(awning);
      this.sways.push({ object: awning, base: 0.12, phase: def.x + def.z, amount: 0.035 });
    }
    if (def.kind === 'tall' || def.kind === 'ink') {
      const chimney = new THREE.Mesh(
        this.geo(new THREE.BoxGeometry(0.16, 0.34, 0.16)),
        this.mat({ color: PALETTE.ink }),
      );
      chimney.position.set(def.w * 0.22, def.h + 0.2, def.d * 0.1);
      chimney.castShadow = true;
      group.add(chimney);
      this.addSmoke(def.x + def.w * 0.22, def.z + def.d * 0.1, GROUND + def.h + 0.42);
    }
    this.root.add(group);
  }

  private buildTree(x: number, z: number, scale: number, variant: number): void {
    const material = this.mat({
      map: leafTexture(this.textures, variant + 3),
      side: THREE.DoubleSide,
      alphaTest: 0.45,
    });
    const group = new THREE.Group();
    group.position.set(x, GROUND, z);
    group.scale.setScalar(scale);
    const a = new THREE.Mesh(this.geo(new THREE.PlaneGeometry(0.95, 1.25)), material);
    a.position.y = 0.62;
    const b = a.clone();
    b.rotation.y = Math.PI / 2;
    a.castShadow = true;
    b.castShadow = true;
    group.add(a, b);
    this.root.add(group);
  }

  private buildLamp(x: number, z: number): void {
    const post = new THREE.Mesh(this.geo(new THREE.BoxGeometry(0.06, 0.78, 0.06)), this.mat({ color: PALETTE.ink }));
    post.position.set(x, GROUND + 0.39, z);
    post.castShadow = true;
    const head = new THREE.Mesh(this.geo(new THREE.BoxGeometry(0.16, 0.12, 0.16)), this.mat({ color: PALETTE.brass }));
    head.position.set(x, GROUND + 0.82, z);
    head.castShadow = true;
    const pane = new THREE.Mesh(this.geo(new THREE.PlaneGeometry(0.1, 0.08)), this.mat({ color: PALETTE.window }));
    pane.position.set(x, GROUND + 0.82, z + 0.082);
    this.root.add(post, head, pane);
  }

  private buildProp(kind: 'boat' | 'crate' | 'planter', x: number, z: number, variant: number): void {
    if (kind === 'crate') {
      const mesh = new THREE.Mesh(
        this.geo(new THREE.BoxGeometry(0.28, 0.22, 0.24)),
        this.mat({ map: stripeTexture(this.textures, variant ? PALETTE.terracotta : PALETTE.street, PALETTE.cream) }),
      );
      mesh.position.set(x, GROUND + CANAL + 0.12, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.root.add(mesh);
      return;
    }
    if (kind === 'planter') {
      const pot = new THREE.Mesh(this.geo(new THREE.BoxGeometry(0.32, 0.18, 0.32)), this.mat({ color: PALETTE.terracottaDeep }));
      pot.position.set(x, GROUND + 0.1, z);
      pot.castShadow = true;
      const leaf = this.mat({ map: leafTexture(this.textures, variant + 12), side: THREE.DoubleSide, alphaTest: 0.4 });
      const bush = new THREE.Mesh(this.geo(new THREE.PlaneGeometry(0.4, 0.32)), leaf);
      bush.position.set(x, GROUND + 0.32, z);
      bush.rotation.y = 0.4;
      this.root.add(pot, bush);
      return;
    }
    const hull = new THREE.Mesh(this.geo(new THREE.BoxGeometry(0.42, 0.08, 0.16)), this.mat({ color: PALETTE.creamDeep }));
    hull.position.set(x, GROUND + CANAL + 0.06, z);
    hull.castShadow = true;
    const sail = new THREE.Mesh(
      this.geo(new THREE.PlaneGeometry(0.2, 0.28)),
      this.mat({ color: variant ? PALETTE.teal : PALETTE.post, side: THREE.DoubleSide }),
    );
    sail.position.set(x, GROUND + CANAL + 0.24, z);
    this.root.add(hull, sail);
  }

  private buildPost(): void {
    const exit = this.level.exit;
    const box = new THREE.Mesh(this.geo(new THREE.BoxGeometry(0.3, 0.46, 0.26)), this.mat({ map: postTexture(this.textures) }));
    box.position.set(exit.x + 0.74, GROUND + STREET + 0.23, exit.y + 0.76);
    box.castShadow = true;
    box.receiveShadow = true;
    const flag = new THREE.Mesh(this.geo(new THREE.BoxGeometry(0.16, 0.1, 0.015)), this.mat({ color: PALETTE.cream }));
    flag.position.set(exit.x + 0.9, GROUND + STREET + 0.5, exit.y + 0.76);
    this.sways.push({ object: flag, base: 0, phase: 1.2, amount: 0.18 });
    this.root.add(box, flag);
  }

  private buildLife(): void {
    const wing = this.mat({ color: PALETTE.ink, side: THREE.DoubleSide });
    const spots = [
      { x: this.level.width * 0.3, z: this.level.height + 1.2, r: 1.4, phase: 0.2 },
      { x: this.level.width * 0.7, z: -0.4, r: 1.1, phase: 2.1 },
    ];
    for (const spot of spots) {
      const bird = new THREE.Group();
      const left = new THREE.Mesh(this.geo(new THREE.PlaneGeometry(0.26, 0.08)), wing);
      left.position.x = -0.1;
      left.rotation.z = 0.45;
      const right = new THREE.Mesh(this.geo(new THREE.PlaneGeometry(0.26, 0.08)), wing);
      right.position.x = 0.1;
      right.rotation.z = -0.45;
      bird.add(left, right);
      this.root.add(bird);
      this.birds.push({ object: bird, cx: spot.x, cz: spot.z, y: 2.4, radius: spot.r, phase: spot.phase });
    }
  }

  private addSmoke(x: number, z: number, y: number): void {
    const material = this.mat({ color: PALETTE.cream });
    for (let i = 0; i < 3; i += 1) {
      const puff = new THREE.Mesh(this.geo(new THREE.BoxGeometry(0.12, 0.08, 0.1)), material);
      puff.position.set(x, y, z);
      this.root.add(puff);
      this.smokes.push({ object: puff, baseY: y, phase: i * 0.33 });
    }
  }

  private buildForeground(): void {
    const material = this.mat({
      map: leafTexture(this.textures, 21),
      side: THREE.DoubleSide,
      alphaTest: 0.4,
    });
    const spots = [
      { x: this.level.width * 0.35, z: -1.7, s: 1.5 },
      { x: this.level.width * 0.72, z: -1.45, s: 1.25 },
    ];
    for (const spot of spots) {
      const card = new THREE.Mesh(this.geo(new THREE.PlaneGeometry(1.1 * spot.s, 0.7 * spot.s)), material);
      card.position.set(spot.x, GROUND + 0.28 * spot.s, spot.z);
      card.rotation.x = -0.35;
      this.root.add(card);
    }
  }

  private layoutMarks(state: GameState, _snap: boolean): void {
    const open = walkableSet(this.level, state.hinges);
    const moves = state.status === 'play' ? legalNeighbors(state, open) : [];
    this.highlights.forEach((mesh, index) => {
      const cell = moves[index];
      mesh.visible = Boolean(cell);
      if (cell) mesh.position.set(cell.x + 0.5, GROUND + STREET + 0.02, cell.y + 0.5);
    });

    let chevron = 0;
    if (state.status === 'play') {
      for (const guard of state.guards) {
        const line = sightLine(guard, open).slice(0, 4);
        for (const cell of line) {
          const mesh = this.chevrons[chevron];
          if (!mesh) break;
          mesh.visible = true;
          mesh.position.set(cell.x + 0.5, GROUND + STREET + 0.04, cell.y + 0.5);
          mesh.rotation.y = dirYaw(guard.facing) + Math.PI;
          chevron += 1;
        }
      }
    }
    for (let i = chevron; i < this.chevrons.length; i += 1) this.chevrons[i].visible = false;

    for (const rig of this.hinges) {
      const pose = state.hinges[rig.id] ?? 0;
      const hidden = rig.covers[pose === 0 ? 1 : 0];
      rig.ghost.position.set(hidden.x + 0.5, GROUND + 0.03, hidden.y + 0.5);
      rig.ghost.visible = state.status === 'play';
    }

    const showAlarm = state.status === 'lose';
    for (const guard of state.guards) {
      const mover = this.guards.get(guard.id);
      if (!mover) continue;
      const caught = sameCell(guard.at, state.courier);
      const seen = guardSees(guard, state.courier, open);
      mover.figure.alarm.visible = showAlarm && (caught || seen);
      if (mover.figure.alarm.visible && _snap) mover.figure.alarm.rotation.x = -0.45;
    }
    if (!showAlarm) this.courier.figure.alarm.visible = false;
  }

  private applyHinges(snap: boolean, reduced: boolean, dt = 0): void {
    for (const rig of this.hinges) {
      if (!snap) stepSpring(rig.spring, rig.target, dt, reduced);
      const phi = rig.spring.value;
      rig.pivot.position.y = STREET * Math.max(0, -Math.cos(phi));
      if (rig.axis === 'z') rig.swing.rotation.z = -phi;
      else rig.swing.rotation.x = -phi;
    }
  }

  private makeMover(figure: Figure, cell: Cell, facing: Dir): Mover {
    const at = foot(cell);
    figure.root.position.copy(at);
    figure.yaw.rotation.y = dirYaw(facing);
    return {
      figure,
      from: at.clone(),
      to: at.clone(),
      yawFrom: dirYaw(facing),
      yawTo: dirYaw(facing),
      t: 1,
      duration: 0.22,
      moving: false,
    };
  }

  private moveActor(mover: Mover, cell: Cell, facing: Dir, snap: boolean, reduced: boolean): void {
    const next = foot(cell);
    const yaw = dirYaw(facing);
    if (snap || mover.to.distanceToSquared(next) < 1e-6) {
      mover.from.copy(next);
      mover.to.copy(next);
      mover.figure.root.position.copy(next);
      mover.yawFrom = yaw;
      mover.yawTo = yaw;
      mover.figure.yaw.rotation.y = yaw;
      mover.t = 1;
      mover.moving = false;
      mover.figure.legL.rotation.x = 0;
      mover.figure.legR.rotation.x = 0;
      return;
    }
    mover.from.copy(mover.figure.root.position);
    mover.to.copy(next);
    mover.yawFrom = mover.figure.yaw.rotation.y;
    mover.yawTo = yaw;
    mover.t = 0;
    mover.duration = reduced ? 0.12 : 0.26;
    mover.moving = true;
  }

  private inferFacing(mover: Mover, cell: Cell): Dir {
    const dx = cell.x + 0.5 - mover.to.x;
    const dz = cell.y + 0.5 - mover.to.z;
    if (Math.abs(dx) > Math.abs(dz) && Math.abs(dx) > 0.2) return dx > 0 ? 'E' : 'W';
    if (Math.abs(dz) > 0.2) return dz > 0 ? 'N' : 'S';
    return yawDir(mover.figure.yaw.rotation.y);
  }

  private advance(mover: Mover, dt: number, reduced: boolean): void {
    if (mover.moving) {
      mover.t = Math.min(1, mover.t + dt / mover.duration);
      const k = smoother(mover.t);
      mover.figure.root.position.lerpVectors(mover.from, mover.to, k);
      if (!reduced) mover.figure.root.position.y += Math.sin(k * Math.PI) * 0.07;
      mover.figure.yaw.rotation.y = lerpAngle(mover.yawFrom, mover.yawTo, k);
      if (!reduced) {
        const swing = Math.sin(k * Math.PI * 2) * 0.45;
        mover.figure.legL.rotation.x = swing;
        mover.figure.legR.rotation.x = -swing;
      }
      if (mover.t >= 1) {
        mover.moving = false;
        mover.figure.legL.rotation.x = 0;
        mover.figure.legR.rotation.x = 0;
        mover.figure.root.position.copy(mover.to);
      }
    }
    const alarm = mover.figure.alarm;
    if (alarm.visible) {
      const target = -0.42;
      alarm.rotation.x = reduced ? target : alarm.rotation.x + (target - alarm.rotation.x) * Math.min(1, dt * 8);
    } else {
      alarm.rotation.x = -Math.PI / 2;
    }
  }

  private mat(options: Parameters<typeof paperMaterial>[0]): THREE.MeshLambertMaterial {
    return this.materials.track(paperMaterial(options));
  }

  private geo<T extends THREE.BufferGeometry>(geometry: T): T {
    this.geos.push(geometry);
    return geometry;
  }

  private invisible(): THREE.Material {
    const material = this.mat({ color: '#ffffff', transparent: true });
    material.opacity = 0;
    material.depthWrite = false;
    return material;
  }
}

function foot(cell: Cell): THREE.Vector3 {
  return new THREE.Vector3(cell.x + 0.5, GROUND + STREET, cell.y + 0.5);
}

function dirYaw(dir: Dir): number {
  if (dir === 'E') return Math.PI / 2;
  if (dir === 'S') return Math.PI;
  if (dir === 'W') return -Math.PI / 2;
  return 0;
}

function yawDir(yaw: number): Dir {
  const turns = Math.round(yaw / (Math.PI / 2));
  const index = ((turns % 4) + 4) % 4;
  return (['N', 'E', 'S', 'W'] as const)[index];
}

function lerpAngle(from: number, to: number, t: number): number {
  let delta = to - from;
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta < -Math.PI) delta += Math.PI * 2;
  return from + delta * t;
}

function smoother(t: number): number {
  return t * t * (3 - 2 * t);
}

function legalNeighbors(state: GameState, open: Set<string>): Cell[] {
  const steps: Cell[] = [
    { x: 0, y: 1 },
    { x: 1, y: 0 },
    { x: 0, y: -1 },
    { x: -1, y: 0 },
  ];
  return steps
    .map((step) => ({ x: state.courier.x + step.x, y: state.courier.y + step.y }))
    .filter((cell) => open.has(cellKey(cell)));
}
