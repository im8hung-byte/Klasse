import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { FACTORY_BAYS, FactoryBayId } from '../lib/factoryState';
import { detectSoftwareWebGL } from './HouseViewport3D';

interface FactoryDigitalTwin3DProps {
  selectedBay: FactoryBayId | 'all';
  onSelectBay: (bay: FactoryBayId | 'all') => void;
  cncRunning: boolean;
}

const _camGoal = new THREE.Vector3();
const _targetGoal = new THREE.Vector3();

const BAY_CAMERAS: Record<
  FactoryBayId | 'all',
  { cam: [number, number, number]; target: [number, number, number] }
> = {
  all: { cam: [15.5, 11.5, 16.5], target: [0, 1.0, 0] },
  'bay-01': { cam: [-9.2, 6.2, 9.8], target: [-6.8, 1.0, -0.5] },
  'bay-02': { cam: [-2.6, 5.4, 8.6], target: [-2.2, 1.1, -0.4] },
  'bay-03': { cam: [3.2, 5.8, 8.8], target: [2.4, 1.0, -0.4] },
  'bay-04': { cam: [10.6, 6.4, 9.8], target: [6.8, 1.2, 0.2] },
};

export function FactoryDigitalTwin3D({
  selectedBay,
  onSelectBay,
  cncRunning,
}: FactoryDigitalTwin3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [ready, setReady] = useState(false);

  const apiRef = useRef<{
    focusBay: (bay: FactoryBayId | 'all') => void;
    updateHighlights: (bay: FactoryBayId | 'all', running: boolean) => void;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = container.clientWidth || 860;
    const height = container.clientHeight || 500;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#EFECE6');

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 120);
    camera.position.set(...BAY_CAMERAS.all.cam);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isSoftwareGl;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmrem.dispose();

    scene.add(new THREE.HemisphereLight('#F2F6FA', '#A69F93', 1.15));
    const key = new THREE.DirectionalLight('#FFF6E8', 1.9);
    key.position.set(14, 22, 16);
    if (!isSoftwareGl) {
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      const d = 15;
      key.shadow.camera.left = -d;
      key.shadow.camera.right = d;
      key.shadow.camera.top = d;
      key.shadow.camera.bottom = -d;
      key.shadow.bias = -0.0005;
    }
    scene.add(key);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controls.minDistance = 5;
    controls.maxDistance = 36;
    controls.target.set(...BAY_CAMERAS.all.target);

    // Calibrated industrial workshop PBR materials
    const mats = {
      concrete: new THREE.MeshStandardMaterial({ color: '#C6C3BC', roughness: 0.9, metalness: 0.02 }),
      wallTimber: new THREE.MeshStandardMaterial({ color: '#D8C2A2', roughness: 0.78, metalness: 0.0 }),
      steelFrame: new THREE.MeshStandardMaterial({ color: '#4B545D', roughness: 0.38, metalness: 0.72 }),
      yellowSafety: new THREE.MeshStandardMaterial({ color: '#D4A537', roughness: 0.55, metalness: 0.1 }),
      craneYellow: new THREE.MeshStandardMaterial({ color: '#CFA02E', roughness: 0.4, metalness: 0.35 }),
      cedarWood: new THREE.MeshStandardMaterial({ color: '#C79663', roughness: 0.72, metalness: 0.02 }),
      cedarDark: new THREE.MeshStandardMaterial({ color: '#9D6E3E', roughness: 0.68, metalness: 0.02 }),
      machineMetal: new THREE.MeshStandardMaterial({ color: '#939BA3', roughness: 0.35, metalness: 0.68 }),
      machineDark: new THREE.MeshStandardMaterial({ color: '#333A42', roughness: 0.42, metalness: 0.55 }),
      zincStack: new THREE.MeshStandardMaterial({ color: '#B4BFC7', roughness: 0.28, metalness: 0.72 }),
      clerestory: new THREE.MeshStandardMaterial({ color: '#DCE8F0', roughness: 0.18, metalness: 0.05 }),
      bayHighlight: new THREE.MeshBasicMaterial({
        color: '#173B31',
        transparent: true,
        opacity: 0.18,
        depthWrite: false,
      }),
      cncBeaconActive: new THREE.MeshStandardMaterial({
        color: '#22C55E',
        emissive: '#16A34A',
        emissiveIntensity: 0.75,
        roughness: 0.3,
      }),
      cncBeaconIdle: new THREE.MeshStandardMaterial({
        color: '#D97706',
        emissive: '#B45309',
        emissiveIntensity: 0.45,
        roughness: 0.3,
      }),
    };

    const mill = new THREE.Group();
    scene.add(mill);

    const floorW = 19.6;
    const floorD = 10.6;

    // 1. Concrete workshop slab + safety walkway border
    const slab = new THREE.Mesh(new THREE.BoxGeometry(floorW, 0.32, floorD), mats.concrete);
    slab.position.set(0, -0.16, 0);
    slab.receiveShadow = !isSoftwareGl;
    mill.add(slab);

    // Yellow floor bay divider lines (disjoint +0.02 Y offset)
    const addStripe = (x: number, z: number, w: number, d: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.015, d), mats.yellowSafety);
      m.position.set(x, 0.01, z);
      mill.add(m);
    };
    addStripe(0, 3.65, floorW - 1.2, 0.07);
    [-4.6, 0, 4.6].forEach((bx) => addStripe(bx, -0.4, 0.07, 8.2));

    // 2. Cutaway Timber & Steel Mill Envelope (back + left + right walls, open front & roof for clear interior view)
    const wallH = 4.5;
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(floorW, wallH, 0.24), mats.wallTimber);
    backWall.position.set(0, wallH / 2, -floorD / 2 + 0.12);
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.24, wallH, floorD), mats.wallTimber);
    leftWall.position.set(-floorW / 2 + 0.12, wallH / 2, 0);
    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.24, wallH, floorD), mats.wallTimber);
    rightWall.position.set(floorW / 2 - 0.12, wallH / 2, 0);
    // Clerestory daylight ribbon along top of back wall
    const clerestoryBand = new THREE.Mesh(
      new THREE.BoxGeometry(floorW - 1.4, 0.72, 0.28),
      mats.clerestory,
    );
    clerestoryBand.position.set(0, wallH - 0.72, -floorD / 2 + 0.12);
    mill.add(backWall, leftWall, rightWall, clerestoryBand);

    // Steel portal frames & rafters (5 bays matching Guide 4)
    [-9.2, -4.6, 0, 4.6, 9.2].forEach((px) => {
      const colFront = new THREE.Mesh(new THREE.BoxGeometry(0.2, wallH, 0.2), mats.steelFrame);
      colFront.position.set(px, wallH / 2, floorD / 2 - 0.2);
      const colBack = new THREE.Mesh(new THREE.BoxGeometry(0.2, wallH, 0.2), mats.steelFrame);
      colBack.position.set(px, wallH / 2, -floorD / 2 + 0.28);
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, floorD), mats.steelFrame);
      beam.position.set(px, wallH - 0.12, 0);
      mill.add(colFront, colBack, beam);
    });

    // Helper: Timber cassette stack
    const buildCassetteStack = (x: number, z: number, count: number, w = 1.6, d = 2.6) => {
      const grp = new THREE.Group();
      for (let i = 0; i < count; i++) {
        const y = 0.08 + i * 0.15;
        const frame = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, d), mats.cedarDark);
        frame.position.set(0, y, 0);
        const core = new THREE.Mesh(new THREE.BoxGeometry(w - 0.22, 0.05, d - 0.22), mats.cedarWood);
        core.position.set(0, y + 0.02, 0);
        grp.add(frame, core);
      }
      grp.position.set(x, 0, z);
      mill.add(grp);
    };

    // === BAY 01: FRAMING & CUTTING (2x4x16 Sticks) ===
    const lumberPile = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.85, 3.2), mats.cedarWood);
    lumberPile.position.set(-8.1, 0.43, 1.4);
    const rollerTable = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.78, 5.2), mats.machineMetal);
    rollerTable.position.set(-6.6, 0.39, -1.2);
    const chopSawBase = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.15, 0.9), mats.machineDark);
    chopSawBase.position.set(-6.6, 0.58, -1.4);
    const timberRack = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.2, 0.75), mats.cedarDark);
    timberRack.position.set(-7.1, 1.1, -4.4);
    mill.add(lumberPile, rollerTable, chopSawBase, timberRack);

    // === BAY 02: ROUTING 1/2" INNER GROOVES (CNC Gantry Router) ===
    const cncBed = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.72, 3.8), mats.machineMetal);
    cncBed.position.set(-2.3, 0.36, -1.4);
    const cncWorkpiece = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.12, 2.8), mats.cedarWood);
    cncWorkpiece.position.set(-2.3, 0.78, -1.4);
    const gantryBridge = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.34, 0.42), mats.machineDark);
    gantryBridge.position.set(-2.3, 1.45, -1.2);
    const gantryLegL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.95, 0.34), mats.machineDark);
    gantryLegL.position.set(-3.55, 0.95, -1.2);
    const gantryLegR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.95, 0.34), mats.machineDark);
    gantryLegR.position.set(-1.05, 0.95, -1.2);
    const spindleHead = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.55, 0.32), mats.steelFrame);
    spindleHead.position.set(-2.3, 1.15, -1.2);
    const cncBeacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.22, 10),
      mats.cncBeaconActive,
    );
    cncBeacon.position.set(-1.05, 1.65, -1.2);
    // Dust extraction vertical duct
    const dustDuct = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.8, 10), mats.machineMetal);
    dustDuct.position.set(-2.3, 2.8, -3.5);
    mill.add(cncBed, cncWorkpiece, gantryBridge, gantryLegL, gantryLegR, spindleHead, cncBeacon, dustDuct);
    buildCassetteStack(-2.3, 2.0, 4, 1.6, 2.4);

    // === BAY 03: CONCEALED EDGE-BOLT PREP ===
    const boringBench1 = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.8, 3.0), mats.machineMetal);
    boringBench1.position.set(1.8, 0.4, -1.2);
    const cassetteOnJig = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 2.6), mats.cedarDark);
    cassetteOnJig.position.set(1.8, 0.86, -1.2);
    const hardwareCabinet = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.8, 0.7), mats.machineDark);
    hardwareCabinet.position.set(2.3, 0.9, -4.4);
    mill.add(boringBench1, cassetteOnJig, hardwareCabinet);
    buildCassetteStack(2.4, 2.1, 3, 1.5, 2.2);

    // === BAY 04: ASSEMBLY & QC STAGING + OVERHEAD BRIDGE CRANE ===
    const craneGirder = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.34, 0.36), mats.craneYellow);
    craneGirder.position.set(6.9, 3.65, 0.3);
    const craneRailL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, floorD - 0.8), mats.craneYellow);
    craneRailL.position.set(4.75, 3.45, 0);
    const craneRailR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, floorD - 0.8), mats.craneYellow);
    craneRailR.position.set(9.05, 3.45, 0);
    const hoistBox = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.36, 0.45), mats.machineDark);
    hoistBox.position.set(6.9, 3.35, 0.3);
    mill.add(craneGirder, craneRailL, craneRailR, hoistBox);

    buildCassetteStack(6.4, -2.0, 5, 1.8, 2.8);
    buildCassetteStack(6.2, 1.8, 4, 1.7, 2.4);

    // Galvanized zinc roof bundles ready for Truck 03
    const zincBundle = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.52, 2.8), mats.zincStack);
    zincBundle.position.set(8.2, 0.28, 1.8);
    mill.add(zincBundle);

    // Bay floor highlight overlays
    const bayHighlights: Record<FactoryBayId, THREE.Mesh> = {
      'bay-01': new THREE.Mesh(new THREE.PlaneGeometry(4.3, 8.0), mats.bayHighlight),
      'bay-02': new THREE.Mesh(new THREE.PlaneGeometry(4.3, 8.0), mats.bayHighlight),
      'bay-03': new THREE.Mesh(new THREE.PlaneGeometry(4.3, 8.0), mats.bayHighlight),
      'bay-04': new THREE.Mesh(new THREE.PlaneGeometry(4.3, 8.0), mats.bayHighlight),
    };
    const bayXCenters: Record<FactoryBayId, number> = {
      'bay-01': -6.9,
      'bay-02': -2.3,
      'bay-03': 2.3,
      'bay-04': 6.9,
    };
    (Object.keys(bayHighlights) as FactoryBayId[]).forEach((bid) => {
      const mesh = bayHighlights[bid];
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(bayXCenters[bid], 0.025, -0.4);
      mesh.visible = false;
      mill.add(mesh);
    });

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let animActive = false;
    let lastTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 32);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!sync) {
        frameId = window.setTimeout(cb, 32);
        return;
      }
      gl.flush();
      let tries = 0;
      const poll = () => {
        const status = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED && tries < 12) {
          tries += 1;
          frameId = window.setTimeout(poll, 8);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 32);
        }
      };
      frameId = window.setTimeout(poll, 8);
    }

    function requestRender() {
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        renderDirty = false;
        const now = performance.now();
        const dt = Math.min(0.08, (now - lastTime) / 1000);
        lastTime = now;

        let needsMore = false;
        if (animActive) {
          const k = isSoftwareGl ? 1 : 1 - Math.exp(-7 * dt);
          camera.position.lerp(_camGoal, k);
          controls.target.lerp(_targetGoal, k);
          if (
            camera.position.distanceTo(_camGoal) < 0.04 &&
            controls.target.distanceTo(_targetGoal) < 0.04
          ) {
            camera.position.copy(_camGoal);
            controls.target.copy(_targetGoal);
            animActive = false;
          } else {
            needsMore = true;
          }
        }

        controls.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty || needsMore) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    controls.addEventListener('change', () => requestRender());
    controls.addEventListener('start', () => {
      animActive = false;
    });

    const onResize = () => {
      if (!mountRef.current) return;
      const w = mountRef.current.clientWidth || 860;
      const h = mountRef.current.clientHeight || 500;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(container);

    const focusBay = (bay: FactoryBayId | 'all') => {
      const cfg = BAY_CAMERAS[bay];
      _camGoal.set(...cfg.cam);
      _targetGoal.set(...cfg.target);
      animActive = true;
      requestRender();
    };

    const updateHighlights = (bay: FactoryBayId | 'all', running: boolean) => {
      (Object.keys(bayHighlights) as FactoryBayId[]).forEach((bid) => {
        bayHighlights[bid].visible = bay === bid;
      });
      cncBeacon.material = running ? mats.cncBeaconActive : mats.cncBeaconIdle;
      requestRender();
    };

    apiRef.current = { focusBay, updateHighlights };
    updateHighlights(selectedBay, cncRunning);
    if (!isSoftwareGl) renderer.compile(scene, camera);
    requestRender();
    setReady(true);

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      controls.dispose();
      mill.traverse((obj) => {
        if (obj instanceof THREE.Mesh && obj.geometry) obj.geometry.dispose();
      });
      Object.values(mats).forEach((m) => m.dispose());
      envRT.dispose();
      renderer.dispose();
    };
  }, []);

  useEffect(() => {
    apiRef.current?.focusBay(selectedBay);
    apiRef.current?.updateHighlights(selectedBay, cncRunning);
  }, [selectedBay, cncRunning]);

  return (
    <div
      className="relative w-full flex-1 min-h-[420px] lg:min-h-[560px] bg-[#EFECE6] overflow-hidden select-none"
      data-testid="factory-digital-twin-3d"
      data-ready={ready ? 'true' : 'false'}
      data-bay={selectedBay}
    >
      <div ref={mountRef} className="w-full h-full" />

      {/* Interactive Bay Callout Bar (matching Guide 4 station pins) */}
      <div className="absolute top-3 left-3 right-3 z-10 flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => onSelectBay('all')}
          className={`px-2 py-1 text-[11px] font-mono border transition-colors cursor-pointer whitespace-nowrap ${
            selectedBay === 'all'
              ? 'bg-[#1C1917] text-[#F7F4EE] border-[#1C1917]'
              : 'bg-[#F7F4EE] text-[#292524] border-[#D4CCB9] hover:border-[#1C1917]'
          }`}
        >
          All 4 Bays
        </button>
        {(Object.keys(FACTORY_BAYS) as FactoryBayId[]).map((bid) => {
          const info = FACTORY_BAYS[bid];
          const active = selectedBay === bid;
          return (
            <button
              key={bid}
              type="button"
              onClick={() => onSelectBay(bid)}
              className={`px-2 py-1 text-[11px] font-mono border transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#173B31] text-[#F7F4EE] border-[#173B31]'
                  : 'bg-[#F7F4EE] text-[#292524] border-[#D4CCB9] hover:border-[#1C1917]'
              }`}
            >
              {info.code} · {info.shortName}
            </button>
          );
        })}
      </div>

      {/* Active Bay Caption Bottom-Left */}
      <div className="pointer-events-none absolute bottom-3 left-3 right-3 sm:right-auto z-10 max-w-md bg-[#F7F4EE]/95 border border-[#D4CCB9] px-3 py-2 text-xs">
        {selectedBay === 'all' ? (
          <>
            <p className="font-mono text-[11px] text-[#173B31] font-medium">
              BUCHT WERKE · KINGSTON MILL 02 · 3D DIGITAL TWIN
            </p>
            <p className="text-[#44403C] mt-0.5">
              Select Bay 01–04 above to inspect cutting, 1/2" groove CNC routing, edge-bolt prep, and bridge-crane QC staging.
            </p>
          </>
        ) : (
          <>
            <p className="font-mono text-[11px] text-[#173B31] font-medium">
              {FACTORY_BAYS[selectedBay].code} · {FACTORY_BAYS[selectedBay].name}
            </p>
            <p className="text-[#44403C] mt-0.5">
              {FACTORY_BAYS[selectedBay].operation} Tolerance: {FACTORY_BAYS[selectedBay].tolerance}.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
