import * as THREE from 'three';
import { CameraRig } from '@/camera/CameraRig';
import { InputManager, type Frame } from '@/controls/InputManager';
import { loadEnvironment } from '@/environments';
import { getEnvironment } from '@/environments/catalog';
import { createReflections, createSky } from '@/environments/sky';
import type { BuiltEnvironment } from '@/environments/types';
import { applyDifficulty, getMode, type Difficulty, type GameMode, type Hit, type ModeContext, type ModeId, type TrainingConfig } from '@/game-modes';
import { DEFAULT_TUNING } from '@/movement/config';
import { MovementController, type MoveInput } from '@/movement/MovementController';
import { audio } from '@/services/audio';
import type { Settings } from '@/settings/schema';
import { buildRecord, type SessionRecord } from '@/statistics/sessions';
import { SessionTracker } from '@/statistics/SessionTracker';
import { initialHud, useHud, type GameStatus } from '@/stores/hudStore';
import { TargetManager } from '@/targets/TargetManager';
import { DEG } from '@/utils/math';
import { getWeapon } from '@/weapons/catalog';
import { WeaponController } from '@/weapons/WeaponController';
import { WeaponView } from '@/weapons/WeaponView';
import { Effects } from './Effects';
import { AdaptiveResolution, renderProfile, type RenderProfile } from './quality';

export interface GameSpec {
  /** null : exploration libre, sans cible ni score. */
  mode: ModeId | null;
  env: string;
  weapon: string;
  difficulty: Difficulty;
  custom?: TrainingConfig;
}

export interface EngineHooks {
  settings: () => Settings;
  onEnd: (r: SessionRecord) => void;
  /** Retour immédiat de tir, hors React. */
  onHit: (kind: 'hit' | 'head' | 'kill') => void;
  onNotify: (text: string) => void;
  onAds: (v: number) => void;
}

/** Préréglage du mode, adapté au lieu puis à la difficulté. */
export function resolveConfig(spec: GameSpec): TrainingConfig {
  const mode = getMode(spec.mode ?? 'flick');
  const env = getEnvironment(spec.env);
  const base = mode.id === 'custom' && spec.custom ? spec.custom : mode.config;
  const c: TrainingConfig = { ...base, distance: [base.distance[0] * env.distance, base.distance[1] * env.distance] };
  // Le décor avancé met en mouvement les cibles fixes (sauf en temps de réaction pur).
  if (mode.id !== 'custom' && mode.id !== 'reaction' && c.speed < env.minSpeed) {
    c.speed = env.minSpeed * (mode.id === 'micro' ? 0.4 : 1);
    if (c.trajectory === 'static') c.trajectory = 'strafe';
  }
  // À courte distance, la taille suit pour garder la même difficulté angulaire.
  if (c.shape === 'sphere' && mode.id !== 'custom') c.size *= Math.min(1.1, env.distance * 0.9 + 0.1);
  return mode.id === 'custom' ? c : applyDifficulty(c, spec.difficulty);
}

/** Assemble tous les systèmes et fait tourner la boucle de jeu. */
export class GameEngine {
  readonly input: InputManager;
  readonly cam: CameraRig;
  readonly tracker = new SessionTracker();
  readonly config: TrainingConfig;
  move!: MovementController;
  targets!: TargetManager;
  weapon!: WeaponController;
  status: GameStatus = 'loading';
  time = 0;

  private renderer!: THREE.WebGLRenderer;
  private profile!: RenderProfile;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.05, 420);
  private env!: BuiltEnvironment;
  private view!: WeaponView;
  private effects!: Effects;
  private mode: GameMode | null = null;
  private ctx!: ModeContext;
  private reflections: THREE.WebGLRenderTarget | null = null;
  private sun: THREE.DirectionalLight | null = null;
  private adaptive = new AdaptiveResolution();
  private raf = 0;
  private last = 0;
  private countdown = 0;
  private hudClock = 0;
  private fpsFrames = 0;
  private fpsTime = 0;
  private fps = 0;
  private slow = 1;
  private disposed = false;
  private wantsLock = false;
  private readonly eye = new THREE.Vector3();
  private readonly dir = new THREE.Vector3(0, 0, -1);
  private readonly tmp = new THREE.Vector3();
  private readonly tmp2 = new THREE.Vector3();
  private readonly moveInput: MoveInput = {
    x: 0, y: 0, yaw: 0, sprint: false, tacSprint: false, walk: false, crouch: false, crouchPressed: false, jumpPressed: false, ads: false, busy: false, mobility: 1,
  };

  constructor(
    private readonly canvas: HTMLCanvasElement,
    readonly spec: GameSpec,
    private readonly hooks: EngineHooks,
  ) {
    this.input = new InputManager(canvas, hooks.settings);
    this.cam = new CameraRig(hooks.settings().camera);
    this.config = resolveConfig(spec);
    useHud.setState(initialHud, true);
    document.addEventListener('pointerlockchange', this.onLock);
    document.addEventListener('visibilitychange', this.onVisibility);
    window.addEventListener('resize', this.resize);
    canvas.addEventListener('webglcontextlost', this.onLost);
  }

  async load() {
    try {
      const s = this.hooks.settings();
      this.profile = renderProfile(s.graphics);
      this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: this.profile.antialias, powerPreference: 'high-performance', stencil: false });
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.shadowMap.enabled = this.profile.shadow > 0;
      this.renderer.shadowMap.type = THREE.PCFShadowMap;
      this.renderer.info.autoReset = false;

      this.env = await loadEnvironment(this.spec.env, this.profile.quality, (progress) => useHud.setState({ progress: progress * 0.9 }));
      if (this.disposed) return this.env.dispose();
      this.setupLights();
      this.scene.add(this.env.root);

      this.move = new MovementController(this.env.world, { ...DEFAULT_TUNING });
      this.weapon = new WeaponController(getWeapon(this.spec.weapon), () => this.hooks.settings().gameplay.infiniteAmmo);
      const l = this.env.lighting;
      this.view = new WeaponView(this.weapon, this.reflections!.texture, { sun: l.sun, sunColor: l.sunColor, sky: l.skyColor, ground: l.groundColor, hemi: l.hemi, dir: l.sunDir });
      this.effects = new Effects(this.profile.particles);
      this.targets = new TargetManager(this.env.world, this.env.zones, this.config, this.eye, () => this.dir, Math.random);
      this.targets.color.set(s.gameplay.targetColor);
      this.targets.onDestroyed = (t) => {
        t.aimPoint(this.tmp2);
        this.effects.burst(this.tmp2, this.targets.color, 14, 4.2, 0.05 + t.radius * 0.12);
      };
      this.scene.add(this.targets.group, this.effects.group);
      this.ctx = { config: this.config, targets: this.targets, tracker: this.tracker, time: 0, rng: Math.random, notify: this.hooks.onNotify };

      const p = this.env.spawn;
      this.move.teleport(p.x, p.y, p.z);
      this.cam.setLook(p.yaw, 0);
      this.applySettings();
      this.resize();
      this.cam.update(0, this.move, 0, 1);
      this.view.update(0.5, this.cam, this.move, 0);
      this.syncCamera();
      // Compile les shaders avant le départ : pas de saccade au premier tir.
      this.targets.group.visible = true;
      await this.renderer.compileAsync(this.scene, this.camera).catch(() => undefined);
      if (this.disposed) return;
      useHud.setState({ progress: 1 });
      this.setStatus('ready');
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.loop);
    } catch (e) {
      console.error(e);
      useHud.setState({ status: 'error', error: e instanceof Error ? e.message : String(e) });
    }
  }

  private setupLights() {
    const l = this.env.lighting;
    this.renderer.toneMappingExposure = l.exposure;
    this.scene.fog = new THREE.Fog(l.fog[0], l.fog[1], l.fog[2]);
    this.scene.background = new THREE.Color(l.horizon);
    this.scene.add(createSky(l), new THREE.HemisphereLight(l.skyColor, l.groundColor, l.hemi));
    this.reflections = createReflections(this.renderer, l);
    this.scene.environment = this.reflections.texture;
    this.scene.environmentIntensity = l.indoor ? 0.25 : 0.4;
    if (l.sun > 0) {
      const sun = new THREE.DirectionalLight(l.sunColor, l.sun);
      const c = new THREE.Vector3(0, 0, -20);
      sun.position.set(...l.sunDir).normalize().multiplyScalar(90).add(c);
      sun.target.position.copy(c);
      if (this.profile.shadow) {
        sun.castShadow = true;
        sun.shadow.mapSize.setScalar(this.profile.shadow);
        const k = sun.shadow.camera;
        k.left = k.bottom = -38;
        k.right = k.top = 38;
        k.near = 10;
        k.far = 180;
        sun.shadow.bias = -0.0004;
        sun.shadow.normalBias = 0.05;
        // Le décor ne bouge pas : l'ombre est calculée une seule fois.
        this.renderer.shadowMap.autoUpdate = false;
        this.renderer.shadowMap.needsUpdate = true;
      }
      this.scene.add(sun, sun.target);
      this.sun = sun;
    }
  }

  /** Applique les réglages à chaud (le panneau de pause les modifie en direct). */
  applySettings() {
    const s = this.hooks.settings();
    this.cam.settings = s.camera;
    if (this.move) {
      const t = this.move.tuning;
      t.runSpeed = s.movement.runSpeed;
      t.sprintSpeed = Math.max(s.movement.sprintSpeed, s.movement.runSpeed);
      t.acceleration = s.movement.acceleration;
      t.deceleration = s.movement.deceleration;
      t.jumpHeight = s.movement.jumpHeight;
    }
    this.targets?.color.set(s.gameplay.targetColor);
    audio.levels = s.audio;
    if (!s.graphics.adaptiveResolution) this.adaptive = new AdaptiveResolution();
    if (this.renderer) this.resize();
  }

  // --- Cycle de vie -------------------------------------------------------

  /** Démarre ou reprend. Doit suivre un geste de l'utilisateur. */
  begin(withPointer: boolean) {
    if (this.status !== 'ready' && this.status !== 'paused') return;
    audio.unlock();
    if (withPointer) this.lock();
    this.input.setEnabled(true);
    if (!withPointer) this.input.kind = this.input.kind === 'mouse' ? 'gamepad' : this.input.kind;
    if (this.spec.mode && this.hooks.settings().gameplay.countdown) {
      this.countdown = 3;
      this.setStatus('countdown');
    } else this.run();
  }

  private run() {
    this.setStatus('running');
    if (!this.mode && this.spec.mode) {
      this.mode = getMode(this.spec.mode).create();
      this.mode.start(this.ctx);
    }
  }

  pause() {
    if (this.status !== 'running' && this.status !== 'countdown') return;
    this.setStatus('paused');
    this.input.setEnabled(false);
    this.wantsLock = false;
    if (document.pointerLockElement) document.exitPointerLock();
  }

  private finish() {
    this.setStatus('ended');
    this.input.setEnabled(false);
    this.wantsLock = false;
    if (document.pointerLockElement) document.exitPointerLock();
    this.tracker.sample(this.config.duration);
    this.hooks.onEnd(
      buildRecord(this.tracker, {
        mode: this.spec.mode!, env: this.spec.env, weapon: this.spec.weapon, difficulty: this.spec.difficulty, input: this.input.kind, duration: this.time,
      }),
    );
  }

  private setStatus(s: GameStatus) {
    this.status = s;
    this.pushHud();
  }

  private lock() {
    this.wantsLock = true;
    const el = this.canvas as HTMLCanvasElement & { requestPointerLock(o?: { unadjustedMovement: boolean }): Promise<void> | void };
    if (!el.requestPointerLock) return;
    // Mouvement brut (sans accélération système) si le navigateur le permet.
    const raw = el.requestPointerLock({ unadjustedMovement: true });
    if (raw instanceof Promise)
      raw.catch((e: DOMException) => {
        if (e.name === 'NotSupportedError') void Promise.resolve(el.requestPointerLock()).catch(this.lockFailed);
        else this.lockFailed();
      });
  }

  /** Chrome refuse une nouvelle capture juste après Échap : on revient en pause. */
  private lockFailed = () => {
    if (!document.pointerLockElement) this.pause();
  };

  private onLock = () => {
    if (!document.pointerLockElement && this.wantsLock) this.pause();
  };
  private onVisibility = () => {
    if (document.hidden) this.pause();
  };
  private onLost = (e: Event) => {
    e.preventDefault();
    useHud.setState({ status: 'error', error: 'La carte graphique a interrompu l’affichage. Relancez en qualité inférieure.' });
    cancelAnimationFrame(this.raf);
  };

  resize = () => {
    if (!this.renderer) return;
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setPixelRatio(this.profile.pixelRatio * this.adaptive.scale);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    if (this.view) {
      this.view.camera.aspect = w / h;
      this.view.camera.updateProjectionMatrix();
    }
  };

  // --- Boucle -------------------------------------------------------------

  private loop = (now: number) => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    const real = (now - this.last) / 1000;
    this.last = now;
    if (real <= 0) return;
    const dt = Math.min(real, 0.1);

    this.fpsFrames++;
    this.fpsTime += real;
    if (this.fpsTime >= 0.5) {
      this.fps = this.fpsFrames / this.fpsTime;
      this.fpsFrames = this.fpsTime = 0;
    }
    if (this.status === 'running' && this.hooks.settings().graphics.adaptiveResolution && this.adaptive.sample(real)) this.resize();

    if (this.status === 'countdown') {
      const before = Math.ceil(this.countdown);
      this.countdown -= dt;
      if (Math.ceil(this.countdown) !== before) audio.click(this.countdown <= 0);
      if (this.countdown <= 0) this.run();
    }
    if (this.status === 'running' || this.status === 'countdown') this.step(dt);
    else if (this.status === 'ended' || this.status === 'ready') this.effects.update(dt);
    this.render();

    this.hudClock += real;
    if (this.hudClock > 1 / 12) {
      this.hudClock = 0;
      this.pushHud();
    }
  };

  private step(dt: number) {
    const s = this.hooks.settings();
    const zoom = this.weapon.stats.zoom;
    const f = this.input.poll(dt, this.weapon.ads, zoom, this.slow);
    if (f.pausePressed) return this.pause();
    this.cam.look(f.yaw, f.pitch);

    const live = this.status === 'running';
    this.stepMovement(dt, f, live);
    const shots = this.weapon.update(dt, {
      fire: f.fire && live, firePressed: f.firePressed && live, ads: f.ads, reload: f.reloadPressed, sprinting: this.move.sprinting,
    });
    if (f.reloadPressed && this.weapon.reloading === 0) audio.reload();
    this.cam.update(dt, this.move, this.weapon.ads, zoom);
    this.syncCamera();

    if (live) {
      this.time += dt;
      this.ctx.time = this.time;
      this.targets.update(dt);
    }
    for (let i = 0; i < shots; i++) this.shoot(s);
    this.cam.direction(this.dir);

    const aimed = this.targets.raycast(this.eye, this.dir);
    if (this.input.kind === 'gamepad' && s.gamepad.aimAssist > 0) {
      const near = 1 - Math.min(1, this.targets.nearestAngle(this.eye, this.dir) / (4 * DEG));
      this.slow = 1 - s.gamepad.aimAssist * 0.65 * near;
    } else this.slow = 1;

    if (live && this.mode) {
      this.mode.update(this.ctx, dt, aimed);
      this.tracker.sample(this.time);
      if (this.time >= this.config.duration) return this.finish();
    }
    this.effects.update(dt);
    this.view.update(dt, this.cam, this.move, s.camera.cameraBob);
    // Sans arme affichée, il n'y a pas de point rouge : le viseur reste.
    this.hooks.onAds(s.gameplay.weaponVisible ? this.weapon.ads : 0);
  }

  private stepMovement(dt: number, f: Frame, live: boolean) {
    const m = this.moveInput;
    m.x = live ? f.x : 0;
    m.y = live ? f.y : 0;
    m.yaw = this.cam.yaw;
    m.sprint = f.sprint;
    m.tacSprint = f.tacSprint;
    m.walk = f.walk;
    m.crouch = f.crouch;
    m.crouchPressed = f.crouchPressed && live;
    m.jumpPressed = f.jumpPressed && live;
    m.ads = this.weapon.ads > 0.05 || f.ads;
    m.busy = this.weapon.wantsFire(f) && live;
    m.mobility = this.weapon.stats.mobility;
    this.move.update(dt, m);
    const e = this.move.events;
    if (e.slideCanceled || e.jumped) this.input.standUp();
    if (e.stepped) audio.step(this.move.sprinting ? 1 : this.move.state === 'crouch' ? 0.35 : 0.7);
    if (e.landed > 2) {
      audio.step(1.3);
      this.input.rumble(0.15, 50);
    }
    if (e.slideStarted) audio.slide();
  }

  private shoot(s: Settings) {
    this.cam.direction(this.dir);
    const aimed = this.targets.raycast(this.eye, this.dir);
    const hit: Hit | null = aimed && { target: aimed.target, head: aimed.head, offset: aimed.offset };
    const wall = this.env.world.raycast(this.eye.x, this.eye.y, this.eye.z, this.dir.x, this.dir.y, this.dir.z, 200);
    const end = this.tmp.copy(this.eye).addScaledVector(this.dir, aimed?.t ?? wall?.t ?? 120);

    if (s.gameplay.weaponVisible) this.effects.tracer(this.view.muzzleWorld(this.camera, this.tmp2), end);
    if (!aimed && wall) this.effects.impact(end, this.tmp2.set(wall.nx, wall.ny, wall.nz));
    if (aimed) this.effects.burst(end, '#ffffff', 4, 2, 0.02);

    this.tracker.shot(hit);
    const kills = this.tracker.kills;
    this.mode?.shot(this.ctx, hit);
    if (hit) {
      const kill = this.tracker.kills > kills;
      if (this.config.health === 0) hit.target.flash = 0.6;
      this.hooks.onHit(kill ? 'kill' : hit.head ? 'head' : 'hit');
      if (kill) audio.kill();
      else audio.hit(hit.head);
    }
    audio.shot(this.weapon.stats.sound);
    const r = this.weapon.stats.recoil;
    const k = s.gameplay.recoil * (1 - this.weapon.ads * 0.35);
    this.cam.recoil(r.pitch * k * (0.85 + Math.random() * 0.3), r.yaw * k * (Math.random() * 2 - 1));
    this.view.fired(s.gameplay.recoil);
    this.input.rumble(0.35, 45);
  }

  private syncCamera() {
    const c = this.cam;
    this.eye.set(c.x, c.y, c.z);
    this.camera.position.copy(this.eye);
    this.camera.rotation.set(c.aimPitch, c.aimYaw, c.roll, 'YXZ');
    if (Math.abs(this.camera.fov - c.fov) > 0.001) this.camera.fov = c.fov;
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }

  private render() {
    const r = this.renderer;
    r.info.reset();
    r.autoClear = true;
    r.render(this.scene, this.camera);
    if (this.hooks.settings().gameplay.weaponVisible) {
      r.autoClear = false;
      r.clearDepth();
      r.render(this.view.scene, this.view.camera);
    }
  }

  private pushHud() {
    const t = this.tracker;
    useHud.setState({
      status: this.status,
      countdown: Math.max(1, Math.ceil(this.countdown)),
      time: this.spec.mode ? Math.max(0, this.config.duration - this.time) : this.time,
      score: Math.round(t.score),
      accuracy: t.shots ? (t.hits / t.shots) * 100 : null,
      tracking: t.trackable > 0 ? (t.onTarget / t.trackable) * 100 : null,
      combo: t.combo,
      ammo: this.weapon?.ammo ?? 0,
      magazine: this.weapon?.stats.magazine ?? 0,
      reloading: (this.weapon?.reloading ?? -1) >= 0,
      speed: this.move?.speed ?? 0,
      move: this.move?.state ?? 'idle',
      tac: this.move?.tacStamina ?? 1,
      fps: Math.round(this.fps),
      input: this.input.kind,
    });
  }

  /** Mesures exposées aux tests automatiques. */
  stats() {
    const i = this.renderer.info;
    return { calls: i.render.calls, triangles: i.render.triangles, geometries: i.memory.geometries, textures: i.memory.textures, scale: this.adaptive.scale, weaponTriangles: this.view.model.triangles };
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.wantsLock = false;
    if (document.pointerLockElement) document.exitPointerLock();
    document.removeEventListener('pointerlockchange', this.onLock);
    document.removeEventListener('visibilitychange', this.onVisibility);
    window.removeEventListener('resize', this.resize);
    this.canvas.removeEventListener('webglcontextlost', this.onLost);
    this.input.dispose();
    this.targets?.dispose();
    this.effects?.dispose();
    this.view?.dispose();
    this.env?.dispose();
    this.sun?.shadow.dispose();
    this.reflections?.dispose();
    this.renderer?.dispose();
  }
}
