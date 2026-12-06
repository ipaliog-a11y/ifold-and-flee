import * as THREE from 'three';
import { paperMaterial, type MaterialBag } from './materials';
import { PALETTE } from './palette';
import { coatTexture, faceTexture, type TextureBag } from './textures';

export interface Figure {
  root: THREE.Group;
  yaw: THREE.Group;
  legL: THREE.Object3D;
  legR: THREE.Object3D;
  alarm: THREE.Object3D;
}

function box(
  geos: THREE.BufferGeometry[],
  w: number,
  h: number,
  d: number,
  material: THREE.Material,
): THREE.Mesh {
  const geometry = new THREE.BoxGeometry(w, h, d);
  geos.push(geometry);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function buildCourier(materials: MaterialBag, textures: TextureBag, geos: THREE.BufferGeometry[]): Figure {
  const root = new THREE.Group();
  const yaw = new THREE.Group();
  root.add(yaw);

  const coat = materials.track(paperMaterial({ map: coatTexture(textures, PALETTE.indigo, PALETTE.indigoDeep) }));
  const cloth = materials.track(paperMaterial({ color: PALETTE.indigoDeep }));
  const skin = materials.track(paperMaterial({ color: PALETTE.skin }));
  const face = materials.track(paperMaterial({ map: faceTexture(textures, false) }));
  const parcelMat = materials.track(paperMaterial({ color: PALETTE.cream }));
  const strap = materials.track(paperMaterial({ color: PALETTE.brass }));

  const legL = box(geos, 0.09, 0.2, 0.09, cloth);
  legL.position.set(-0.07, 0.1, 0);
  const legR = box(geos, 0.09, 0.2, 0.09, cloth);
  legR.position.set(0.07, 0.1, 0);
  const torso = box(geos, 0.28, 0.32, 0.16, coat);
  torso.position.y = 0.38;
  const head = box(geos, 0.2, 0.18, 0.16, skin);
  head.position.y = 0.64;
  const facePlane = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.16), face);
  geos.push(facePlane.geometry);
  facePlane.position.set(0, 0.64, 0.082);
  const cap = box(geos, 0.24, 0.05, 0.2, cloth);
  cap.position.set(0, 0.76, -0.01);
  const brim = box(geos, 0.16, 0.025, 0.08, cloth);
  brim.position.set(0, 0.74, 0.12);
  const satchel = box(geos, 0.12, 0.16, 0.06, parcelMat);
  satchel.position.set(0.18, 0.36, 0);
  const parcel = box(geos, 0.14, 0.1, 0.1, parcelMat);
  parcel.position.set(0, 0.34, 0.14);
  const string = box(geos, 0.15, 0.02, 0.02, strap);
  string.position.set(0, 0.34, 0.19);

  const alarm = box(geos, 0.16, 0.2, 0.02, materials.track(paperMaterial({ color: PALETTE.post })));
  alarm.position.set(0, 0.95, 0);
  alarm.rotation.x = -Math.PI / 2;
  alarm.visible = false;

  yaw.add(legL, legR, torso, head, facePlane, cap, brim, satchel, parcel, string, alarm);
  return { root, yaw, legL, legR, alarm };
}

export function buildGuard(materials: MaterialBag, textures: TextureBag, geos: THREE.BufferGeometry[]): Figure {
  const root = new THREE.Group();
  const yaw = new THREE.Group();
  root.add(yaw);

  const coat = materials.track(paperMaterial({ map: coatTexture(textures, PALETTE.oxblood, PALETTE.oxbloodDeep) }));
  const cloth = materials.track(paperMaterial({ color: PALETTE.oxbloodDeep }));
  const skin = materials.track(paperMaterial({ color: PALETTE.skin }));
  const face = materials.track(paperMaterial({ map: faceTexture(textures, true) }));
  const brass = materials.track(paperMaterial({ color: PALETTE.brass }));
  const pane = materials.track(paperMaterial({ color: PALETTE.window }));

  const legL = box(geos, 0.09, 0.22, 0.09, cloth);
  legL.position.set(-0.07, 0.11, 0);
  const legR = box(geos, 0.09, 0.22, 0.09, cloth);
  legR.position.set(0.07, 0.11, 0);
  const torso = box(geos, 0.3, 0.36, 0.16, coat);
  torso.position.y = 0.42;
  const head = box(geos, 0.2, 0.18, 0.16, skin);
  head.position.y = 0.7;
  const facePlane = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.16), face);
  geos.push(facePlane.geometry);
  facePlane.position.set(0, 0.7, 0.082);
  const hat = box(geos, 0.28, 0.08, 0.24, cloth);
  hat.position.set(0, 0.84, 0);
  const crown = box(geos, 0.18, 0.1, 0.16, cloth);
  crown.position.y = 0.92;
  const lantern = box(geos, 0.1, 0.12, 0.08, brass);
  lantern.position.set(-0.2, 0.32, 0.06);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.08), pane);
  geos.push(glow.geometry);
  glow.position.set(-0.2, 0.32, 0.102);
  const handle = box(geos, 0.02, 0.14, 0.02, brass);
  handle.position.set(-0.2, 0.44, 0.06);

  const alarm = box(geos, 0.16, 0.2, 0.02, materials.track(paperMaterial({ color: PALETTE.postDeep })));
  alarm.position.set(0, 1.08, 0);
  alarm.rotation.x = -Math.PI / 2;
  alarm.visible = false;

  yaw.add(legL, legR, torso, head, facePlane, hat, crown, lantern, glow, handle, alarm);
  return { root, yaw, legL, legR, alarm };
}
