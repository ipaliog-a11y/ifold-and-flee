import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import type { GameState, LevelDef } from '../game/types';
import { Diorama, type PickHit } from './diorama';
import { PALETTE } from './palette';

/** Macro camera, warm side key, and a shallow tilt-shift over the paper town. */
export class Stage {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly composer: EffectComposer;
  private readonly bokeh: BokehPass;
  private readonly key: THREE.DirectionalLight;
  private readonly fill: THREE.DirectionalLight;
  private readonly ray = new THREE.Raycaster();
  private readonly look = new THREE.Vector3();
  private diorama: Diorama | null = null;
  private reduced = false;
  private elapsed = 0;
  private acc = 0;
  private last = 0;
  private frameId = 0;
  private level: LevelDef | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setClearColor(PALETTE.ground);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.95;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.camera = new THREE.PerspectiveCamera(28, 1, 0.08, 80);
    this.scene.add(new THREE.HemisphereLight('#fff3e4', '#e0a56e', 0.4));

    this.key = new THREE.DirectionalLight('#ffe1b8', 2.7);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.bias = -0.00035;
    this.key.shadow.normalBias = 0.045;
    this.fill = new THREE.DirectionalLight('#f6e6d2', 0.78);
    this.scene.add(this.key, this.key.target, this.fill);

    const dpr = Math.min(window.devicePixelRatio || 1, 1.6);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(canvas.clientWidth || 1, canvas.clientHeight || 1, false);
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bokeh = new BokehPass(this.scene, this.camera, {
      focus: 14,
      aperture: 0.00018,
      maxblur: 0.009,
    });
    this.composer.addPass(this.bokeh);
    this.composer.addPass(new OutputPass());
  }

  setReduced(value: boolean): void {
    this.reduced = value;
  }

  load(level: LevelDef, state: GameState): void {
    if (this.diorama) {
      this.scene.remove(this.diorama.root);
      this.diorama.dispose();
    }
    this.level = level;
    this.diorama = new Diorama(level, state);
    this.scene.add(this.diorama.root);
    this.diorama.setSelected(level.hinges[0]?.id ?? null);
    this.elapsed = 0;
    this.frame(level);
  }

  sync(state: GameState, snap: boolean): void {
    this.diorama?.sync(state, snap, this.reduced);
  }

  setSelected(id: string | null): void {
    this.diorama?.setSelected(id);
  }

  pick(ndc: THREE.Vector2): PickHit | null {
    if (!this.diorama) return null;
    this.ray.setFromCamera(ndc, this.camera);
    const hits = this.ray.intersectObjects(this.diorama.pickables, false);
    const hit = hits[0];
    if (!hit) return null;
    const data = hit.object.userData as { kind?: string; hingeId?: string; x?: number; y?: number };
    if (data.kind === 'pin' && data.hingeId) {
      return { kind: 'pin', hingeId: data.hingeId, x: data.x ?? 0, y: data.y ?? 0 };
    }
    if (data.kind === 'cell' && typeof data.x === 'number' && typeof data.y === 'number') {
      return { kind: 'cell', x: data.x, y: data.y };
    }
    return null;
  }

  resize(width: number, height: number): void {
    const dpr = Math.min(window.devicePixelRatio || 1, width < 800 ? 1.25 : 1.6);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height, false);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(width, height);
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
    if (this.level) this.frame(this.level);
  }

  start(): void {
    this.last = performance.now();
    const loop = (now: number) => {
      this.frameId = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      this.acc += dt;
      let steps = 0;
      while (this.acc >= 1 / 60 && steps < 4) {
        this.diorama?.update(1 / 60, this.elapsed, this.reduced);
        this.elapsed += 1 / 60;
        this.acc -= 1 / 60;
        steps += 1;
      }
      this.composer.render();
    };
    this.frameId = requestAnimationFrame(loop);
  }

  stop(): void {
    cancelAnimationFrame(this.frameId);
  }

  private frame(level: LevelDef): void {
    const aspect = this.camera.aspect || 1;
    const portrait = aspect < 0.92;
    const cx = level.width / 2;
    const cz = level.height / 2;
    const pitch = THREE.MathUtils.degToRad(portrait ? 54 : 49);
    const azimuth = 0.62;
    const span = Math.max(level.width, level.height * 0.92);
    const dist = (span * (portrait ? 1.72 : 1.34)) / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2));
    const flat = Math.cos(pitch) * dist;
    const lookZ = cz + (portrait ? level.height * 0.06 : 0);
    this.look.set(cx - 0.15, 0.2, lookZ);
    this.camera.position.set(cx + Math.sin(azimuth) * flat, Math.sin(pitch) * dist, lookZ - Math.cos(azimuth) * flat);
    this.camera.lookAt(this.look);

    this.key.position.set(cx - 8, 9.4, cz - 6);
    this.key.target.position.set(cx, 0, cz);
    this.key.target.updateMatrixWorld();
    const frustum = Math.max(level.width, level.height) + 4;
    const shadowCam = this.key.shadow.camera as THREE.OrthographicCamera;
    shadowCam.left = -frustum;
    shadowCam.right = frustum;
    shadowCam.top = frustum;
    shadowCam.bottom = -frustum;
    shadowCam.near = 2;
    shadowCam.far = 32;
    shadowCam.updateProjectionMatrix();
    this.fill.position.set(this.camera.position.x, 7, this.camera.position.z);

    const focus = this.camera.position.distanceTo(this.look);
    const uniforms = this.bokeh.uniforms as Record<string, { value: number }>;
    uniforms.focus.value = focus;
    uniforms.aspect.value = aspect;
    const compact = Math.min(this.renderer.domElement.clientWidth, this.renderer.domElement.clientHeight) < 760;
    uniforms.aperture.value = compact ? 0.00012 : 0.00022;
    uniforms.maxblur.value = compact ? 0.007 : 0.012;
  }
}
