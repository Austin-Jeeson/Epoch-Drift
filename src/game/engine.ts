import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {SoundEngine} from './audio';
import {
  createDroneGroup,
  createInsightOrbGroup,
  createMaterialLibrary,
  createPylonGroup,
  createRelayMonument,
  createRover,
  createSharedObstacleGeos,
  createTensorGroup,
  type GameMaterials,
  type RoverRig,
  type SharedObstacleGeos,
} from './models';
import {
  createBrushedMetalTextures,
  createContactShadowTexture,
  createSandstoneTextures,
  createSandTextures,
  createSkyDome,
  createSoftGlowTexture,
} from './textures';

export type GameMode = 'START' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';
export type CameraPreset = 'cinematic' | 'side' | 'dynamic';
export type LightingPreset = 'auto' | 'golden' | 'dusk' | 'twilight';

export interface HudSnapshot {
  mode: GameMode;
  score: number;
  highScore: number;
  orbs: number;
  epoch: number;
  speedKmh: number;
  isNewBest: boolean;
  muted: boolean;
  cameraPreset: CameraPreset;
  lightingPreset: LightingPreset;
  epochBanner: string | null;
}

const STORAGE_HIGH_SCORE = 'epoch_drift_high_score_v1';

interface SkyThemeColors {
  top: THREE.Color;
  mid: THREE.Color;
  horizon: THREE.Color;
  sun: THREE.Color;
  keyColor: THREE.Color;
  keyIntensity: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  rimColor: THREE.Color;
  rimIntensity: number;
  fogDensity: number;
  starStrength: number;
  exposure: number;
}

const THEMES: SkyThemeColors[] = [
  {
    // Golden Hour Mirage
    top: new THREE.Color('#2c1b15'),
    mid: new THREE.Color('#8f492d'),
    horizon: new THREE.Color('#dfa068'),
    sun: new THREE.Color('#fff2d2'),
    keyColor: new THREE.Color('#ffd394'),
    keyIntensity: 2.85,
    hemiSky: new THREE.Color('#8fa4bd'),
    hemiGround: new THREE.Color('#7a4427'),
    hemiIntensity: 1.05,
    rimColor: new THREE.Color('#ffb97a'),
    rimIntensity: 1.35,
    fogDensity: 0.0115,
    starStrength: 0.06,
    exposure: 1.1,
  },
  {
    // Terracotta Dusk
    top: new THREE.Color('#1d110e'),
    mid: new THREE.Color('#6f2d21'),
    horizon: new THREE.Color('#c86d48'),
    sun: new THREE.Color('#ffe0ad'),
    keyColor: new THREE.Color('#ffa870'),
    keyIntensity: 2.55,
    hemiSky: new THREE.Color('#6d7a9c'),
    hemiGround: new THREE.Color('#5a2c1c'),
    hemiIntensity: 0.92,
    rimColor: new THREE.Color('#f08a58'),
    rimIntensity: 1.5,
    fogDensity: 0.0128,
    starStrength: 0.42,
    exposure: 1.08,
  },
  {
    // Deep Espresso Twilight
    top: new THREE.Color('#0f0a0a'),
    mid: new THREE.Color('#341d1a'),
    horizon: new THREE.Color('#8c4f38'),
    sun: new THREE.Color('#f5cf90'),
    keyColor: new THREE.Color('#e2aa7a'),
    keyIntensity: 2.1,
    hemiSky: new THREE.Color('#4a5b7c'),
    hemiGround: new THREE.Color('#341c13'),
    hemiIntensity: 0.85,
    rimColor: new THREE.Color('#d9935a'),
    rimIntensity: 1.65,
    fogDensity: 0.0135,
    starStrength: 0.92,
    exposure: 1.06,
  },
  {
    // Warm Amber Dawn
    top: new THREE.Color('#281915'),
    mid: new THREE.Color('#8b5134'),
    horizon: new THREE.Color('#eab47c'),
    sun: new THREE.Color('#fff6e2'),
    keyColor: new THREE.Color('#ffe0ac'),
    keyIntensity: 2.95,
    hemiSky: new THREE.Color('#9fb3c9'),
    hemiGround: new THREE.Color('#844d2f'),
    hemiIntensity: 1.12,
    rimColor: new THREE.Color('#ffd090'),
    rimIntensity: 1.25,
    fogDensity: 0.011,
    starStrength: 0.14,
    exposure: 1.12,
  },
];

// Pre-allocated scratch math helpers (Zero GC inside render loop)
const _tmpColor = new THREE.Color();
const _tmpColorB = new THREE.Color();
const _tmpVec = new THREE.Vector3();
const _tmpCamPos = new THREE.Vector3();
const _tmpCamLook = new THREE.Vector3();
const _tmpMat4 = new THREE.Matrix4();
const _tmpQuat = new THREE.Quaternion();
const _tmpEuler = new THREE.Euler();
const _tmpScale = new THREE.Vector3();

interface ObstacleEntity {
  type: 'pylon' | 'tensor' | 'drone';
  group: THREE.Group;
  x: number;
  baseY: number;
  y: number;
  w: number;
  h: number;
  phase: number;
  crystal?: THREE.Mesh;
  gimbal?: THREE.Mesh;
  rotors?: THREE.Mesh[];
  scanCone?: THREE.Mesh;
  scanRing?: THREE.Mesh;
  shadow?: THREE.Mesh;
}

interface OrbEntity {
  group: THREE.Group;
  core: THREE.Mesh;
  ringA: THREE.Mesh;
  ringB: THREE.Mesh;
  x: number;
  baseY: number;
  y: number;
  phase: number;
}

interface ParticleEntity {
  sprite: THREE.Sprite;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
  gravity: number;
}

interface RingEntity {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  maxScale: number;
}

interface MonumentEntity {
  group: THREE.Group;
  x: number;
}

interface RibbonPoint {
  x: number;
  y: number;
  z: number;
}

function readHighScore(): number {
  try {
    const val = Number.parseInt(window.localStorage.getItem(STORAGE_HIGH_SCORE) || '0', 10);
    return Number.isFinite(val) && val > 0 ? val : 0;
  } catch {
    return 0;
  }
}

function writeHighScore(val: number): void {
  try {
    window.localStorage.setItem(STORAGE_HIGH_SCORE, String(Math.floor(val)));
  } catch {
    // Storage unavailable
  }
}

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

/** Deterministic organic dune ridge height for background/foreground terrain */
function duneHeightAt(worldX: number, z: number): number {
  const absZ = Math.abs(z);
  const corridorFlat = THREE.MathUtils.smoothstep(absZ, 3.6, 11.5);
  if (corridorFlat <= 0.001) return 0;

  const ridgeA = Math.sin(worldX * 0.036 + z * 0.068) * 0.5 + 0.5;
  const ridgeB = Math.sin(worldX * 0.019 - z * 0.042 + 1.7) * 0.5 + 0.5;
  const sharpA = 1 - Math.abs(ridgeA * 2 - 1);
  const sharpB = 1 - Math.abs(ridgeB * 2 - 1);

  const backBias = z < 0 ? 1.55 : 0.42;
  const height = (sharpA * 4.8 + sharpB * 5.6 + Math.pow(absZ * 0.055, 1.38) * 1.9) * backBias;
  return height * corridorFlat - (z > 0 ? 0.12 * corridorFlat : 0);
}

export class DesertRunnerEngine {
  private container: HTMLElement;
  private onHudUpdate: (snap: HudSnapshot) => void;
  private reducedMotion: boolean;
  private isSoftwareGl: boolean;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private fog!: THREE.FogExp2;
  private keyLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;
  private sky!: ReturnType<typeof createSkyDome>;
  private mats!: GameMaterials;
  private sharedGeos!: SharedObstacleGeos;
  private rover!: RoverRig;
  private sound = new SoundEngine();

  private sandMaps!: ReturnType<typeof createSandTextures>;
  private duneMaps!: ReturnType<typeof createSandTextures>;
  private metalMaps!: ReturnType<typeof createBrushedMetalTextures>;
  private sandstoneMaps!: ReturnType<typeof createSandstoneTextures>;
  private shadowTex!: THREE.CanvasTexture;
  private glowTex!: THREE.CanvasTexture;
  private orbGlowSpriteMat!: THREE.SpriteMaterial;
  private dustSpriteMat!: THREE.SpriteMaterial;
  private sparkSpriteMat!: THREE.SpriteMaterial;
  private shockRingGeo!: THREE.RingGeometry;

  private trackMesh!: THREE.Mesh;
  private duneMesh!: THREE.Mesh;
  private duneBaseXZ!: Float32Array;
  private tickMesh!: THREE.InstancedMesh;
  private tickCount = 26;
  private rockMesh!: THREE.InstancedMesh;
  private rockData: Array<{x: number; z: number; sx: number; sy: number; sz: number; ry: number}> = [];
  private dustPoints!: THREE.Points;
  private dustPositions!: Float32Array;

  private obstacles: ObstacleEntity[] = [];
  private orbs: OrbEntity[] = [];
  private particles: ParticleEntity[] = [];
  private rings: RingEntity[] = [];
  private monuments: MonumentEntity[] = [];
  private ribbonTrail: RibbonPoint[] = [];

  private mode: GameMode = 'START';
  private cameraPreset: CameraPreset = 'cinematic';
  private lightingPreset: LightingPreset = 'auto';

  private worldDist = 0;
  private worldTime = 0;
  private runElapsed = 0;
  private speed = 15.5;
  private rawScore = 0;
  private bonusScore = 0;
  private highScore = readHighScore();
  private isNewBest = false;
  private orbsCollected = 0;
  private orbStreak = 0;
  private orbStreakTimer = 0;
  private epoch = 1;
  private epochBanner: string | null = null;
  private epochBannerTimer = 0;
  private skyPhase = 0.08;
  private spawnTimer = 1.05;
  private lastObsType = '';
  private hitstopTimer = 0;
  private shakeTime = 0;
  private gameOverAt = 0;
  private lastHudEmit = 0;

  // Rover kinematics (world units; y=0 ground plane)
  private roverY = 0;
  private roverVy = 0;
  private roverGrounded = true;
  private jumpsUsed = 0;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private inputJumpHeld = false;
  private inputDuckHeld = false;
  private touchDuckTimer = 0;
  private roverDuckBlend = 0;
  private roverPitch = 0;
  private roverSquashX = 1;
  private roverSquashY = 1;
  private dustEmitTimer = 0;

  // Camera smoothing state
  private camPosCurrent = new THREE.Vector3(-8.5, 4.3, 13.8);
  private camLookCurrent = new THREE.Vector3(6.8, 1.45, -1.2);

  private frameId = 0;
  private disposed = false;
  private lastTickTime = 0;
  private contextLost = false;
  private boundResize: () => void;
  private boundVisibility: () => void;
  private boundContextLost: (e: Event) => void;
  private boundContextRestored: () => void;

  private readonly baseSpeed = 15.5;
  private readonly maxSpeed = 34.0;
  private readonly gravity = 52.0;
  private readonly jumpVel = 18.2;
  private readonly doubleJumpVel = 15.8;
  private readonly fastFallVel = -26.0;
  private readonly scorePerUnit = 1.05;
  private readonly orbBonus = 25;
  private readonly epochInterval = 250;

  constructor(container: HTMLElement, onHudUpdate: (snap: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.reducedMotion = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    this.isSoftwareGl = detectSoftwareWebGL();

    this.boundResize = () => this.resize();
    this.boundVisibility = () => {
      if (document.hidden && this.mode === 'PLAYING') {
        this.togglePause();
      }
    };
    this.boundContextLost = (e: Event) => {
      e.preventDefault();
      this.contextLost = true;
    };
    this.boundContextRestored = () => {
      this.contextLost = false;
      this.renderer.render(this.scene, this.camera);
    };

    this.initScene();
    this.emitHud(true);
    this.lastTickTime = performance.now();
    this.scheduleNextFrame();
  }

  private initScene(): void {
    const width = Math.max(1, this.container.clientWidth || window.innerWidth);
    const height = Math.max(1, this.container.clientHeight || window.innerHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';

    this.container.appendChild(this.renderer.domElement);
    this.renderer.domElement.addEventListener('webglcontextlost', this.boundContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.boundContextRestored);

    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2('#dfa068', 0.0115);
    this.scene.fog = this.fog;

    // Studio environment map for realistic metallic & clearcoat reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(46, width / height, 0.2, 340);
    this.camera.position.copy(this.camPosCurrent);
    this.camera.lookAt(this.camLookCurrent);

    // Three-point outdoor golden-hour desert lighting rig
    this.hemiLight = new THREE.HemisphereLight('#8fa4bd', '#7a4427', 1.05);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight('#ffd394', 2.85);
    this.keyLight.position.set(22, 16, 14);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.width = 2048;
    this.keyLight.shadow.mapSize.height = 2048;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 72;
    this.keyLight.shadow.camera.left = -22;
    this.keyLight.shadow.camera.right = 28;
    this.keyLight.shadow.camera.top = 14;
    this.keyLight.shadow.camera.bottom = -10;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.03;
    this.keyLight.shadow.radius = 2.5;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight('#ffb97a', 1.35);
    this.rimLight.position.set(-18, 8, -20);
    this.scene.add(this.rimLight);

    // Procedural sky dome
    this.sky = createSkyDome();
    this.scene.add(this.sky.mesh);

    // Procedural PBR textures
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.sandMaps = createSandTextures(maxAniso, 14, 1.8);
    this.duneMaps = createSandTextures(maxAniso, 22, 10);
    this.metalMaps = createBrushedMetalTextures(maxAniso);
    this.sandstoneMaps = createSandstoneTextures(maxAniso);
    this.shadowTex = createContactShadowTexture();
    this.glowTex = createSoftGlowTexture();

    this.mats = createMaterialLibrary(this.metalMaps, this.sandstoneMaps, this.shadowTex, this.isSoftwareGl);
    this.sharedGeos = createSharedObstacleGeos();

    this.orbGlowSpriteMat = new THREE.SpriteMaterial({
      map: this.glowTex,
      color: new THREE.Color('#f4c870'),
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.dustSpriteMat = new THREE.SpriteMaterial({
      map: this.glowTex,
      color: new THREE.Color('#dfb98a'),
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    this.sparkSpriteMat = new THREE.SpriteMaterial({
      map: this.glowTex,
      color: new THREE.Color('#ffe8ad'),
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.shockRingGeo = new THREE.RingGeometry(0.42, 0.54, 28);

    // Build infinite scrolling desert world
    this.buildTerrain();
    this.buildMonuments();
    this.buildDustMotes();

    // Build hero rover
    this.rover = createRover(this.mats, this.glowTex);
    this.scene.add(this.rover.root);
    this.scene.add(this.rover.shadowDisc);
    this.scene.add(this.rover.ribbonMesh);
    this.resetRibbon();

    this.applyLightingBlend(0.08);

    window.addEventListener('resize', this.boundResize);
    document.addEventListener('visibilitychange', this.boundVisibility);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private buildTerrain(): void {
    // 1. Central carved sand runner track (flat y = 0 for razor-accurate collision & shadows)
    const trackGeo = new THREE.PlaneGeometry(160, 8.6, 1, 1);
    trackGeo.rotateX(-Math.PI / 2);
    const trackMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#dfc097'),
      map: this.sandMaps.map,
      normalMap: this.sandMaps.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: this.sandMaps.roughnessMap,
      roughness: 0.94,
      metalness: 0.02,
    });
    this.trackMesh = new THREE.Mesh(trackGeo, trackMat);
    this.trackMesh.position.set(30, 0, 0);
    this.trackMesh.receiveShadow = true;
    this.scene.add(this.trackMesh);

    // 2. Massive surrounding sculpted desert dune sea extending smoothly into horizon haze
    const duneW = 190;
    const duneD = 124;
    const segX = 76;
    const segZ = 48;
    const duneGeo = new THREE.PlaneGeometry(duneW, duneD, segX, segZ);
    duneGeo.rotateX(-Math.PI / 2);

    const pos = duneGeo.attributes.position as THREE.BufferAttribute;
    this.duneBaseXZ = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i) + 32;
      const lz = pos.getZ(i) - 18;
      pos.setX(i, lx);
      pos.setZ(i, lz);
      this.duneBaseXZ[i * 2] = lx;
      this.duneBaseXZ[i * 2 + 1] = lz;
      pos.setY(i, duneHeightAt(lx, lz) - 0.04);
    }
    duneGeo.computeVertexNormals();

    const duneMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#cf9767'),
      map: this.duneMaps.map,
      normalMap: this.duneMaps.normalMap,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughnessMap: this.duneMaps.roughnessMap,
      roughness: 0.96,
      metalness: 0.02,
    });
    this.duneMesh = new THREE.Mesh(duneGeo, duneMat);
    this.duneMesh.receiveShadow = true;
    this.scene.add(this.duneMesh);

    // 3. Embedded brushed-gold datum axis ticks along track edge (subtle AI & Data Science motif)
    const tickGeo = new THREE.BoxGeometry(0.14, 0.03, 0.45);
    this.tickMesh = new THREE.InstancedMesh(tickGeo, this.mats.brushedGold, this.tickCount);
    this.tickMesh.frustumCulled = false;
    this.tickMesh.receiveShadow = true;
    this.scene.add(this.tickMesh);

    // 4. Instanced sandstone desert rocks flanking both sides of the dune corridor
    const rockGeo = new THREE.DodecahedronGeometry(0.65, 1);
    const rPos = rockGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < rPos.count; i++) {
      const vx = rPos.getX(i);
      const vy = rPos.getY(i);
      const vz = rPos.getZ(i);
      const bump = 0.8 + 0.34 * Math.sin(vx * 3.1 + vz * 2.7) * Math.cos(vy * 2.4);
      rPos.setXYZ(i, vx * bump, vy * bump * 0.68, vz * bump);
    }
    rockGeo.computeVertexNormals();

    const rockCount = 56;
    this.rockMesh = new THREE.InstancedMesh(rockGeo, this.mats.sandstone, rockCount);
    this.rockMesh.castShadow = true;
    this.rockMesh.receiveShadow = true;
    this.rockMesh.frustumCulled = false;
    this.rockData = [];
    for (let i = 0; i < rockCount; i++) {
      const side = i % 3 === 0 ? 1 : -1;
      const z = side * (4.6 + Math.pow(Math.random(), 1.35) * 18);
      const x = -22 + Math.random() * 145;
      const base = 0.45 + Math.random() * 1.15;
      this.rockData.push({
        x,
        z,
        sx: base * (0.85 + Math.random() * 0.45),
        sy: base * (0.52 + Math.random() * 0.5),
        sz: base * (0.82 + Math.random() * 0.4),
        ry: Math.random() * Math.PI * 2,
      });
      _tmpColor.setHSL(0.055 + Math.random() * 0.025, 0.35 + Math.random() * 0.12, 0.36 + Math.random() * 0.18);
      this.rockMesh.setColorAt(i, _tmpColor);
    }
    if (this.rockMesh.instanceColor) this.rockMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.rockMesh);
    this.updateTrackProps();
  }

  private buildMonuments(): void {
    const positions = [
      {x: 18, z: -26, kind: 0, s: 1.05},
      {x: 52, z: -34, kind: 1, s: 1.25},
      {x: 84, z: -28, kind: 2, s: 1.15},
      {x: 118, z: -36, kind: 0, s: 1.35},
      {x: -10, z: -32, kind: 2, s: 1.0},
    ];
    positions.forEach((p) => {
      const group = createRelayMonument(this.mats, p.kind);
      group.scale.setScalar(p.s);
      group.position.set(p.x, duneHeightAt(p.x, p.z) - 0.6, p.z);
      this.scene.add(group);
      this.monuments.push({group, x: p.x});
    });
  }

  private buildDustMotes(): void {
    const count = 180;
    const geo = new THREE.BufferGeometry();
    this.dustPositions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      this.dustPositions[i * 3] = -24 + Math.random() * 98;
      this.dustPositions[i * 3 + 1] = 0.4 + Math.random() * 11;
      this.dustPositions[i * 3 + 2] = -18 + Math.random() * 28;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(this.dustPositions, 3));
    const mat = new THREE.PointsMaterial({
      color: new THREE.Color('#f7dfb6'),
      map: this.glowTex,
      size: 0.34,
      transparent: true,
      opacity: 0.46,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.dustPoints = new THREE.Points(geo, mat);
    this.dustPoints.frustumCulled = false;
    this.scene.add(this.dustPoints);
  }

  private resetRibbon(): void {
    this.ribbonTrail = [];
    for (let i = 0; i <= this.rover.ribbonSegments; i++) {
      this.ribbonTrail.push({x: -1.1 - i * 0.24, y: 1.02, z: 0});
    }
    this.syncRibbonGeometry();
  }

  private syncRibbonGeometry(): void {
    const pos = this.rover.ribbonPositions;
    const attr = this.rover.ribbonMesh.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i <= this.rover.ribbonSegments; i++) {
      const pt = this.ribbonTrail[i];
      const halfW = 0.14 * (1 - i / (this.rover.ribbonSegments + 2));
      const base = i * 6;
      pos[base] = pt.x;
      pos[base + 1] = pt.y + halfW * 0.45;
      pos[base + 2] = pt.z + halfW;
      pos[base + 3] = pt.x;
      pos[base + 4] = pt.y - halfW * 0.45;
      pos[base + 5] = pt.z - halfW;
    }
    attr.needsUpdate = true;
    this.rover.ribbonMesh.geometry.computeVertexNormals();
  }

  private updateTrackProps(): void {
    const spacing = 5.5;
    const offset = this.worldDist % spacing;
    for (let i = 0; i < this.tickCount; i++) {
      const isBack = i % 2 === 0;
      const idx = Math.floor(i / 2);
      const x = -18 + idx * spacing - offset;
      const z = isBack ? -3.4 : 3.4;
      _tmpVec.set(x, 0.015, z);
      _tmpEuler.set(0, 0, 0);
      _tmpQuat.setFromEuler(_tmpEuler);
      const major = Math.floor((x + this.worldDist) / spacing) % 4 === 0;
      _tmpScale.set(major ? 1.5 : 1, 1, major ? 1.45 : 1);
      _tmpMat4.compose(_tmpVec, _tmpQuat, _tmpScale);
      this.tickMesh.setMatrixAt(i, _tmpMat4);
    }
    this.tickMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < this.rockData.length; i++) {
      const r = this.rockData[i];
      const y = duneHeightAt(r.x + this.worldDist, r.z) - 0.14;
      _tmpVec.set(r.x, y, r.z);
      _tmpEuler.set(0, r.ry, 0);
      _tmpQuat.setFromEuler(_tmpEuler);
      _tmpScale.set(r.sx, r.sy, r.sz);
      _tmpMat4.compose(_tmpVec, _tmpQuat, _tmpScale);
      this.rockMesh.setMatrixAt(i, _tmpMat4);
    }
    this.rockMesh.instanceMatrix.needsUpdate = true;
  }

  private updateDunesGeometry(): void {
    const pos = this.duneMesh.geometry.attributes.position as THREE.BufferAttribute;
    const scroll = this.worldDist;
    for (let i = 0; i < pos.count; i++) {
      const lx = this.duneBaseXZ[i * 2];
      const lz = this.duneBaseXZ[i * 2 + 1];
      pos.setY(i, duneHeightAt(lx + scroll, lz) - 0.04);
    }
    pos.needsUpdate = true;
    this.duneMesh.geometry.computeVertexNormals();
  }

  private applyLightingBlend(phase: number): void {
    const count = THEMES.length;
    const wrapped = ((phase % count) + count) % count;
    const idxA = Math.floor(wrapped);
    const idxB = (idxA + 1) % count;
    const t = wrapped - idxA;
    const s = t * t * (3 - 2 * t);
    const a = THEMES[idxA];
    const b = THEMES[idxB];

    this.sky.uniforms.uTopColor.value.copy(a.top).lerp(b.top, s);
    this.sky.uniforms.uMidColor.value.copy(a.mid).lerp(b.mid, s);
    this.sky.uniforms.uHorizonColor.value.copy(a.horizon).lerp(b.horizon, s);
    this.sky.uniforms.uSunColor.value.copy(a.sun).lerp(b.sun, s);
    this.sky.uniforms.uStarStrength.value = THREE.MathUtils.lerp(a.starStrength, b.starStrength, s);

    _tmpColor.copy(a.horizon).lerp(b.horizon, s);
    this.fog.color.copy(_tmpColor);
    this.fog.density = THREE.MathUtils.lerp(a.fogDensity, b.fogDensity, s);

    this.keyLight.color.copy(a.keyColor).lerp(b.keyColor, s);
    this.keyLight.intensity = THREE.MathUtils.lerp(a.keyIntensity, b.keyIntensity, s);

    this.hemiLight.color.copy(a.hemiSky).lerp(b.hemiSky, s);
    this.hemiLight.groundColor.copy(a.hemiGround).lerp(b.hemiGround, s);
    this.hemiLight.intensity = THREE.MathUtils.lerp(a.hemiIntensity, b.hemiIntensity, s);

    this.rimLight.color.copy(a.rimColor).lerp(b.rimColor, s);
    this.rimLight.intensity = THREE.MathUtils.lerp(a.rimIntensity, b.rimIntensity, s);

    this.renderer.toneMappingExposure = THREE.MathUtils.lerp(a.exposure, b.exposure, s);

    // Subtle sun disc position tracks mood slightly
    const sunElev = THREE.MathUtils.lerp(0.24, 0.12, Math.sin(wrapped * Math.PI * 0.5) * 0.5 + 0.5);
    this.sky.uniforms.uSunDir.value.set(0.76, sunElev, -0.58).normalize();
    _tmpColorB.copy(this.sky.uniforms.uSunDir.value as unknown as THREE.Color);
    this.keyLight.position.set(22, 10 + sunElev * 30, 12);
  }

  private emitParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    startScale: number,
    endScale: number,
    life: number,
    gravity: number,
    isSpark = false,
  ): void {
    if (this.particles.length >= 64) {
      const oldest = this.particles.shift();
      if (oldest) {
        this.scene.remove(oldest.sprite);
        oldest.sprite.material.dispose();
      }
    }
    const baseMat = isSpark ? this.sparkSpriteMat : this.dustSpriteMat;
    const mat = baseMat.clone();
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(x, y, z);
    sprite.scale.setScalar(startScale);
    this.scene.add(sprite);
    this.particles.push({sprite, vx, vy, vz, life, maxLife: life, startScale, endScale, gravity});
  }

  private emitDustBurst(x: number, y: number, count: number, scale = 1, isCrash = false): void {
    const n = this.reducedMotion ? Math.min(count, 4) : count;
    for (let i = 0; i < n; i++) {
      this.emitParticle(
        x + (Math.random() - 0.5) * 1.1,
        y + 0.12 + Math.random() * 0.35,
        (Math.random() - 0.5) * 1.1,
        -this.speed * (0.28 + Math.random() * 0.3) + (isCrash ? (Math.random() - 0.5) * 12 : 0),
        (1.4 + Math.random() * 3.8) * scale,
        (Math.random() - 0.5) * (isCrash ? 8.5 : 3.2),
        (0.45 + Math.random() * 0.4) * scale,
        (1.35 + Math.random() * 0.8) * scale,
        0.42 + Math.random() * 0.38,
        isCrash ? 14 : 4,
        isCrash && i % 3 === 0,
      );
    }
  }

  private emitShockRing(x: number, y: number, colorHex: string, maxScale = 2.5): void {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colorHex),
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(this.shockRingGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, Math.max(0.08, y), 0);
    mesh.scale.setScalar(0.35);
    this.scene.add(mesh);
    this.rings.push({mesh, mat, life: 0.34, maxLife: 0.34, maxScale});
  }

  private spawnOrbArc(startX: number, baseY: number, count: number, spacing: number, arch: number): void {
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      const y = baseY + Math.sin(t * Math.PI) * arch;
      const orb = createInsightOrbGroup(this.mats, this.sharedGeos, this.orbGlowSpriteMat);
      orb.group.position.set(startX + i * spacing, y, 0);
      this.scene.add(orb.group);
      this.orbs.push({
        group: orb.group,
        core: orb.core,
        ringA: orb.ringA,
        ringB: orb.ringB,
        x: startX + i * spacing,
        baseY: y,
        y,
        phase: Math.random() * Math.PI * 2 + i * 0.55,
      });
    }
  }

  private spawnPattern(): void {
    const spawnX = 48;
    const difficulty = THREE.MathUtils.clamp((this.speed - this.baseSpeed) / (this.maxSpeed - this.baseSpeed), 0, 1);
    const roll = Math.random();
    let kind: 'pylon' | 'double_pylon' | 'tensor' | 'drone' | 'orb_wave' = 'pylon';

    if (this.epoch === 1 && this.rawScore < 65) {
      kind = roll < 0.7 ? 'pylon' : 'orb_wave';
    } else if (roll < 0.28) {
      kind = 'pylon';
    } else if (roll < 0.52) {
      kind = 'tensor';
    } else if (roll < 0.76 && this.lastObsType !== 'drone') {
      kind = 'drone';
    } else if (roll < 0.9 && difficulty > 0.12) {
      kind = 'double_pylon';
    } else {
      kind = 'orb_wave';
    }

    if (kind === 'pylon') {
      const h = 1.95 + Math.random() * 0.85;
      const p = createPylonGroup(this.mats, h, this.sharedGeos);
      p.group.position.set(spawnX, 0, 0);
      this.scene.add(p.group);
      this.obstacles.push({
        type: 'pylon',
        group: p.group,
        x: spawnX,
        baseY: 0,
        y: 0,
        w: 1.05,
        h: h - 0.15,
        phase: Math.random() * Math.PI * 2,
        crystal: p.crystal,
        gimbal: p.gimbal,
      });
      if (Math.random() < 0.8) {
        this.spawnOrbArc(spawnX - 2.2, h + 1.15, 3, 2.2, 0.85);
      }
    } else if (kind === 'double_pylon') {
      const h1 = 1.85 + Math.random() * 0.45;
      const h2 = 2.35 + Math.random() * 0.6;
      const p1 = createPylonGroup(this.mats, h1, this.sharedGeos);
      p1.group.position.set(spawnX, 0, 0);
      this.scene.add(p1.group);
      this.obstacles.push({
        type: 'pylon',
        group: p1.group,
        x: spawnX,
        baseY: 0,
        y: 0,
        w: 1.05,
        h: h1 - 0.15,
        phase: 0,
        crystal: p1.crystal,
        gimbal: p1.gimbal,
      });

      const p2 = createPylonGroup(this.mats, h2, this.sharedGeos);
      p2.group.position.set(spawnX + 1.95, 0, 0);
      this.scene.add(p2.group);
      this.obstacles.push({
        type: 'pylon',
        group: p2.group,
        x: spawnX + 1.95,
        baseY: 0,
        y: 0,
        w: 1.05,
        h: h2 - 0.15,
        phase: 1.4,
        crystal: p2.crystal,
        gimbal: p2.gimbal,
      });

      this.spawnOrbArc(spawnX - 1.2, h2 + 1.1, 3, 2.2, 0.9);
    } else if (kind === 'tensor') {
      const w = 2.1 + Math.random() * 0.8;
      const h = 1.45 + Math.random() * 0.65;
      const tiers = h > 1.75 ? 3 : 2;
      const g = createTensorGroup(this.mats, w, h, tiers, this.sharedGeos);
      g.position.set(spawnX, 0, 0);
      this.scene.add(g);
      this.obstacles.push({
        type: 'tensor',
        group: g,
        x: spawnX,
        baseY: 0,
        y: 0,
        w: w * 0.92,
        h: h - 0.1,
        phase: 0,
      });
      if (Math.random() < 0.72) {
        this.spawnOrbArc(spawnX - 1.8, h + 1.2, 3, 1.9, 0.65);
      }
    } else if (kind === 'drone') {
      // Hover height cleanly clears ducked rover (~1.05 tall) while clipping standing rover (~1.62 tall)
      const hoverY = 1.82;
      const d = createDroneGroup(this.mats, this.sharedGeos, this.glowTex, hoverY);
      d.group.position.set(spawnX, hoverY, 0);
      this.scene.add(d.group);
      this.obstacles.push({
        type: 'drone',
        group: d.group,
        x: spawnX,
        baseY: hoverY,
        y: hoverY,
        w: 1.55,
        h: 0.72,
        phase: Math.random() * Math.PI * 2,
        rotors: d.rotors,
        scanCone: d.scanCone,
        scanRing: d.scanRing,
        shadow: d.shadow,
      });
      this.spawnOrbArc(spawnX - 1.8, 0.72, 3, 2.0, 0);
    } else {
      const high = Math.random() < 0.45;
      this.spawnOrbArc(spawnX, high ? 2.5 : 1.05, 4, 2.35, high ? 1.8 : 0.75);
    }

    this.lastObsType = kind;
    const minGap = THREE.MathUtils.lerp(1.18, 0.72, difficulty);
    const maxGap = THREE.MathUtils.lerp(1.82, 1.12, difficulty);
    this.spawnTimer = THREE.MathUtils.lerp(minGap, maxGap, Math.random()) * (kind === 'orb_wave' ? 0.74 : 1);
  }

  private clearDynamicEntities(): void {
    this.obstacles.forEach((o) => this.scene.remove(o.group));
    this.obstacles = [];
    this.orbs.forEach((o) => this.scene.remove(o.group));
    this.orbs = [];
    this.particles.forEach((p) => {
      this.scene.remove(p.sprite);
      p.sprite.material.dispose();
    });
    this.particles = [];
    this.rings.forEach((r) => {
      this.scene.remove(r.mesh);
      r.mat.dispose();
    });
    this.rings = [];
  }

  // =========================================================================
  // Public Game Controls
  // =========================================================================
  public startGame(): void {
    this.sound.unlock();
    this.sound.playUiTick();
    this.clearDynamicEntities();

    this.mode = 'PLAYING';
    this.runElapsed = 0;
    this.speed = this.baseSpeed;
    this.rawScore = 0;
    this.bonusScore = 0;
    this.isNewBest = false;
    this.orbsCollected = 0;
    this.orbStreak = 0;
    this.orbStreakTimer = 0;
    this.epoch = 1;
    this.epochBanner = null;
    this.epochBannerTimer = 0;
    this.spawnTimer = 0.85;
    this.lastObsType = '';
    this.hitstopTimer = 0;
    this.shakeTime = 0;

    this.roverY = 0;
    this.roverVy = 0;
    this.roverGrounded = true;
    this.jumpsUsed = 0;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.inputJumpHeld = false;
    this.inputDuckHeld = false;
    this.touchDuckTimer = 0;
    this.roverDuckBlend = 0;
    this.roverPitch = 0;
    this.roverSquashX = 1;
    this.roverSquashY = 1;
    this.resetRibbon();

    this.emitHud(true);
  }

  public togglePause(): void {
    if (this.mode === 'PLAYING') {
      this.mode = 'PAUSED';
      this.sound.playUiTick();
      this.emitHud(true);
    } else if (this.mode === 'PAUSED') {
      this.mode = 'PLAYING';
      this.lastTickTime = performance.now();
      this.sound.playUiTick();
      this.emitHud(true);
    }
  }

  public toggleMute(): boolean {
    const muted = this.sound.toggleMute();
    this.emitHud(true);
    return muted;
  }

  public setCameraPreset(preset: CameraPreset): void {
    this.cameraPreset = preset;
    this.sound.unlock();
    this.sound.playUiTick();
    this.emitHud(true);
  }

  public setLightingPreset(preset: LightingPreset): void {
    this.lightingPreset = preset;
    this.sound.unlock();
    this.sound.playUiTick();
    this.emitHud(true);
  }

  private executeJump(): boolean {
    if (this.roverGrounded || this.coyoteTimer > 0) {
      this.roverVy = this.jumpVel;
      this.roverGrounded = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.jumpsUsed = 1;
      this.roverSquashX = 0.86;
      this.roverSquashY = 1.18;
      this.emitDustBurst(0, 0, 8, 0.9);
      this.sound.playJump(false);
      return true;
    }
    if (this.jumpsUsed < 2) {
      this.roverVy = this.doubleJumpVel;
      this.jumpsUsed = 2;
      this.jumpBufferTimer = 0;
      this.roverSquashX = 0.88;
      this.roverSquashY = 1.16;
      this.emitShockRing(0, this.roverY + 0.15, '#ecc77d', 2.6);
      this.emitDustBurst(0, this.roverY + 0.1, 6, 0.72);
      this.sound.playJump(true);
      return true;
    }
    return false;
  }

  public pressJump(): void {
    this.sound.unlock();
    if (this.mode === 'START') {
      this.startGame();
      return;
    }
    if (this.mode === 'GAME_OVER') {
      if (performance.now() - this.gameOverAt > 360) {
        this.startGame();
      }
      return;
    }
    if (this.mode === 'PAUSED') {
      this.togglePause();
      return;
    }
    this.inputJumpHeld = true;
    if (!this.executeJump()) {
      this.jumpBufferTimer = 0.12;
    }
  }

  public releaseJump(): void {
    this.inputJumpHeld = false;
    if (this.mode === 'PLAYING' && this.roverVy > 4.0) {
      this.roverVy *= 0.48;
    }
  }

  public pressDuck(playSound = true): void {
    this.sound.unlock();
    if (this.mode !== 'PLAYING') return;
    const wasDuck = this.inputDuckHeld || this.touchDuckTimer > 0;
    this.inputDuckHeld = true;
    if (!this.roverGrounded && this.roverVy > this.fastFallVel) {
      this.roverVy = this.fastFallVel;
      this.roverSquashX = 0.9;
      this.roverSquashY = 1.16;
    }
    if (!wasDuck && playSound) {
      this.sound.playDuck();
    }
  }

  public releaseDuck(): void {
    this.inputDuckHeld = false;
    this.touchDuckTimer = 0;
  }

  public triggerSwipeDuck(): void {
    if (this.mode !== 'PLAYING') return;
    this.touchDuckTimer = 0.6;
    this.pressDuck(true);
  }

  private triggerGameOver(): void {
    this.mode = 'GAME_OVER';
    this.gameOverAt = performance.now();
    this.hitstopTimer = this.reducedMotion ? 0 : 0.065;
    this.shakeTime = this.reducedMotion ? 0 : 0.38;

    this.sound.playCrash();
    this.emitDustBurst(0.2, this.roverY + 0.55, 22, 1.35, true);
    this.emitShockRing(0.2, this.roverY + 0.2, '#e26238', 3.4);

    const finalScore = Math.floor(this.rawScore + this.bonusScore);
    if (finalScore > this.highScore) {
      this.highScore = finalScore;
      this.isNewBest = true;
      writeHighScore(finalScore);
    }
    this.emitHud(true);
  }

  // =========================================================================
  // Fixed-Delta Simulation Update & Rendering
  // =========================================================================
  private update(dt: number): void {
    this.worldTime += dt;
    this.sky.uniforms.uTime.value = this.worldTime;

    if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    // Target lighting mood phase
    let targetPhase = (this.rawScore + this.bonusScore) / this.epochInterval * 0.78;
    if (this.lightingPreset === 'golden') targetPhase = 0.02;
    else if (this.lightingPreset === 'dusk') targetPhase = 1.0;
    else if (this.lightingPreset === 'twilight') targetPhase = 2.0;
    else if (this.mode === 'START') targetPhase = 0.14 + Math.sin(this.worldTime * 0.08) * 0.12;

    this.skyPhase = THREE.MathUtils.damp(this.skyPhase, targetPhase, this.lightingPreset === 'auto' ? 1.4 : 3.2, dt);
    this.applyLightingBlend(this.skyPhase);

    // Ambient scrolling speed
    const moveSpeed = this.mode === 'PLAYING' ? this.speed : this.mode === 'START' ? 6.5 : 1.0;
    if (this.mode !== 'PAUSED') {
      this.worldDist += moveSpeed * dt;

      // Scroll sand track & distant dunes UV cleanly matching obstacle velocity
      this.sandMaps.map.offset.x += (moveSpeed * dt) / 11.4;
      this.sandMaps.normalMap.offset.x = this.sandMaps.map.offset.x;
      this.sandMaps.roughnessMap.offset.x = this.sandMaps.map.offset.x;

      this.duneMaps.map.offset.x += (moveSpeed * dt) / 8.6;
      this.duneMaps.normalMap.offset.x = this.duneMaps.map.offset.x;
      this.duneMaps.roughnessMap.offset.x = this.duneMaps.map.offset.x;

      this.updateDunesGeometry();

      // Scroll rocks
      for (let i = 0; i < this.rockData.length; i++) {
        const r = this.rockData[i];
        r.x -= moveSpeed * dt;
        if (r.x < -30) {
          r.x = 112 + Math.random() * 24;
        }
      }
      this.updateTrackProps();

      // Scroll distant monuments
      for (let i = 0; i < this.monuments.length; i++) {
        const m = this.monuments[i];
        m.x -= moveSpeed * dt * 0.55;
        if (m.x < -42) m.x = 128 + Math.random() * 32;
        m.group.position.x = m.x;
        m.group.position.y = duneHeightAt(m.x + this.worldDist, m.group.position.z) - 0.6;
      }

      // Drift ambient desert dust motes
      const dAttr = this.dustPoints.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < dAttr.count; i++) {
        let px = this.dustPositions[i * 3] - moveSpeed * dt * 0.85;
        let py = this.dustPositions[i * 3 + 1] + Math.sin(this.worldTime * 0.8 + i) * dt * 0.12;
        if (px < -24) {
          px = 74 + Math.random() * 16;
          py = 0.4 + Math.random() * 10;
        }
        this.dustPositions[i * 3] = px;
        this.dustPositions[i * 3 + 1] = py;
      }
      dAttr.needsUpdate = true;

      // Update active particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          this.scene.remove(p.sprite);
          p.sprite.material.dispose();
          this.particles.splice(i, 1);
          continue;
        }
        p.vy -= p.gravity * dt;
        p.sprite.position.x += p.vx * dt;
        p.sprite.position.y = Math.max(0.05, p.sprite.position.y + p.vy * dt);
        p.sprite.position.z += p.vz * dt;
        const progress = 1 - p.life / p.maxLife;
        p.sprite.scale.setScalar(THREE.MathUtils.lerp(p.startScale, p.endScale, progress));
        p.sprite.material.opacity = (1 - progress) * (p.sprite.material.blending === THREE.AdditiveBlending ? 0.9 : 0.48);
      }

      // Update shockwave rings
      for (let i = this.rings.length - 1; i >= 0; i--) {
        const r = this.rings[i];
        r.life -= dt;
        if (r.life <= 0) {
          this.scene.remove(r.mesh);
          r.mat.dispose();
          this.rings.splice(i, 1);
          continue;
        }
        const t = 1 - r.life / r.maxLife;
        r.mesh.scale.setScalar(THREE.MathUtils.lerp(0.35, r.maxScale, 1 - (1 - t) * (1 - t)));
        r.mat.opacity = (1 - t) * 0.78;
      }
    }

    // Rotate rover wheels, LiDAR optics, and thruster pulse continuously
    if (this.mode !== 'PAUSED') {
      const wheelRot = moveSpeed * dt * 2.4;
      this.rover.wheels.forEach((w) => {
        w.rotation.z -= wheelRot;
      });
      this.rover.lidarHead.rotation.y += dt * 4.5;
      const pulse = 0.86 + Math.sin(this.worldTime * 18) * 0.14;
      this.rover.thrusterGlows.forEach((g) => g.scale.set(0.56 * pulse, 0.46 * pulse, 1));
    }

    // Active Gameplay Simulation
    if (this.mode === 'PLAYING') {
      this.runElapsed += dt;
      const targetSpeed = this.baseSpeed + (this.maxSpeed - this.baseSpeed) * (1 - Math.exp(-this.runElapsed * 0.048));
      this.speed = THREE.MathUtils.damp(this.speed, targetSpeed, 2.5, dt);

      this.rawScore += this.speed * this.scorePerUnit * dt;
      const totalScore = this.rawScore + this.bonusScore;

      const nextEpoch = 1 + Math.floor(totalScore / this.epochInterval);
      if (nextEpoch > this.epoch) {
        this.epoch = nextEpoch;
        this.epochBanner = `Epoch ${this.epoch}`;
        this.epochBannerTimer = 2.0;
        this.sound.playEpoch();
      }
      if (this.epochBannerTimer > 0) {
        this.epochBannerTimer -= dt;
        if (this.epochBannerTimer <= 0) this.epochBanner = null;
      }
      if (this.orbStreakTimer > 0) {
        this.orbStreakTimer -= dt;
        if (this.orbStreakTimer <= 0) this.orbStreak = 0;
      }
      if (this.touchDuckTimer > 0) {
        this.touchDuckTimer = Math.max(0, this.touchDuckTimer - dt);
      }

      const duckActive = this.inputDuckHeld || this.touchDuckTimer > 0;
      this.roverDuckBlend = THREE.MathUtils.damp(this.roverDuckBlend, duckActive ? 1 : 0, 22, dt);

      if (this.roverGrounded) this.coyoteTimer = 0.09;
      else this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
      if (this.jumpBufferTimer > 0) this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);

      // Vertical physics
      if (!this.roverGrounded) {
        this.roverVy -= this.gravity * dt;
        this.roverY += this.roverVy * dt;
        if (this.roverY <= 0) {
          const impact = Math.abs(this.roverVy);
          this.roverY = 0;
          this.roverVy = 0;
          this.roverGrounded = true;
          this.jumpsUsed = 0;
          const squash = THREE.MathUtils.clamp(impact / 32, 0.1, 0.28);
          this.roverSquashX = 1 + squash;
          this.roverSquashY = 1 - squash * 0.85;
          this.emitDustBurst(0, 0, impact > 19 ? 11 : 6, impact > 19 ? 1.15 : 0.78);
          this.sound.playLand(impact / 26);
          if (this.jumpBufferTimer > 0) this.executeJump();
        }
      } else {
        this.roverY = 0;
        this.dustEmitTimer -= dt;
        if (this.dustEmitTimer <= 0) {
          this.dustEmitTimer = duckActive ? 0.04 : 0.072;
          this.emitParticle(
            -0.95,
            0.14,
            (Math.random() < 0.5 ? -0.68 : 0.68) + (Math.random() - 0.5) * 0.15,
            -this.speed * 0.35 - Math.random() * 2,
            0.4 + Math.random() * 0.7,
            (Math.random() - 0.5) * 0.8,
            duckActive ? 0.52 : 0.34,
            duckActive ? 1.25 : 0.92,
            0.34 + Math.random() * 0.2,
            1.6,
            false,
          );
        }
      }

      // Rover spring scale & pitch feel
      this.roverSquashX = THREE.MathUtils.damp(this.roverSquashX, 1, 14, dt);
      this.roverSquashY = THREE.MathUtils.damp(this.roverSquashY, 1, 14, dt);
      const targetPitch = this.roverGrounded
        ? (duckActive ? -0.08 : Math.sin(this.worldTime * 14) * 0.015)
        : THREE.MathUtils.clamp(this.roverVy * 0.018, -0.26, 0.28);
      this.roverPitch = THREE.MathUtils.damp(this.roverPitch, targetPitch, 14, dt);

      // Spawner
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) this.spawnPattern();

      // Forgiving hero hitbox (shrinks vertically when ducking to clear drones cleanly!)
      const rHalfW = 0.82;
      const rTop = this.roverY + THREE.MathUtils.lerp(1.52, 0.94, this.roverDuckBlend);
      const rBot = this.roverY + 0.08;

      // Update obstacles & collide
      for (let i = this.obstacles.length - 1; i >= 0; i--) {
        const obs = this.obstacles[i];
        obs.x -= this.speed * dt;
        obs.group.position.x = obs.x;

        if (obs.type === 'pylon' && obs.crystal && obs.gimbal) {
          obs.crystal.rotation.y += dt * 2.2;
          obs.gimbal.rotation.y -= dt * 1.4;
          obs.gimbal.rotation.z += dt * 0.8;
        } else if (obs.type === 'drone') {
          const bob = Math.sin(this.worldTime * 4.5 + obs.phase) * 0.1;
          obs.y = obs.baseY + bob;
          obs.group.position.y = obs.y;
          obs.rotors?.forEach((r, idx) => {
            r.rotation.y += dt * (idx === 0 ? 28 : -28);
          });
          if (obs.scanCone) {
            const p = 0.82 + Math.sin(this.worldTime * 8 + obs.phase) * 0.18;
            this.mats.scanConeMat.opacity = 0.12 * p;
            this.mats.scanRingMat.opacity = 0.45 * p;
          }
          if (obs.shadow) obs.shadow.position.y = -obs.y + 0.025;
        }

        if (obs.x < -22) {
          this.scene.remove(obs.group);
          this.obstacles.splice(i, 1);
          continue;
        }

        const oHalfW = obs.w * 0.44;
        const oBot = obs.type === 'drone' ? obs.y - obs.h * 0.36 : 0;
        const oTop = obs.type === 'drone' ? obs.y + obs.h * 0.48 : obs.h;
        if (Math.abs(obs.x) < rHalfW + oHalfW && rBot < oTop && rTop > oBot) {
          this.triggerGameOver();
          return;
        }
      }

      // Update & collect Insight orbs
      const roverCenterY = (rBot + rTop) * 0.5;
      for (let i = this.orbs.length - 1; i >= 0; i--) {
        const orb = this.orbs[i];
        orb.x -= this.speed * dt;
        orb.y = orb.baseY + Math.sin(this.worldTime * 4.2 + orb.phase) * 0.16;
        orb.group.position.set(orb.x, orb.y, 0);
        orb.core.rotation.y += dt * 2.4;
        orb.ringA.rotation.z += dt * 2.0;
        orb.ringB.rotation.x -= dt * 2.4;

        if (orb.x < -18) {
          this.scene.remove(orb.group);
          this.orbs.splice(i, 1);
          continue;
        }

        const dx = orb.x;
        const dy = orb.y - roverCenterY;
        if (dx * dx + dy * dy < 1.85 * 1.85) {
          this.orbsCollected += 1;
          this.bonusScore += this.orbBonus;
          this.orbStreak += 1;
          this.orbStreakTimer = 1.6;
          this.sound.playOrb(this.orbStreak - 1);
          this.emitShockRing(orb.x, orb.y, '#ecc77d', 2.0);
          for (let k = 0; k < (this.reducedMotion ? 4 : 8); k++) {
            const a = (Math.PI * 2 * k) / 8;
            this.emitParticle(
              orb.x,
              orb.y,
              0,
              Math.cos(a) * 4.5,
              Math.sin(a) * 4.5,
              (Math.random() - 0.5) * 3.0,
              0.38,
              0.08,
              0.45,
              4,
              true,
            );
          }
          this.scene.remove(orb.group);
          this.orbs.splice(i, 1);
        }
      }

      this.emitHud(false);
    } else if (this.mode === 'START') {
      // Gentle living suspension breathing on the Start screen
      this.roverY = 0;
      this.roverPitch = Math.sin(this.worldTime * 2.1) * 0.018;
      this.roverDuckBlend = 0;
    }

    // Apply rover transform & contact shadow
    this.rover.root.position.set(0, this.roverY, 0);
    this.rover.bodyGroup.position.y = -this.roverDuckBlend * 0.34;
    this.rover.bodyGroup.scale.set(
      this.roverSquashX * (1 + this.roverDuckBlend * 0.08),
      this.roverSquashY * (1 - this.roverDuckBlend * 0.28),
      1,
    );
    this.rover.bodyGroup.rotation.z = this.roverPitch;
    this.rover.shadowDisc.scale.setScalar(THREE.MathUtils.lerp(1, 0.42, THREE.MathUtils.clamp(this.roverY / 5, 0, 1)));

    // Update trailing telemetry ribbon in world space
    if (this.mode !== 'PAUSED') {
      const anchorY = this.roverY + THREE.MathUtils.lerp(1.06, 0.68, this.roverDuckBlend);
      this.ribbonTrail[0].x = -1.06;
      this.ribbonTrail[0].y = anchorY;
      this.ribbonTrail[0].z = 0;
      for (let i = 1; i < this.ribbonTrail.length; i++) {
        const prev = this.ribbonTrail[i - 1];
        const curr = this.ribbonTrail[i];
        const wave = this.reducedMotion ? 0 : Math.sin(this.worldTime * 15 - i * 0.72) * (0.04 + i * 0.014);
        curr.x = THREE.MathUtils.damp(curr.x, prev.x - 0.24 - moveSpeed * 0.008, 28, dt);
        curr.y = THREE.MathUtils.damp(curr.y, prev.y + wave * 0.55, 22, dt);
        curr.z = THREE.MathUtils.damp(curr.z, Math.cos(this.worldTime * 9 - i * 0.55) * 0.06, 18, dt);
      }
      this.syncRibbonGeometry();
    }

    // Update camera smoothly based on active preset + dynamic FOV surge with speed
    this.updateCamera(dt);
  }

  private updateCamera(dt: number): void {
    const speedRatio = THREE.MathUtils.clamp((this.speed - this.baseSpeed) / (this.maxSpeed - this.baseSpeed), 0, 1);

    if (this.cameraPreset === 'cinematic') {
      _tmpCamPos.set(-8.6, 4.1 + this.roverY * 0.25, 13.6);
      _tmpCamLook.set(6.8, 1.45 + this.roverY * 0.22, -1.6);
    } else if (this.cameraPreset === 'side') {
      _tmpCamPos.set(4.5, 3.25 + this.roverY * 0.2, 16.5);
      _tmpCamLook.set(6.8, 1.5 + this.roverY * 0.16, -0.5);
    } else {
      _tmpCamPos.set(-9.2, 2.85 + this.roverY * 0.3, 8.8);
      _tmpCamLook.set(9.5, 1.35 + this.roverY * 0.25, -0.6);
    }

    // Subtle start-screen scenic drift
    if (this.mode === 'START' && !this.reducedMotion) {
      _tmpCamPos.x += Math.sin(this.worldTime * 0.28) * 1.1;
      _tmpCamPos.y += Math.cos(this.worldTime * 0.22) * 0.35;
    }

    this.camPosCurrent.lerp(_tmpCamPos, 1 - Math.exp(-4.5 * dt));
    this.camLookCurrent.lerp(_tmpCamLook, 1 - Math.exp(-5.5 * dt));

    this.camera.position.copy(this.camPosCurrent);
    if (this.shakeTime > 0 && !this.reducedMotion) {
      const m = 0.42 * (this.shakeTime / 0.38);
      this.camera.position.x += (Math.random() - 0.5) * m * 2;
      this.camera.position.y += (Math.random() - 0.5) * m * 2;
    }
    this.camera.lookAt(this.camLookCurrent);

    const targetFov = this.mode === 'PLAYING' ? 46 + speedRatio * 7.5 : 46;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 3.5, dt);
      this.camera.updateProjectionMatrix();
    }
  }

  private emitHud(force: boolean): void {
    const now = performance.now();
    if (!force && now - this.lastHudEmit < 65) return;
    this.lastHudEmit = now;

    const score = Math.floor(this.rawScore + this.bonusScore);
    this.onHudUpdate({
      mode: this.mode,
      score,
      highScore: Math.max(this.highScore, score),
      orbs: this.orbsCollected,
      epoch: this.epoch,
      speedKmh: Math.round(this.speed * 4.2),
      isNewBest: this.isNewBest,
      muted: this.sound.muted,
      cameraPreset: this.cameraPreset,
      lightingPreset: this.lightingPreset,
      epochBanner: this.epochBanner,
    });
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (st === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTickTime) / 1000;
    this.lastTickTime = now;
    const dt = Math.min(Math.max(rawDt, 0), 0.05);

    if (!this.contextLost) {
      this.update(dt);
      this.renderer.render(this.scene, this.camera);
    }
    this.scheduleNextFrame();
  };

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = window.requestAnimationFrame(this.tick);
    }
  }

  private resize(): void {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  public dispose(): void {
    this.disposed = true;
    window.cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.boundResize);
    document.removeEventListener('visibilitychange', this.boundVisibility);

    this.renderer.domElement.removeEventListener('webglcontextlost', this.boundContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.boundContextRestored);

    this.clearDynamicEntities();
    this.rover.dispose();
    this.sharedGeos.dispose();
    this.mats.dispose();
    this.sound.dispose();

    this.sandMaps.map.dispose();
    this.sandMaps.normalMap.dispose();
    this.sandMaps.roughnessMap.dispose();
    this.duneMaps.map.dispose();
    this.duneMaps.normalMap.dispose();
    this.duneMaps.roughnessMap.dispose();
    this.metalMaps.roughnessMap.dispose();
    this.metalMaps.bumpMap.dispose();
    this.sandstoneMaps.map.dispose();
    this.sandstoneMaps.bumpMap.dispose();
    this.sandstoneMaps.roughnessMap.dispose();
    this.shadowTex.dispose();
    this.glowTex.dispose();
    this.orbGlowSpriteMat.dispose();
    this.dustSpriteMat.dispose();
    this.sparkSpriteMat.dispose();
    this.shockRingGeo.dispose();
    this.sky.mesh.geometry.dispose();
    this.sky.material.dispose();

    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh || obj instanceof THREE.Points) {
        obj.geometry?.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material?.dispose();
      }
    });

    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
