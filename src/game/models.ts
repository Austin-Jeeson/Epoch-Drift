import * as THREE from 'three';
import type {MetalPbrMaps, SandstonePbrMaps} from './textures';

export interface GameMaterials {
  espressoArmor: THREE.MeshPhysicalMaterial;
  terracottaArmor: THREE.MeshPhysicalMaterial;
  brushedGold: THREE.MeshPhysicalMaterial;
  brushedBronze: THREE.MeshStandardMaterial;
  matteRubber: THREE.MeshStandardMaterial;
  visorGlass: THREE.MeshPhysicalMaterial;
  visorCore: THREE.MeshStandardMaterial;
  terracottaEmissive: THREE.MeshStandardMaterial;
  goldEmissive: THREE.MeshStandardMaterial;
  creamEmissive: THREE.MeshStandardMaterial;
  sandstone: THREE.MeshStandardMaterial;
  ribbonMat: THREE.MeshStandardMaterial;
  scanConeMat: THREE.MeshBasicMaterial;
  scanRingMat: THREE.MeshBasicMaterial;
  shadowMat: THREE.MeshBasicMaterial;
  dispose: () => void;
}

export function createMaterialLibrary(
  metalMaps: MetalPbrMaps,
  sandstoneMaps: SandstonePbrMaps,
  shadowTex: THREE.CanvasTexture,
  isSoftwareGl: boolean,
): GameMaterials {
  const espressoArmor = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#251711'),
    metalness: 0.72,
    roughness: 0.36,
    roughnessMap: metalMaps.roughnessMap,
    bumpMap: metalMaps.bumpMap,
    bumpScale: 0.015,
    clearcoat: 0.55,
    clearcoatRoughness: 0.28,
  });

  const terracottaArmor = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#c25634'),
    metalness: 0.24,
    roughness: 0.32,
    bumpMap: metalMaps.bumpMap,
    bumpScale: 0.01,
    clearcoat: 0.75,
    clearcoatRoughness: 0.18,
  });

  const brushedGold = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#d8ad5d'),
    metalness: 0.94,
    roughness: 0.22,
    roughnessMap: metalMaps.roughnessMap,
    bumpMap: metalMaps.bumpMap,
    bumpScale: 0.012,
    clearcoat: 0.2,
  });

  const brushedBronze = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#6b4730'),
    metalness: 0.78,
    roughness: 0.42,
    roughnessMap: metalMaps.roughnessMap,
  });

  const matteRubber = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#1a1412'),
    metalness: 0.05,
    roughness: 0.92,
  });

  const visorGlass = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#1a100c'),
    metalness: 0.1,
    roughness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    transparent: true,
    opacity: isSoftwareGl ? 0.55 : 0.72,
    ior: 1.55,
  });

  const visorCore = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#fff4dc'),
    emissive: new THREE.Color('#f0c26b'),
    emissiveIntensity: 2.2,
    roughness: 0.2,
    metalness: 0.0,
  });

  const terracottaEmissive = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ffac82'),
    emissive: new THREE.Color('#e26238'),
    emissiveIntensity: 2.4,
    roughness: 0.22,
    metalness: 0.1,
  });

  const goldEmissive = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#fff0c8'),
    emissive: new THREE.Color('#e6b24d'),
    emissiveIntensity: 2.1,
    roughness: 0.18,
    metalness: 0.3,
  });

  const creamEmissive = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#fff8ec'),
    emissive: new THREE.Color('#f4d69c'),
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });

  const sandstone = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#b47d56'),
    map: sandstoneMaps.map,
    bumpMap: sandstoneMaps.bumpMap,
    bumpScale: 0.05,
    roughnessMap: sandstoneMaps.roughnessMap,
    roughness: 0.94,
    metalness: 0.02,
  });

  const ribbonMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#dc6942'),
    emissive: new THREE.Color('#a64522'),
    emissiveIntensity: 0.65,
    roughness: 0.52,
    metalness: 0.1,
    side: THREE.DoubleSide,
  });

  const scanConeMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#e6764c'),
    transparent: true,
    opacity: 0.13,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const scanRingMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#f28b5e'),
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const all: THREE.Material[] = [
    espressoArmor,
    terracottaArmor,
    brushedGold,
    brushedBronze,
    matteRubber,
    visorGlass,
    visorCore,
    terracottaEmissive,
    goldEmissive,
    creamEmissive,
    sandstone,
    ribbonMat,
    scanConeMat,
    scanRingMat,
    shadowMat,
  ];

  return {
    espressoArmor,
    terracottaArmor,
    brushedGold,
    brushedBronze,
    matteRubber,
    visorGlass,
    visorCore,
    terracottaEmissive,
    goldEmissive,
    creamEmissive,
    sandstone,
    ribbonMat,
    scanConeMat,
    scanRingMat,
    shadowMat,
    dispose: () => {
      all.forEach((m) => m.dispose());
    },
  };
}

export interface RoverRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  wheels: THREE.Group[];
  lidarHead: THREE.Group;
  thrusterGlows: THREE.Sprite[];
  underLight: THREE.PointLight;
  ribbonMesh: THREE.Mesh;
  ribbonPositions: Float32Array;
  ribbonSegments: number;
  shadowDisc: THREE.Mesh;
  dispose: () => void;
}

/**
 * Builds the hero Autonomous Desert Research Rover — 12+ beveled composite parts.
 * Bottom-center pivoted at (0, 0, 0) so wheels rest flush on groundY = 0.
 * Faces +X downrange.
 */
export function createRover(mats: GameMaterials, glowTex: THREE.CanvasTexture): RoverRig {
  const disposables: THREE.BufferGeometry[] = [];
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };

  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Soft contact shadow disc resting flush just above ground (updated separately to stay on sand)
  const shadowGeo = track(new THREE.PlaneGeometry(3.4, 2.1));
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowDisc = new THREE.Mesh(shadowGeo, mats.shadowMat);
  shadowDisc.position.set(0, 0.025, 0);

  // 1. Primary aerodynamic fuselage hull (beveled ExtrudeGeometry profile facing +X)
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-1.05, 0.36);
  hullShape.lineTo(0.75, 0.34);
  hullShape.lineTo(1.22, 0.56);
  hullShape.lineTo(1.1, 0.86);
  hullShape.lineTo(0.32, 1.12);
  hullShape.lineTo(-0.55, 1.14);
  hullShape.lineTo(-1.12, 0.86);
  hullShape.lineTo(-1.18, 0.52);
  hullShape.closePath();

  const hullGeo = track(
    new THREE.ExtrudeGeometry(hullShape, {
      depth: 0.92,
      bevelEnabled: true,
      bevelThickness: 0.09,
      bevelSize: 0.07,
      bevelSegments: 3,
    }),
  );
  hullGeo.translate(0, 0, -0.46);
  const hull = new THREE.Mesh(hullGeo, mats.espressoArmor);
  hull.castShadow = true;
  hull.receiveShadow = true;
  bodyGroup.add(hull);

  // 2. Terracotta upper fairing shell
  const cowlShape = new THREE.Shape();
  cowlShape.moveTo(-0.68, 0.96);
  cowlShape.lineTo(0.18, 1.16);
  cowlShape.lineTo(0.84, 0.98);
  cowlShape.lineTo(0.95, 0.84);
  cowlShape.lineTo(-0.78, 0.84);
  cowlShape.closePath();
  const cowlGeo = track(
    new THREE.ExtrudeGeometry(cowlShape, {
      depth: 0.72,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.04,
      bevelSegments: 2,
    }),
  );
  cowlGeo.translate(0, 0, -0.36);
  const cowl = new THREE.Mesh(cowlGeo, mats.terracottaArmor);
  cowl.castShadow = true;
  cowl.receiveShadow = true;
  bodyGroup.add(cowl);

  // 3. Side brushed-gold intake rails & chassis trim
  const railGeo = track(new THREE.BoxGeometry(1.72, 0.09, 0.1));
  [-0.56, 0.56].forEach((z) => {
    const rail = new THREE.Mesh(railGeo, mats.brushedGold);
    rail.position.set(-0.08, 0.62, z);
    rail.castShadow = true;
    bodyGroup.add(rail);
  });

  // 4. Lower bronze skid plate / underbody protection
  const skidGeo = track(new THREE.BoxGeometry(1.9, 0.14, 0.78));
  const skid = new THREE.Mesh(skidGeo, mats.brushedBronze);
  skid.position.set(0.02, 0.34, 0);
  skid.castShadow = true;
  bodyGroup.add(skid);

  // 5. Front optical glass canopy + luminous AI visor sensor bar
  const visorGeo = track(new THREE.BoxGeometry(0.46, 0.24, 0.74));
  const visor = new THREE.Mesh(visorGeo, mats.visorGlass);
  visor.position.set(0.84, 0.86, 0);
  visor.rotation.z = -0.34;
  bodyGroup.add(visor);

  const eyeBarGeo = track(new THREE.BoxGeometry(0.12, 0.09, 0.6));
  const eyeBar = new THREE.Mesh(eyeBarGeo, mats.visorCore);
  eyeBar.position.set(1.01, 0.84, 0);
  eyeBar.rotation.z = -0.2;
  bodyGroup.add(eyeBar);

  // 6. Dual front warm headlight pods
  const lampGeo = track(new THREE.CylinderGeometry(0.075, 0.09, 0.12, 12));
  lampGeo.rotateZ(Math.PI / 2);
  [-0.36, 0.36].forEach((z) => {
    const lamp = new THREE.Mesh(lampGeo, mats.creamEmissive);
    lamp.position.set(1.22, 0.58, z);
    bodyGroup.add(lamp);
  });

  // 7. Dorsal LiDAR autonomous sensor turret (rotates continuously)
  const mastGeo = track(new THREE.CylinderGeometry(0.07, 0.12, 0.26, 12));
  const mast = new THREE.Mesh(mastGeo, mats.brushedBronze);
  mast.position.set(-0.22, 1.32, 0);
  mast.castShadow = true;
  bodyGroup.add(mast);

  const lidarHead = new THREE.Group();
  lidarHead.position.set(-0.22, 1.5, 0);
  const puckGeo = track(new THREE.CylinderGeometry(0.17, 0.17, 0.14, 16));
  const puck = new THREE.Mesh(puckGeo, mats.espressoArmor);
  puck.castShadow = true;
  lidarHead.add(puck);

  const bandGeo = track(new THREE.CylinderGeometry(0.178, 0.178, 0.045, 16));
  const band = new THREE.Mesh(bandGeo, mats.goldEmissive);
  lidarHead.add(band);

  const lensGeo = track(new THREE.SphereGeometry(0.055, 12, 10));
  const lens = new THREE.Mesh(lensGeo, mats.terracottaEmissive);
  lens.position.set(0.15, 0, 0);
  lidarHead.add(lens);
  bodyGroup.add(lidarHead);

  // 8. Twin rear thruster nozzles with warm amber exhaust sprites
  const nozzleGeo = track(new THREE.CylinderGeometry(0.11, 0.16, 0.24, 12));
  nozzleGeo.rotateZ(Math.PI / 2);
  const thrusterGlows: THREE.Sprite[] = [];
  const spriteMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: new THREE.Color('#ffaa60'),
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  [-0.28, 0.28].forEach((z) => {
    const nozzle = new THREE.Mesh(nozzleGeo, mats.brushedBronze);
    nozzle.position.set(-1.24, 0.64, z);
    nozzle.castShadow = true;
    bodyGroup.add(nozzle);

    const coreGeo = track(new THREE.CircleGeometry(0.1, 12));
    coreGeo.rotateY(-Math.PI / 2);
    const core = new THREE.Mesh(coreGeo, mats.terracottaEmissive);
    core.position.set(-1.37, 0.64, z);
    bodyGroup.add(core);

    const glow = new THREE.Sprite(spriteMat);
    glow.position.set(-1.46, 0.64, z);
    glow.scale.set(0.55, 0.55, 1);
    bodyGroup.add(glow);
    thrusterGlows.push(glow);
  });

  // 9. Four articulated desert wheels with treads, gold rims & suspension struts
  const tireGeo = track(new THREE.CylinderGeometry(0.36, 0.36, 0.26, 20));
  tireGeo.rotateX(Math.PI / 2);
  const rimGeo = track(new THREE.CylinderGeometry(0.21, 0.21, 0.28, 12));
  rimGeo.rotateX(Math.PI / 2);
  const hubGeo = track(new THREE.CylinderGeometry(0.08, 0.08, 0.31, 8));
  hubGeo.rotateX(Math.PI / 2);
  const spokeGeo = track(new THREE.BoxGeometry(0.38, 0.055, 0.29));
  const treadGeo = track(new THREE.BoxGeometry(0.09, 0.06, 0.27));
  const strutGeo = track(new THREE.BoxGeometry(0.14, 0.34, 0.14));

  const wheelCoords: Array<[number, number]> = [
    [0.72, 0.68],
    [0.72, -0.68],
    [-0.72, 0.68],
    [-0.72, -0.68],
  ];

  const wheels: THREE.Group[] = [];
  wheelCoords.forEach(([wx, wz]) => {
    const strut = new THREE.Mesh(strutGeo, mats.brushedBronze);
    strut.position.set(wx, 0.5, wz * 0.82);
    strut.rotation.x = wz > 0 ? 0.32 : -0.32;
    bodyGroup.add(strut);

    const wGroup = new THREE.Group();
    wGroup.position.set(wx, 0.36, wz);
    const tire = new THREE.Mesh(tireGeo, mats.matteRubber);
    tire.castShadow = true;
    tire.receiveShadow = true;
    wGroup.add(tire);

    const rim = new THREE.Mesh(rimGeo, mats.brushedGold);
    wGroup.add(rim);

    const hub = new THREE.Mesh(hubGeo, mats.espressoArmor);
    wGroup.add(hub);

    const spokeA = new THREE.Mesh(spokeGeo, mats.espressoArmor);
    const spokeB = new THREE.Mesh(spokeGeo, mats.espressoArmor);
    spokeB.rotation.z = Math.PI / 2;
    wGroup.add(spokeA, spokeB);

    // Grooved sand paddles around tire circumference so wheel spin reads unmistakably
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI * 2 * i) / 8;
      const tread = new THREE.Mesh(treadGeo, mats.matteRubber);
      tread.position.set(Math.cos(a) * 0.35, Math.sin(a) * 0.35, 0);
      tread.rotation.z = a + Math.PI / 2;
      wGroup.add(tread);
    }

    root.add(wGroup);
    wheels.push(wGroup);
  });

  // 10. Local warm under-chassis bounce light for rich metallic ground reflection
  const underLight = new THREE.PointLight('#f29e52', 1.4, 7.5, 2);
  underLight.position.set(-0.2, 0.5, 0.6);
  root.add(underLight);

  // 11. Flowing terracotta-gold telemetry ribbon trailing behind in slipstream
  const ribbonSegments = 12;
  const ribbonGeo = track(new THREE.BufferGeometry());
  const ribbonPositions = new Float32Array((ribbonSegments + 1) * 2 * 3);
  const indices: number[] = [];
  for (let i = 0; i < ribbonSegments; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, b, c, b, d, c);
  }
  ribbonGeo.setAttribute('position', new THREE.BufferAttribute(ribbonPositions, 3));
  ribbonGeo.setIndex(indices);
  const ribbonMesh = new THREE.Mesh(ribbonGeo, mats.ribbonMat);
  ribbonMesh.frustumCulled = false;

  return {
    root,
    bodyGroup,
    wheels,
    lidarHead,
    thrusterGlows,
    underLight,
    ribbonMesh,
    ribbonPositions,
    ribbonSegments,
    shadowDisc,
    dispose: () => {
      disposables.forEach((g) => g.dispose());
      spriteMat.dispose();
    },
  };
}

/**
 * Builds a ground Data-Node Pylon obstacle (plinth, tapered spire, conduits, rotating crystal + gold gimbal).
 */
export function createPylonGroup(
  mats: GameMaterials,
  height: number,
  sharedGeos: SharedObstacleGeos,
): {group: THREE.Group; crystal: THREE.Mesh; gimbal: THREE.Mesh} {
  const group = new THREE.Group();

  // Soft contact shadow decal
  const shadow = new THREE.Mesh(sharedGeos.pylonShadow, mats.shadowMat);
  shadow.position.y = 0.02;
  group.add(shadow);

  // Stratified sandstone foundation plinth
  const plinth = new THREE.Mesh(sharedGeos.pylonPlinth, mats.sandstone);
  plinth.position.y = 0.16;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  // Tapered beveled monolith spire scaled cleanly to requested height
  const bodyH = height - 0.92;
  const spire = new THREE.Mesh(sharedGeos.pylonSpire, mats.espressoArmor);
  spire.scale.set(1, Math.max(0.55, bodyH / 1.4), 1);
  spire.position.y = 0.28 + (bodyH / 2);
  spire.castShadow = true;
  spire.receiveShadow = true;
  group.add(spire);

  // Brushed gold collar band
  const collar = new THREE.Mesh(sharedGeos.pylonCollar, mats.brushedGold);
  collar.position.y = 0.34 + bodyH * 0.78;
  collar.castShadow = true;
  group.add(collar);

  // Glowing vertical terracotta data conduit strip on both visible flanks
  const strip = new THREE.Mesh(sharedGeos.pylonStrip, mats.terracottaEmissive);
  strip.scale.set(1, Math.max(0.5, bodyH / 1.4), 1);
  strip.position.set(0, 0.3 + bodyH * 0.45, 0.38);
  group.add(strip);

  const stripBack = strip.clone();
  stripBack.position.z = -0.38;
  group.add(stripBack);

  // Suspended floating crystal data-node & gold orbital gimbal
  const nodeY = height - 0.28;
  const crystal = new THREE.Mesh(sharedGeos.crystalOcta, mats.terracottaEmissive);
  crystal.position.y = nodeY;
  group.add(crystal);

  const gimbal = new THREE.Mesh(sharedGeos.gimbalRing, mats.brushedGold);
  gimbal.position.y = nodeY;
  gimbal.rotation.x = Math.PI * 0.35;
  group.add(gimbal);

  return {group, crystal, gimbal};
}

/**
 * Builds a stepped chamfered Tensor Matrix barrier obstacle.
 */
export function createTensorGroup(
  mats: GameMaterials,
  width: number,
  height: number,
  tiers: number,
  sharedGeos: SharedObstacleGeos,
): THREE.Group {
  const group = new THREE.Group();

  const shadow = new THREE.Mesh(sharedGeos.tensorShadow, mats.shadowMat);
  shadow.scale.set(width / 1.8, 1, 1);
  shadow.position.y = 0.02;
  group.add(shadow);

  const tierH = height / tiers;
  for (let t = 0; t < tiers; t++) {
    const shrink = 1 - t * 0.16;
    const block = new THREE.Mesh(sharedGeos.unitBox, t === tiers - 1 ? mats.espressoArmor : mats.brushedBronze);
    block.scale.set(width * shrink, tierH * 0.9, 1.55 * shrink);
    block.position.y = tierH * (t + 0.5);
    block.castShadow = true;
    block.receiveShadow = true;
    group.add(block);

    // Accent brushed-gold edge lip
    const trim = new THREE.Mesh(sharedGeos.unitBox, t === tiers - 1 ? mats.terracottaArmor : mats.brushedGold);
    trim.scale.set(width * shrink + 0.06, 0.065, 1.6 * shrink);
    trim.position.y = tierH * (t + 0.92);
    group.add(trim);

    // Glowing matrix element nodes facing the camera (+Z)
    for (let d = -1; d <= 1; d++) {
      const dot = new THREE.Mesh(
        sharedGeos.nodeSphere,
        (t + d) % 2 === 0 ? mats.terracottaEmissive : mats.goldEmissive,
      );
      dot.position.set(d * width * shrink * 0.28, tierH * (t + 0.48), 1.55 * shrink * 0.5 + 0.02);
      group.add(dot);
    }
  }

  return group;
}

/**
 * Builds an airborne Survey Drone with spinning tilt-rotors, optic lens, and volumetric scan cone.
 */
export function createDroneGroup(
  mats: GameMaterials,
  sharedGeos: SharedObstacleGeos,
  glowTex: THREE.CanvasTexture,
  hoverHeight: number,
): {group: THREE.Group; rotors: THREE.Mesh[]; scanCone: THREE.Mesh; scanRing: THREE.Mesh; shadow: THREE.Mesh} {
  const group = new THREE.Group();

  // Central sculpted chassis
  const body = new THREE.Mesh(sharedGeos.droneHull, mats.espressoArmor);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Terracotta dorsal cowling plate
  const cap = new THREE.Mesh(sharedGeos.droneCap, mats.terracottaArmor);
  cap.position.set(0.05, 0.22, 0);
  cap.castShadow = true;
  group.add(cap);

  // Forward glowing sensor optic eye pointing toward rover (-X)
  const eye = new THREE.Mesh(sharedGeos.droneEye, mats.terracottaEmissive);
  eye.position.set(-0.76, -0.02, 0);
  group.add(eye);

  const eyeHaloMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: new THREE.Color('#ff8855'),
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const eyeHalo = new THREE.Sprite(eyeHaloMat);
  eyeHalo.position.set(-0.9, -0.02, 0);
  eyeHalo.scale.set(0.85, 0.85, 1);
  group.add(eyeHalo);

  // Side wing nacelles + spinning rotor blades
  const rotors: THREE.Mesh[] = [];
  [-0.96, 0.96].forEach((z) => {
    const boom = new THREE.Mesh(sharedGeos.droneBoom, mats.brushedBronze);
    boom.position.set(0.12, 0.04, z * 0.55);
    boom.castShadow = true;
    group.add(boom);

    const duct = new THREE.Mesh(sharedGeos.droneDuct, mats.brushedGold);
    duct.position.set(0.12, 0.08, z);
    duct.castShadow = true;
    group.add(duct);

    const blade = new THREE.Mesh(sharedGeos.droneBlade, mats.creamEmissive);
    blade.position.set(0.12, 0.1, z);
    group.add(blade);
    rotors.push(blade);
  });

  // Volumetric downward scan cone projecting toward ground (strong visual cue to duck!)
  const coneHeight = Math.max(1.2, hoverHeight - 0.1);
  const scanCone = new THREE.Mesh(sharedGeos.scanConeGeo, mats.scanConeMat);
  scanCone.scale.set(1, coneHeight, 1);
  scanCone.position.set(0, -coneHeight * 0.5 - 0.14, 0);
  group.add(scanCone);

  const scanRing = new THREE.Mesh(sharedGeos.scanRingGeo, mats.scanRingMat);
  scanRing.rotation.x = -Math.PI / 2;
  scanRing.position.y = -hoverHeight + 0.05;
  group.add(scanRing);

  const shadow = new THREE.Mesh(sharedGeos.droneShadow, mats.shadowMat);
  shadow.position.y = -hoverHeight + 0.025;
  group.add(shadow);

  return {group, rotors, scanCone, scanRing, shadow};
}

/**
 * Builds a floating golden Insight Orb collectible with dual brushed-gold orbital rings.
 */
export function createInsightOrbGroup(
  mats: GameMaterials,
  sharedGeos: SharedObstacleGeos,
  glowSpriteMat: THREE.SpriteMaterial,
): {group: THREE.Group; core: THREE.Mesh; ringA: THREE.Mesh; ringB: THREE.Mesh} {
  const group = new THREE.Group();

  const core = new THREE.Mesh(sharedGeos.orbCore, mats.goldEmissive);
  group.add(core);

  const ringA = new THREE.Mesh(sharedGeos.orbRing, mats.brushedGold);
  ringA.rotation.x = Math.PI * 0.36;
  group.add(ringA);

  const ringB = new THREE.Mesh(sharedGeos.orbRing, mats.creamEmissive);
  ringB.scale.setScalar(0.78);
  ringB.rotation.y = Math.PI * 0.3;
  ringB.rotation.x = -Math.PI * 0.25;
  group.add(ringB);

  const halo = new THREE.Sprite(glowSpriteMat);
  halo.scale.set(1.55, 1.55, 1);
  group.add(halo);

  return {group, core, ringA, ringB};
}

/**
 * Builds distant monumental futuristic solar-relay obelisks/arches flanking the desert corridor.
 */
export function createRelayMonument(mats: GameMaterials, kind: number): THREE.Group {
  const g = new THREE.Group();
  if (kind === 0) {
    // Tall split solar obelisk
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.6, 2.2), mats.sandstone);
    base.position.y = 0.8;
    g.add(base);

    const colL = new THREE.Mesh(new THREE.BoxGeometry(0.68, 12.5, 1.2), mats.espressoArmor);
    colL.position.set(-0.62, 7.0, 0);
    g.add(colL);

    const colR = new THREE.Mesh(new THREE.BoxGeometry(0.68, 10.2, 1.2), mats.espressoArmor);
    colR.position.set(0.62, 5.9, 0);
    g.add(colR);

    const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), mats.goldEmissive);
    beacon.position.set(0, 12.6, 0);
    g.add(beacon);
  } else if (kind === 1) {
    // Desert monolith arch framing the horizon
    const legGeo = new THREE.BoxGeometry(1.1, 10.5, 1.6);
    const l = new THREE.Mesh(legGeo, mats.sandstone);
    l.position.set(-3.4, 5.2, 0);
    l.rotation.z = -0.14;
    const r = new THREE.Mesh(legGeo, mats.sandstone);
    r.position.set(3.4, 5.2, 0);
    r.rotation.z = 0.14;
    const span = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.25, 1.85), mats.espressoArmor);
    span.position.set(0, 10.2, 0);
    const crest = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.25, 2.0), mats.terracottaEmissive);
    crest.position.set(0, 10.85, 0);
    g.add(l, r, span, crest);
  } else {
    // Angled solar dish relay tower
    const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.95, 9.5, 6), mats.brushedBronze);
    pylon.position.y = 4.75;
    g.add(pylon);
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 0.4, 0.55, 12), mats.espressoArmor);
    dish.position.set(0, 9.8, 0);
    dish.rotation.x = 0.65;
    dish.rotation.z = -0.35;
    g.add(dish);
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 8), mats.terracottaEmissive);
    core.position.set(0.3, 10.3, 0.4);
    g.add(core);
  }
  return g;
}

export interface SharedObstacleGeos {
  pylonShadow: THREE.BufferGeometry;
  pylonPlinth: THREE.BufferGeometry;
  pylonSpire: THREE.BufferGeometry;
  pylonCollar: THREE.BufferGeometry;
  pylonStrip: THREE.BufferGeometry;
  crystalOcta: THREE.BufferGeometry;
  gimbalRing: THREE.BufferGeometry;
  tensorShadow: THREE.BufferGeometry;
  unitBox: THREE.BufferGeometry;
  nodeSphere: THREE.BufferGeometry;
  droneHull: THREE.BufferGeometry;
  droneCap: THREE.BufferGeometry;
  droneEye: THREE.BufferGeometry;
  droneBoom: THREE.BufferGeometry;
  droneDuct: THREE.BufferGeometry;
  droneBlade: THREE.BufferGeometry;
  droneShadow: THREE.BufferGeometry;
  scanConeGeo: THREE.BufferGeometry;
  scanRingGeo: THREE.BufferGeometry;
  orbCore: THREE.BufferGeometry;
  orbRing: THREE.BufferGeometry;
  dispose: () => void;
}

export function createSharedObstacleGeos(): SharedObstacleGeos {
  const pylonShadow = new THREE.PlaneGeometry(2.4, 2.2);
  pylonShadow.rotateX(-Math.PI / 2);
  const pylonPlinth = new THREE.CylinderGeometry(0.66, 0.92, 0.36, 6);
  const pylonSpire = new THREE.CylinderGeometry(0.28, 0.54, 1.4, 6);
  const pylonCollar = new THREE.CylinderGeometry(0.42, 0.44, 0.14, 6);
  const pylonStrip = new THREE.BoxGeometry(0.11, 1.15, 0.08);
  const crystalOcta = new THREE.OctahedronGeometry(0.3, 0);
  const gimbalRing = new THREE.TorusGeometry(0.44, 0.032, 8, 24);

  const tensorShadow = new THREE.PlaneGeometry(2.6, 2.5);
  tensorShadow.rotateX(-Math.PI / 2);
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const nodeSphere = new THREE.SphereGeometry(0.085, 10, 8);

  const droneShape = new THREE.Shape();
  droneShape.moveTo(-0.78, 0);
  droneShape.lineTo(-0.25, 0.24);
  droneShape.lineTo(0.68, 0.14);
  droneShape.lineTo(0.84, 0);
  droneShape.lineTo(0.62, -0.18);
  droneShape.lineTo(-0.28, -0.2);
  droneShape.closePath();
  const droneHull = new THREE.ExtrudeGeometry(droneShape, {
    depth: 0.72,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  droneHull.translate(0, 0, -0.36);

  const droneCap = new THREE.BoxGeometry(0.75, 0.14, 0.54);
  const droneEye = new THREE.SphereGeometry(0.14, 12, 10);
  const droneBoom = new THREE.BoxGeometry(0.24, 0.1, 0.92);
  const droneDuct = new THREE.TorusGeometry(0.34, 0.055, 8, 20);
  droneDuct.rotateX(Math.PI / 2);
  const droneBlade = new THREE.BoxGeometry(0.58, 0.025, 0.09);

  const droneShadow = new THREE.PlaneGeometry(2.6, 2.4);
  droneShadow.rotateX(-Math.PI / 2);
  const scanConeGeo = new THREE.CylinderGeometry(0.18, 1.15, 1.0, 20, 1, true);
  const scanRingGeo = new THREE.RingGeometry(0.98, 1.18, 28);

  const orbCore = new THREE.IcosahedronGeometry(0.32, 0);
  const orbRing = new THREE.TorusGeometry(0.48, 0.028, 8, 26);

  const all: THREE.BufferGeometry[] = [
    pylonShadow,
    pylonPlinth,
    pylonSpire,
    pylonCollar,
    pylonStrip,
    crystalOcta,
    gimbalRing,
    tensorShadow,
    unitBox,
    nodeSphere,
    droneHull,
    droneCap,
    droneEye,
    droneBoom,
    droneDuct,
    droneBlade,
    droneShadow,
    scanConeGeo,
    scanRingGeo,
    orbCore,
    orbRing,
  ];

  return {
    pylonShadow,
    pylonPlinth,
    pylonSpire,
    pylonCollar,
    pylonStrip,
    crystalOcta,
    gimbalRing,
    tensorShadow,
    unitBox,
    nodeSphere,
    droneHull,
    droneCap,
    droneEye,
    droneBoom,
    droneDuct,
    droneBlade,
    droneShadow,
    scanConeGeo,
    scanRingGeo,
    orbCore,
    orbRing,
    dispose: () => {
      all.forEach((g) => g.dispose());
    },
  };
}
