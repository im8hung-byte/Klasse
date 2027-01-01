import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { FACTORY_BAYS, FactoryBayId } from '../lib/factoryState';
import {
  createCedarFramePbr,
  createCedarPlywoodPbr,
  createCorrugatedZincPbr,
  createPolishedWorkshopFloorPbr,
} from '../lib/pbrTextures';

interface FactoryDigitalTwin3DProps {
  selectedBay: FactoryBayId | 'all';
  onSelectBay: (bay: FactoryBayId | 'all') => void;
  cncRunning: boolean;
}

const BAY_CAMERA_PRESETS: Record<
  FactoryBayId | 'all',
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  all: { pos: [14.5, 11.2, 17.5], target: [0, 1.4, 0] },
  'bay-01': { pos: [-9.2, 5.4, 8.8], target: [-8.2, 1.1, 0] },
  'bay-02': { pos: [-2.6, 5.2, 8.6], target: [-2.8, 1.1, 0] },
  'bay-03': { pos: [3.2, 5.2, 8.6], target: [2.8, 1.1, 0] },
  'bay-04': { pos: [9.8, 6.2, 9.5], target: [8.2, 1.8, 0] },
};

function detectSoftwareGl(renderer: THREE.WebGLRenderer): boolean {
  const gl = renderer.getContext();
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const label = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
  return /SwiftShader|Software|llvmpipe|Mesa/i.test(label);
}

export function FactoryDigitalTwin3D({
  selectedBay,
  onSelectBay,
  cncRunning,
}: FactoryDigitalTwin3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const cncRunningRef = useRef(cncRunning);
  cncRunningRef.current = cncRunning;
  const onSelectBayRef = useRef(onSelectBay);
  onSelectBayRef.current = onSelectBay;

  const refs = useRef<{
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    gantry: THREE.Group;
    spindleHead: THREE.Group;
    craneTrolley: THREE.Group;
    statusLampMat: THREE.MeshStandardMaterial;
    requestRender: () => void;
    bayHighlighters: Record<FactoryBayId, THREE.Mesh>;
    camGoalPos: THREE.Vector3 | null;
    camGoalTarget: THREE.Vector3 | null;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    const isSoftwareGl = detectSoftwareGl(renderer);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth || 760, container.clientHeight || 460);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.replaceChildren();
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xeeede8);
    scene.fog = new THREE.FogExp2(0xeeede8, 0.014);

    // Physical daylight architectural studio IBL reflections
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      40,
      (container.clientWidth || 760) / (container.clientHeight || 460),
      0.1,
      160,
    );
    camera.position.set(...BAY_CAMERA_PRESETS.all.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controls.minDistance = 4;
    controls.maxDistance = 36;
    controls.target.set(...BAY_CAMERA_PRESETS.all.target);
    controls.update();

    // Sunlit Clerestory Workshop Lighting
    const hemi = new THREE.HemisphereLight(0xf6faff, 0xbdb7aa, 1.15);
    scene.add(hemi);

    const sunDir = new THREE.DirectionalLight(0xfff4e0, 2.25);
    sunDir.position.set(14, 20, 12);
    if (!isSoftwareGl) {
      sunDir.castShadow = true;
      sunDir.shadow.mapSize.set(2048, 2048);
      sunDir.shadow.camera.left = -16;
      sunDir.shadow.camera.right = 16;
      sunDir.shadow.camera.top = 12;
      sunDir.shadow.camera.bottom = -12;
      sunDir.shadow.bias = -0.0004;
    }
    scene.add(sunDir);

    const fillDir = new THREE.DirectionalLight(0xd2e4f8, 0.65);
    fillDir.position.set(-14, 12, -10);
    scene.add(fillDir);

    // High-Res 512px Procedural Workshop PBR Materials
    const maxAniso = isSoftwareGl ? 1 : Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const floorPbr = createPolishedWorkshopFloorPbr(maxAniso);
    const cedarPlyPbr = createCedarPlywoodPbr(maxAniso);
    const cedarFramePbr = createCedarFramePbr(maxAniso);
    const zincPbr = createCorrugatedZincPbr(maxAniso);

    const cast = !isSoftwareGl;
    const recv = !isSoftwareGl;

    const floorMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: floorPbr.map,
      bumpMap: floorPbr.bumpMap,
      bumpScale: 0.015,
      roughnessMap: floorPbr.roughnessMap,
      roughness: 0.48,
      metalness: 0.06,
      envMapIntensity: 0.9,
    });
    const wallPlasterMat = new THREE.MeshStandardMaterial({
      color: 0xf4f2ec,
      roughness: 0.88,
      metalness: 0.0,
    });
    const wallTimberMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: cedarPlyPbr.map,
      bumpMap: cedarPlyPbr.bumpMap,
      bumpScale: 0.012,
      roughness: 0.64,
      metalness: 0.02,
    });
    const cedarFrameMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: cedarFramePbr.map,
      bumpMap: cedarFramePbr.bumpMap,
      bumpScale: 0.015,
      roughness: 0.66,
      metalness: 0.02,
    });
    const zincMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: zincPbr.map,
      bumpMap: zincPbr.bumpMap,
      bumpScale: 0.04,
      roughnessMap: zincPbr.roughnessMap,
      roughness: 0.34,
      metalness: 0.72,
      envMapIntensity: 1.3,
    });
    const steelDarkMat = new THREE.MeshStandardMaterial({
      color: 0x2c3239,
      roughness: 0.38,
      metalness: 0.76,
      envMapIntensity: 1.1,
    });
    const brushedAlumMat = new THREE.MeshStandardMaterial({
      color: 0xd0d6dc,
      roughness: 0.26,
      metalness: 0.86,
      envMapIntensity: 1.35,
    });
    const craneYellowMat = new THREE.MeshStandardMaterial({
      color: 0xd99b26,
      roughness: 0.34,
      metalness: 0.35,
      envMapIntensity: 0.95,
    });
    const carbonAccentMat = new THREE.MeshStandardMaterial({
      color: 0x282a2c,
      roughness: 0.4,
      metalness: 0.3,
    });
    const clerestoryGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0xe6f4ff,
      roughness: 0.08,
      metalness: 0.04,
      opacity: 0.55,
      transparent: true,
      clearcoat: 1.0,
      envMapIntensity: 1.4,
    });
    const statusLampMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x16a34a,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    });

    // ==================== 1. ARCHITECTURAL SUNLIT TIMBER MILL HALL ====================
    const floorMesh = new THREE.Mesh(new THREE.BoxGeometry(24, 0.24, 13.5), floorMat);
    floorMesh.position.set(0, -0.12, 0);
    floorMesh.receiveShadow = recv;
    scene.add(floorMesh);

    // Warm architectural rear wall with lower oiled-cedar wainscot + bright sunlit clerestory ribbon
    const rearLowerWall = new THREE.Mesh(new THREE.BoxGeometry(24, 2.7, 0.22), wallTimberMat);
    rearLowerWall.position.set(0, 1.35, -6.65);
    rearLowerWall.receiveShadow = recv;
    scene.add(rearLowerWall);

    const rearMidBeam = new THREE.Mesh(new THREE.BoxGeometry(24, 0.22, 0.26), steelDarkMat);
    rearMidBeam.position.set(0, 2.8, -6.65);
    scene.add(rearMidBeam);

    const rearClerestory = new THREE.Mesh(new THREE.BoxGeometry(23.6, 2.0, 0.06), clerestoryGlassMat);
    rearClerestory.position.set(0, 3.9, -6.65);
    scene.add(rearClerestory);

    const rearTopFascia = new THREE.Mesh(new THREE.BoxGeometry(24, 0.5, 0.26), wallPlasterMat);
    rearTopFascia.position.set(0, 5.15, -6.65);
    scene.add(rearTopFascia);

    // Left sunlit acoustic plaster end-wall
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.22, 5.4, 13.5), wallPlasterMat);
    leftWall.position.set(-11.9, 2.7, 0);
    leftWall.receiveShadow = recv;
    scene.add(leftWall);

    // Multi-Part Structural Steel Portal I-Beam Columns + Overhead Roof Trusses
    const bayDividerXs = [-11.6, -5.8, 0, 5.8, 11.6];
    for (const bx of bayDividerXs) {
      for (const bz of [-6.35, 6.2]) {
        // I-beam flanges + web
        const web = new THREE.Mesh(new THREE.BoxGeometry(0.06, 5.3, 0.24), steelDarkMat);
        web.position.set(bx, 2.65, bz);
        web.castShadow = cast;
        scene.add(web);
        const f1 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 5.3, 0.04), steelDarkMat);
        f1.position.set(bx, 2.65, bz - 0.11);
        scene.add(f1);
        const f2 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 5.3, 0.04), steelDarkMat);
        f2.position.set(bx, 2.65, bz + 0.11);
        scene.add(f2);
      }
      // Roof truss beam spanning front-to-back
      const truss = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.28, 13.0), steelDarkMat);
      truss.position.set(bx, 5.25, -0.05);
      scene.add(truss);
    }

    // Subtle Crisp Architectural Bay Floor Highlight Zones (disjoint Y = 0.015)
    const bayCenters: Record<FactoryBayId, number> = {
      'bay-01': -8.7,
      'bay-02': -2.9,
      'bay-03': 2.9,
      'bay-04': 8.7,
    };
    const bayHighlighters = {} as Record<FactoryBayId, THREE.Mesh>;
    const bayZones: THREE.Mesh[] = [];
    (Object.keys(bayCenters) as FactoryBayId[]).forEach((bid) => {
      const zoneMat = new THREE.MeshBasicMaterial({
        color: 0x8f5b30,
        transparent: true,
        opacity: 0.06,
        depthWrite: false,
      });
      const zone = new THREE.Mesh(new THREE.PlaneGeometry(5.1, 11.4), zoneMat);
      zone.rotation.x = -Math.PI / 2;
      zone.position.set(bayCenters[bid], 0.016, 0);
      zone.userData = { bayId: bid };
      scene.add(zone);
      bayHighlighters[bid] = zone;
      bayZones.push(zone);
    });

    // Helper: realistic framed cedar cassette prop for mill floor & crane
    const createMillCassetteProp = (glazed = false): THREE.Group => {
      const g = new THREE.Group();
      const w = 1.27;
      const h = 2.28;
      const d = 0.09;
      const s = 0.07;
      const l = new THREE.Mesh(new THREE.BoxGeometry(s, h, d), cedarFrameMat);
      l.position.set(-w / 2 + s / 2, h / 2, 0);
      l.castShadow = cast;
      g.add(l);
      const r = new THREE.Mesh(new THREE.BoxGeometry(s, h, d), cedarFrameMat);
      r.position.set(w / 2 - s / 2, h / 2, 0);
      r.castShadow = cast;
      g.add(r);
      const t = new THREE.Mesh(new THREE.BoxGeometry(w - s * 2, s, d), cedarFrameMat);
      t.position.set(0, h - s / 2, 0);
      g.add(t);
      const b = new THREE.Mesh(new THREE.BoxGeometry(w - s * 2, s, d), cedarFrameMat);
      b.position.set(0, s / 2, 0);
      g.add(b);
      const panel = new THREE.Mesh(
        new THREE.BoxGeometry(w - s * 2 + 0.01, h - s * 2 + 0.01, 0.022),
        glazed ? clerestoryGlassMat : wallTimberMat,
      );
      panel.position.set(0, h / 2, 0);
      panel.castShadow = cast;
      g.add(panel);
      return g;
    };

    // ==================== 2. BAY 01: PRECISION SLIDING PANEL SAW & TIMBER CRIBS ====================
    const bay01 = new THREE.Group();
    bay01.position.set(bayCenters['bay-01'], 0, 0);

    // Saw cabinet body + machined cast-iron table + aluminum sliding carriage + blade guard
    const sawBase = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.86, 1.8), steelDarkMat);
    sawBase.position.set(0, 0.43, 0.6);
    sawBase.castShadow = cast;
    bay01.add(sawBase);

    const sawTable = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.07, 2.2), brushedAlumMat);
    sawTable.position.set(0, 0.895, 0.6);
    sawTable.castShadow = cast;
    bay01.add(sawTable);

    const sawRail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 3.8), brushedAlumMat);
    sawRail.position.set(0.88, 0.9, 0.6);
    bay01.add(sawRail);

    const sawHood = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.45), craneYellowMat);
    sawHood.position.set(0.05, 1.08, 0.6);
    bay01.add(sawHood);

    // Roller outfeed table
    const rollerFrame = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 2.4), carbonAccentMat);
    rollerFrame.position.set(0, 0.82, -1.9);
    bay01.add(rollerFrame);
    for (let r = 0; r < 6; r++) {
      const roller = new THREE.Mesh(
        new THREE.CylinderGeometry(0.035, 0.035, 1.02, 10),
        brushedAlumMat,
      );
      roller.rotation.z = Math.PI / 2;
      roller.position.set(0, 0.88, -2.9 + r * 0.4);
      bay01.add(roller);
    }

    // Stacked cribs of 2x4x16 lumber sticks & raw oiled cedar plywood sheets
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 5; col++) {
        const stick = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.05, 3.4), cedarFrameMat);
        stick.position.set(-1.75 + col * 0.14, 0.14 + row * 0.075, -2.2);
        stick.castShadow = cast;
        bay01.add(stick);
      }
    }
    const plyStack = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.58, 2.44), wallTimberMat);
    plyStack.position.set(-1.55, 0.36, 2.6);
    plyStack.castShadow = cast;
    bay01.add(plyStack);
    scene.add(bay01);

    // ==================== 3. BAY 02: 3-AXIS CNC DADO ROUTER (ANIMATED GANTRY) ====================
    const bay02 = new THREE.Group();
    bay02.position.set(bayCenters['bay-02'], 0, 0);

    // Heavy bolted steel CNC frame + vacuum bed
    const cncFrame = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.72, 4.8), steelDarkMat);
    cncFrame.position.set(0, 0.36, 0);
    cncFrame.castShadow = cast;
    bay02.add(cncFrame);

    const vacBed = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.08, 4.56), brushedAlumMat);
    vacBed.position.set(0, 0.76, 0);
    vacBed.receiveShadow = recv;
    bay02.add(vacBed);

    // Timber cassette blank clamped onto the CNC vacuum bed
    const cncWorkpiece = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.09, 2.48), wallTimberMat);
    cncWorkpiece.position.set(0, 0.85, 0);
    cncWorkpiece.castShadow = cast;
    bay02.add(cncWorkpiece);

    // Side linear guide rails
    for (const rx of [-1.32, 1.32]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 4.75), brushedAlumMat);
      rail.position.set(rx, 0.82, 0);
      bay02.add(rail);
    }

    // Animated CNC Gantry Bridge + Sliding Spindle Head
    const gantry = new THREE.Group();
    const gLeft = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.15, 0.42), carbonAccentMat);
    gLeft.position.set(-1.32, 1.35, 0);
    gLeft.castShadow = cast;
    gantry.add(gLeft);

    const gRight = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.15, 0.42), carbonAccentMat);
    gRight.position.set(1.32, 1.35, 0);
    gRight.castShadow = cast;
    gantry.add(gRight);

    const gBridge = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.34, 0.32), brushedAlumMat);
    gBridge.position.set(0, 1.78, 0);
    gBridge.castShadow = cast;
    gantry.add(gBridge);

    // Spindle carriage sliding across X
    const spindleHead = new THREE.Group();
    const sCarriage = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.52, 0.38), steelDarkMat);
    sCarriage.position.set(0, 1.56, 0.12);
    spindleHead.add(sCarriage);

    const sMotor = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.44, 14), brushedAlumMat);
    sMotor.position.set(0, 1.24, 0.18);
    spindleHead.add(sMotor);

    const dustBoot = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.12, 14), craneYellowMat);
    dustBoot.position.set(0, 0.98, 0.18);
    spindleHead.add(dustBoot);
    gantry.add(spindleHead);
    bay02.add(gantry);

    // Operator CNC control pedestal + glowing status stack light
    const pedestal = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.35, 0.46), steelDarkMat);
    pedestal.position.set(1.95, 0.675, 1.9);
    pedestal.castShadow = cast;
    bay02.add(pedestal);

    const screen = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.04), clerestoryGlassMat);
    screen.position.set(1.95, 1.45, 2.08);
    screen.rotation.x = -0.35;
    bay02.add(screen);

    const statusLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.18, 12), statusLampMat);
    statusLamp.position.set(1.95, 1.72, 1.9);
    bay02.add(statusLamp);

    scene.add(bay02);

    // ==================== 4. BAY 03: CONCEALED EDGE-BOLT BORING & HARDWARE RACKS ====================
    const bay03 = new THREE.Group();
    bay03.position.set(bayCenters['bay-03'], 0, 0);

    // Dual horizontal bolt-boring assembly benches
    for (const bz of [-1.6, 1.6]) {
      const benchLegs = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.78, 1.25), steelDarkMat);
      benchLegs.position.set(-0.3, 0.39, bz);
      benchLegs.castShadow = cast;
      bay03.add(benchLegs);

      const benchTop = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.08, 1.38), cedarFrameMat);
      benchTop.position.set(-0.3, 0.82, bz);
      benchTop.receiveShadow = recv;
      bay03.add(benchTop);

      // Pneumatic edge-boring press head
      const jig = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 0.35), carbonAccentMat);
      jig.position.set(-1.1, 1.02, bz);
      bay03.add(jig);

      // Cassette flat on boring jig
      const flatPanel = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.09, 1.1), wallTimberMat);
      flatPanel.position.set(-0.1, 0.905, bz);
      flatPanel.castShadow = cast;
      bay03.add(flatPanel);
    }

    // Industrial M12 Hardware & Extrusion Shelving against rear wall
    const rackFrame = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.3, 0.65), steelDarkMat);
    rackFrame.position.set(0, 1.15, -5.6);
    rackFrame.castShadow = cast;
    bay03.add(rackFrame);
    for (let s = 0; s < 3; s++) {
      const bin = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.34, 0.55), craneYellowMat);
      bin.position.set(-1.1 + s * 1.1, 0.65 + s * 0.6, -5.56);
      bay03.add(bin);
    }
    scene.add(bay03);

    // ==================== 5. BAY 04: OVERHEAD BRIDGE CRANE, QC BENCH & FINISHED CASSETTES ====================
    const bay04 = new THREE.Group();
    bay04.position.set(bayCenters['bay-04'], 0, 0);

    // Overhead yellow double-girder crane bridge spanning Bay 04
    for (const gx of [-2.4, 2.4]) {
      const runway = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 12.2), steelDarkMat);
      runway.position.set(gx, 4.45, 0);
      bay04.add(runway);
    }
    const girder1 = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.32, 0.22), craneYellowMat);
    girder1.position.set(0, 4.65, -0.35);
    girder1.castShadow = cast;
    bay04.add(girder1);
    const girder2 = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.32, 0.22), craneYellowMat);
    girder2.position.set(0, 4.65, 0.35);
    girder2.castShadow = cast;
    bay04.add(girder2);

    // Animated crane trolley + hoist cables + suspended finished 50x98" cedar cassette
    const craneTrolley = new THREE.Group();
    const trolleyBody = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.32, 0.96), steelDarkMat);
    trolleyBody.position.set(0, 4.62, 0);
    craneTrolley.add(trolleyBody);

    for (const cx of [-0.32, 0.32]) {
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.45, 8), brushedAlumMat);
      cable.position.set(cx, 3.78, 0);
      craneTrolley.add(cable);
    }
    const spreader = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.09, 0.14), craneYellowMat);
    spreader.position.set(0, 3.05, 0);
    craneTrolley.add(spreader);

    const liftedCassette = createMillCassetteProp(false);
    liftedCassette.position.set(0, 0.78, 0);
    craneTrolley.add(liftedCassette);
    bay04.add(craneTrolley);

    // Upright staging rack of finished solid + glazed cassettes ready for hillside dispatch
    for (let k = 0; k < 4; k++) {
      const unit = createMillCassetteProp(k % 2 === 1);
      unit.position.set(-1.35 + k * 0.28, 0.02, -3.2);
      unit.rotation.y = Math.PI / 2;
      bay04.add(unit);
    }

    // Stacked bundles of corrugated galvanized zinc roof cassettes on timber dunnage
    for (let d = 0; d < 3; d++) {
      const dunnage = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.1, 0.12), cedarFrameMat);
      dunnage.position.set(0.6, 0.05, 2.3 + d * 0.75);
      bay04.add(dunnage);
    }
    const zincBundle = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.36, 1.9), zincMat);
    zincBundle.position.set(0.6, 0.28, 3.05);
    zincBundle.castShadow = cast;
    zincBundle.receiveShadow = recv;
    bay04.add(zincBundle);

    scene.add(bay04);

    // ==================== RENDER & ANIMATION LOOP (SOFTWARE-WEBGL SAFE) ====================
    let disposed = false;
    let rafId = 0;
    let timerId = 0;
    let phase = 0;
    let needsRender = true;

    const requestRender = () => {
      needsRender = true;
      if (!rafId && !timerId && !disposed) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const tick = () => {
      rafId = 0;
      if (disposed) return;

      const running = cncRunningRef.current;
      if (running) {
        phase += isSoftwareGl ? 0.035 : 0.018;
        gantry.position.z = Math.sin(phase) * 1.45;
        spindleHead.position.x = Math.cos(phase * 1.9) * 0.72;
        craneTrolley.position.x = Math.sin(phase * 0.45) * 1.15;
        statusLampMat.color.setHex(0x22c55e);
        statusLampMat.emissive.setHex(0x16a34a);
        needsRender = true;
      } else {
        statusLampMat.color.setHex(0xf59e0b);
        statusLampMat.emissive.setHex(0xd97706);
      }

      let cameraLerping = false;
      const curRefs = refs.current;
      if (curRefs && curRefs.camGoalPos && curRefs.camGoalTarget) {
        const alpha = isSoftwareGl ? 0.35 : 0.14;
        camera.position.lerp(curRefs.camGoalPos, alpha);
        controls.target.lerp(curRefs.camGoalTarget, alpha);
        if (
          camera.position.distanceTo(curRefs.camGoalPos) < 0.04 &&
          controls.target.distanceTo(curRefs.camGoalTarget) < 0.04
        ) {
          camera.position.copy(curRefs.camGoalPos);
          controls.target.copy(curRefs.camGoalTarget);
          curRefs.camGoalPos = null;
          curRefs.camGoalTarget = null;
        } else {
          cameraLerping = true;
        }
        needsRender = true;
      }

      const damping = controls.update();
      if (needsRender || damping) {
        renderer.render(scene, camera);
        needsRender = false;
      }

      if (running || damping || cameraLerping) {
        if (isSoftwareGl) {
          timerId = window.setTimeout(() => {
            timerId = 0;
            if (!disposed) rafId = requestAnimationFrame(tick);
          }, 90);
        } else {
          rafId = requestAnimationFrame(tick);
        }
      }
    };

    const handleControlStart = () => {
      if (refs.current) {
        refs.current.camGoalPos = null;
        refs.current.camGoalTarget = null;
      }
    };
    controls.addEventListener('start', handleControlStart);
    controls.addEventListener('change', requestRender);

    // Direct 3D raycast click on Bays 01–04 without interfering with orbit drag
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downPos = { x: 0, y: 0 };
    const handlePointerDown = (e: PointerEvent) => {
      downPos = { x: e.clientX, y: e.clientY };
    };
    const handlePointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(bayZones, false);
      if (hits.length > 0) {
        const bayId = hits[0].object.userData?.bayId as FactoryBayId | undefined;
        if (bayId) onSelectBayRef.current(bayId);
      }
    };
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    const resizeObserver = new ResizeObserver(() => {
      if (!container || disposed) return;
      const w = container.clientWidth || 760;
      const h = container.clientHeight || 460;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    resizeObserver.observe(container);

    refs.current = {
      camera,
      controls,
      gantry,
      spindleHead,
      craneTrolley,
      statusLampMat,
      requestRender,
      bayHighlighters,
      camGoalPos: null,
      camGoalTarget: null,
    };

    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      clearTimeout(timerId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', handleControlStart);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      controls.dispose();
      envRT.dispose();
      floorPbr.dispose();
      cedarPlyPbr.dispose();
      cedarFramePbr.dispose();
      zincPbr.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      renderer.dispose();
      refs.current = null;
    };
  }, []);

  // Smoothly Focus Selected Bay & Highlight Floor Zone (ONLY when selectedBay changes — never snaps on CNC toggle!)
  useEffect(() => {
    const r = refs.current;
    if (!r) return;
    const preset = BAY_CAMERA_PRESETS[selectedBay];
    r.camGoalPos = new THREE.Vector3(...preset.pos);
    r.camGoalTarget = new THREE.Vector3(...preset.target);

    (Object.keys(r.bayHighlighters) as FactoryBayId[]).forEach((bid) => {
      const mat = r.bayHighlighters[bid].material as THREE.MeshBasicMaterial;
      mat.opacity = selectedBay === bid ? 0.22 : 0.05;
    });
    r.requestRender();
  }, [selectedBay]);

  // Wake render loop immediately when CNC play/pause state toggles without moving the user's camera
  useEffect(() => {
    refs.current?.requestRender();
  }, [cncRunning]);

  return (
    <div className="flex flex-col">
      {/* Google Carbon Bay Focus Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 bg-[#F7F8F7] border-b border-[#E3E5E2]">
        <span className="font-mono text-[11px] text-[#5F6368]">
          Interactive 3D Mill Digital Twin · Drag to orbit · Select Bay
        </span>
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Mill bay camera focus">
          <button
            type="button"
            onClick={() => onSelectBay('all')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
              selectedBay === 'all'
                ? 'bg-[#131314] text-[#F2F3F1]'
                : 'bg-white text-[#5F6368] border border-[#E3E5E2] hover:text-[#131314]'
            }`}
          >
            Full Mill
          </button>
          {(Object.keys(FACTORY_BAYS) as FactoryBayId[]).map((bid) => (
            <button
              key={bid}
              type="button"
              onClick={() => onSelectBay(bid)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                selectedBay === bid
                  ? 'bg-[#131314] text-[#F2F3F1]'
                  : 'bg-white text-[#5F6368] border border-[#E3E5E2] hover:text-[#131314]'
              }`}
            >
              {FACTORY_BAYS[bid].code}
            </button>
          ))}
        </div>
      </div>

      {/* Sunlit PBR Three.js Factory Canvas */}
      <div
        ref={mountRef}
        data-testid="factory-3d-canvas"
        className="w-full h-[420px] sm:h-[470px] bg-[#EEEDE8] cursor-grab active:cursor-grabbing"
      />
    </div>
  );
}
