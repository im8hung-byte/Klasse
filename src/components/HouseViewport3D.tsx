import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BAY_WIDTH_IN,
  CASSETTE_DEPTH_IN,
  ConfigState,
  HOUSE_PRESETS,
  SitePlacementMode,
  SunPresetId,
  UPPER_HEIGHT_IN,
  WallBayType,
  WallSide,
} from '../lib/cassetteMath';

export interface BuilderLayerVisibility {
  lower: boolean;
  clerestory: boolean;
  roof: boolean;
  terrain: boolean;
  interior: boolean;
  cutaway: boolean;
}

export type CameraViewMode = 'perspective' | 'iso' | 'top' | 'inside';

export interface HouseViewport3DProps {
  config: ConfigState;
  sunPreset: SunPresetId;
  cameraView: CameraViewMode;
  layers: BuilderLayerVisibility;
  placementMode: SitePlacementMode;
  hillsidePitchDeg: number;
  foundationOnly?: boolean;
  onClickBay: (side: WallSide, index: number) => void;
  selectedBayLabel: string | null;
  assemblyTrigger: number;
}

const IN_TO_M = 0.0254;
const BAY_W = BAY_WIDTH_IN * IN_TO_M;
const CASSETTE_D = CASSETTE_DEPTH_IN * IN_TO_M;
const UPPER_H = UPPER_HEIGHT_IN * IN_TO_M;

const _camGoal = new THREE.Vector3();
const _targetGoal = new THREE.Vector3();
const _pointer = new THREE.Vector2();

const SUN_THEMES: Record<
  SunPresetId,
  {
    sky: string;
    fog: string;
    sunColor: string;
    sunIntensity: number;
    sunPos: [number, number, number];
    hemiSky: string;
    hemiGround: string;
    hemiIntensity: number;
    interiorGlow: number;
    exposure: number;
  }
> = {
  morning: {
    sky: '#E6ECEF',
    fog: '#E6ECEF',
    sunColor: '#FFF7E8',
    sunIntensity: 2.0,
    sunPos: [18, 16, 12],
    hemiSky: '#D9ECFF',
    hemiGround: '#8E8473',
    hemiIntensity: 1.1,
    interiorGlow: 0.12,
    exposure: 1.06,
  },
  midday: {
    sky: '#E9E6DE',
    fog: '#E9E6DE',
    sunColor: '#FFFFFF',
    sunIntensity: 2.25,
    sunPos: [6, 26, 10],
    hemiSky: '#E6F1FC',
    hemiGround: '#928878',
    hemiIntensity: 1.15,
    interiorGlow: 0.08,
    exposure: 1.04,
  },
  golden: {
    sky: '#ECE2D0',
    fog: '#E8DEC9',
    sunColor: '#FFD69B',
    sunIntensity: 2.45,
    sunPos: [-18, 9.5, 16],
    hemiSky: '#F9DEC1',
    hemiGround: '#7B6753',
    hemiIntensity: 0.95,
    interiorGlow: 0.42,
    exposure: 1.12,
  },
  dusk: {
    sky: '#2A3544',
    fog: '#2A3544',
    sunColor: '#8CA7CF',
    sunIntensity: 0.72,
    sunPos: [-16, 8, -14],
    hemiSky: '#586F92',
    hemiGround: '#2D2A24',
    hemiIntensity: 0.65,
    interiorGlow: 1.15,
    exposure: 1.15,
  },
};

export function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createCedarTexture(baseHex: string, grainHex: string, isFrame = false): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 160; i++) {
    const x = (i * 1.67 + ((i * 37) % 13)) % 256;
    ctx.strokeStyle = grainHex;
    ctx.globalAlpha = isFrame ? 0.08 + (i % 5) * 0.025 : 0.05 + (i % 6) * 0.02;
    ctx.lineWidth = 1 + (i % 3);
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(
      x + Math.sin(i) * 4,
      85,
      x - Math.cos(i) * 4,
      170,
      x + Math.sin(i * 0.5) * 2,
      256,
    );
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createZincTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 256, 0);
  for (let i = 0; i <= 16; i++) {
    grad.addColorStop(Math.min(1, i / 16), i % 2 === 0 ? '#D4DCE1' : '#94A0A9');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 200; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(50,60,70,0.06)';
    ctx.fillRect((i * 53) % 256, (i * 97) % 256, 4, 3);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  return tex;
}

function createGravelTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#CFCBC1';
  ctx.fillRect(0, 0, 256, 256);
  const colors = ['#B7B2A6', '#DCD8CF', '#9C968B', '#E5E1D8', '#ABA599'];
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = colors[i % colors.length];
    ctx.fillRect((i * 73 + (i % 19) * 11) % 256, (i * 131 + (i % 23) * 7) % 256, 2 + (i % 3), 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  return tex;
}

function createBlockCurbTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ACA79E';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#7E7970';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 64);
  ctx.lineTo(256, 64);
  for (let x = 0; x <= 256; x += 64) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 64);
  }
  for (let x = 32; x <= 256; x += 64) {
    ctx.moveTo(x, 64);
    ctx.lineTo(x, 128);
  }
  ctx.stroke();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 1);
  return tex;
}

function buildTropicalPalm(trunkMat: THREE.Material, leafMat: THREE.Material): THREE.Group {
  const palm = new THREE.Group();
  let y = 0;
  let x = 0;
  for (let i = 0; i < 6; i++) {
    const h = 0.88;
    const seg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.135 - i * 0.014, 0.155 - i * 0.014, h, 8),
      trunkMat,
    );
    seg.position.set(x, y + h / 2, 0);
    seg.rotation.z = -0.035 * (i + 1);
    palm.add(seg);
    y += h - 0.04;
    x += 0.042 * (i + 1);
  }
  for (let f = 0; f < 9; f++) {
    const angle = (f / 9) * Math.PI * 2 + (f % 2) * 0.14;
    const lift = f % 2 === 0 ? 0.24 : 0.08;
    const frondGroup = new THREE.Group();
    frondGroup.position.set(x, y, 0);
    frondGroup.rotation.y = angle;
    const seg1 = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.03, 0.28), leafMat);
    seg1.position.set(0.46, 0.16 + lift * 0.4, 0);
    seg1.rotation.z = 0.28 + lift * 0.4;
    const seg2 = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.025, 0.22), leafMat);
    seg2.position.set(1.28, 0.22 + lift * 0.5, 0);
    seg2.rotation.z = -0.14 + lift * 0.2;
    const seg3 = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.02, 0.13), leafMat);
    seg3.position.set(1.96, -0.08 + lift * 0.3, 0);
    seg3.rotation.z = -0.58;
    frondGroup.add(seg1, seg2, seg3);
    palm.add(frondGroup);
  }
  const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.65, 1), leafMat);
  bush.scale.set(1.2, 0.55, 1.1);
  bush.position.set(0.1, 0.22, 0.1);
  palm.add(bush);
  return palm;
}

export function HouseViewport3D({
  config,
  sunPreset,
  cameraView,
  layers,
  placementMode,
  hillsidePitchDeg,
  foundationOnly = false,
  onClickBay,
  selectedBayLabel,
  assemblyTrigger,
}: HouseViewport3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const propsRef = useRef({
    config,
    sunPreset,
    cameraView,
    layers,
    placementMode,
    hillsidePitchDeg,
    foundationOnly,
    onClickBay,
  });
  propsRef.current = {
    config,
    sunPreset,
    cameraView,
    layers,
    placementMode,
    hillsidePitchDeg,
    foundationOnly,
    onClickBay,
  };

  const [webglReady, setWebglReady] = useState(false);

  const sceneApiRef = useRef<{
    rebuildHouse: () => void;
    applySun: (sun: SunPresetId) => void;
    setCameraPreset: (mode: CameraViewMode) => void;
    startAssembly: () => void;
    requestRender: () => void;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = container.clientWidth || 960;
    const height = container.clientHeight || 580;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 160);
    camera.position.set(12.5, 6.8, 14.5);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFShadowMap;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmremGenerator.dispose();

    const hemiLight = new THREE.HemisphereLight('#DCEBFF', '#8A7F6E', 1.05);
    scene.add(hemiLight);

    const sunKey = new THREE.DirectionalLight('#FFF3DC', 2.05);
    if (!isSoftwareGl) {
      sunKey.castShadow = true;
      sunKey.shadow.mapSize.set(1024, 1024);
      sunKey.shadow.camera.near = 2;
      sunKey.shadow.camera.far = 60;
      const d = 16;
      sunKey.shadow.camera.left = -d;
      sunKey.shadow.camera.right = d;
      sunKey.shadow.camera.top = d;
      sunKey.shadow.camera.bottom = -d;
      sunKey.shadow.bias = -0.0005;
      sunKey.shadow.normalBias = 0.02;
    }
    scene.add(sunKey);

    const rimLight = new THREE.DirectionalLight('#CFE3F5', 0.55);
    rimLight.position.set(-14, 10, -12);
    scene.add(rimLight);

    const interiorLamp = new THREE.PointLight('#FFCC80', 1.4, 14, 1.5);
    interiorLamp.position.set(0, 2.3, 0);
    scene.add(interiorLamp);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2 - 0.03;
    controls.minDistance = 2.6;
    controls.maxDistance = 42;

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const cedarPanelTex = createCedarTexture('#C99A6B', '#8B5E34', false);
    cedarPanelTex.anisotropy = maxAniso;
    const cedarFrameTex = createCedarTexture('#A67546', '#694321', true);
    cedarFrameTex.anisotropy = maxAniso;
    const zincTex = createZincTexture();
    zincTex.anisotropy = maxAniso;
    const gravelTex = createGravelTexture();
    gravelTex.anisotropy = maxAniso;
    const curbTex = createBlockCurbTexture();
    curbTex.anisotropy = maxAniso;

    const mats = {
      cedarPanel: new THREE.MeshStandardMaterial({
        map: cedarPanelTex,
        color: 0xffffff,
        roughness: 0.72,
        metalness: 0.02,
      }),
      cedarFrame: new THREE.MeshStandardMaterial({
        map: cedarFrameTex,
        color: 0xffffff,
        roughness: 0.65,
        metalness: 0.02,
      }),
      cedarLouver: new THREE.MeshStandardMaterial({
        map: cedarFrameTex,
        color: 0xe8c9a5,
        roughness: 0.68,
        metalness: 0.02,
      }),
      servicePanel: new THREE.MeshStandardMaterial({
        map: cedarPanelTex,
        color: 0xdccbb6,
        roughness: 0.78,
        metalness: 0.04,
      }),
      anodized: new THREE.MeshStandardMaterial({
        color: '#22282D',
        roughness: 0.34,
        metalness: 0.65,
      }),
      steelTube: new THREE.MeshStandardMaterial({
        color: '#3F4952',
        roughness: 0.35,
        metalness: 0.78,
      }),
      glass: new THREE.MeshPhysicalMaterial({
        color: '#BBD6E0',
        roughness: 0.08,
        metalness: 0.05,
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
      }),
      clerestoryGlass: new THREE.MeshPhysicalMaterial({
        color: '#F3E7CE',
        emissive: '#E0A852',
        emissiveIntensity: 0.25,
        roughness: 0.2,
        metalness: 0.04,
        transparent: true,
        opacity: 0.64,
        depthWrite: false,
      }),
      zincRoof: new THREE.MeshStandardMaterial({
        map: zincTex,
        color: 0xffffff,
        roughness: 0.34,
        metalness: 0.62,
      }),
      pvcGutter: new THREE.MeshStandardMaterial({
        color: '#5B646B',
        roughness: 0.45,
        metalness: 0.12,
      }),
      slab: new THREE.MeshStandardMaterial({
        color: '#A49D91',
        roughness: 0.9,
        metalness: 0.0,
      }),
      curb: new THREE.MeshStandardMaterial({
        map: curbTex,
        color: 0xffffff,
        roughness: 0.88,
        metalness: 0.0,
      }),
      gravel: new THREE.MeshStandardMaterial({
        map: gravelTex,
        color: 0xd8d2c7,
        roughness: 0.94,
        metalness: 0.0,
      }),
      hillside: new THREE.MeshStandardMaterial({
        color: '#697D53',
        roughness: 0.95,
        metalness: 0.0,
      }),
      trunk: new THREE.MeshStandardMaterial({
        color: '#6E5A46',
        roughness: 0.9,
        metalness: 0.0,
      }),
      foliage: new THREE.MeshStandardMaterial({
        color: '#3D5F3A',
        roughness: 0.78,
        metalness: 0.0,
      }),
      interiorCream: new THREE.MeshStandardMaterial({
        color: '#EFE9DD',
        roughness: 0.82,
        metalness: 0.0,
      }),
      interiorWarmLight: new THREE.MeshStandardMaterial({
        color: '#FFF1CE',
        emissive: '#FFB95A',
        emissiveIntensity: 0.85,
        roughness: 0.4,
      }),
      guideAxis: new THREE.MeshBasicMaterial({
        color: '#1D4ED8',
      }),
      hoverOutline: new THREE.MeshBasicMaterial({
        color: '#173B31',
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      }),
      proxyInvisible: new THREE.MeshBasicMaterial({
        visible: false,
      }),
    };

    const terrainGroup = new THREE.Group();
    const hillPlane = new THREE.Mesh(new THREE.PlaneGeometry(110, 110, 1, 1), mats.hillside);
    hillPlane.rotation.x = -Math.PI / 2;
    hillPlane.position.y = -0.06;
    hillPlane.receiveShadow = !isSoftwareGl;
    terrainGroup.add(hillPlane);

    const palmCoords: [number, number, number][] = [
      [-11.2, -8.8, 1.05],
      [-12.8, 4.2, 0.92],
      [11.8, -8.0, 1.12],
      [13.2, 4.8, 0.95],
      [-4.8, -13.0, 1.08],
      [5.8, -13.8, 0.88],
    ];
    palmCoords.forEach(([px, pz, scale], i) => {
      const palm = buildTropicalPalm(mats.trunk, mats.foliage);
      palm.position.set(px, -0.06, pz);
      palm.scale.setScalar(scale);
      palm.rotation.y = i * 1.15;
      terrainGroup.add(palm);
    });
    scene.add(terrainGroup);

    const houseRoot = new THREE.Group();
    scene.add(houseRoot);

    let foundationLayer = new THREE.Group();
    let interiorLayer = new THREE.Group();
    let lowerLayer = new THREE.Group();
    let upperLayer = new THREE.Group();
    let roofLayer = new THREE.Group();
    let clickableProxies: THREE.Mesh[] = [];
    let hoverHighlightMesh: THREE.Mesh | null = null;

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let animCamActive = false;
    let assemblyActive = false;
    let assemblyT = 1;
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

    function applySun(sun: SunPresetId) {
      const theme = SUN_THEMES[sun];
      scene.background = new THREE.Color(theme.sky);
      scene.fog = new THREE.Fog(theme.fog, 26, 78);
      sunKey.color.set(theme.sunColor);
      sunKey.intensity = theme.sunIntensity;
      sunKey.position.set(...theme.sunPos);
      hemiLight.color.set(theme.hemiSky);
      hemiLight.groundColor.set(theme.hemiGround);
      hemiLight.intensity = theme.hemiIntensity;
      mats.clerestoryGlass.emissiveIntensity = theme.interiorGlow;
      interiorLamp.intensity = theme.interiorGlow * 3.8;
      renderer.toneMappingExposure = theme.exposure;
      requestRender();
    }

    function applyAssemblyTransform(t: number) {
      const s0 = THREE.MathUtils.clamp(t / 0.22, 0, 1);
      const s1 = THREE.MathUtils.clamp((t - 0.18) / 0.3, 0, 1);
      const s2 = THREE.MathUtils.clamp((t - 0.48) / 0.24, 0, 1);
      const s3 = THREE.MathUtils.clamp((t - 0.72) / 0.28, 0, 1);

      const { layers: lay, foundationOnly: fOnly } = propsRef.current;

      foundationLayer.visible = s0 > 0.01;
      foundationLayer.position.y = (1 - s0) * -0.45;

      lowerLayer.visible = !fOnly && lay.lower && s1 > 0.01;
      lowerLayer.position.y = (1 - s1) * 2.2;

      interiorLayer.visible = !fOnly && lay.interior && s1 > 0.25;

      upperLayer.visible = !fOnly && lay.clerestory && s2 > 0.01;
      upperLayer.position.y = (1 - s2) * 2.0;

      roofLayer.visible = !fOnly && lay.roof && s3 > 0.01;
      roofLayer.position.y = (1 - s3) * 2.6;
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

        let needsMoreFrames = false;

        if (animCamActive) {
          const factor = isSoftwareGl ? 1 : 1 - Math.exp(-7 * dt);
          camera.position.lerp(_camGoal, factor);
          controls.target.lerp(_targetGoal, factor);
          if (
            camera.position.distanceTo(_camGoal) < 0.03 &&
            controls.target.distanceTo(_targetGoal) < 0.03
          ) {
            camera.position.copy(_camGoal);
            controls.target.copy(_targetGoal);
            animCamActive = false;
          } else {
            needsMoreFrames = true;
          }
        }

        if (assemblyActive) {
          assemblyT = Math.min(1, assemblyT + (isSoftwareGl ? 0.16 : dt * 0.45));
          applyAssemblyTransform(assemblyT);
          if (assemblyT >= 1) {
            assemblyActive = false;
          } else {
            needsMoreFrames = true;
          }
        }

        controls.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty || needsMoreFrames) {
            requestRender();
          }
        };

        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    controls.addEventListener('change', () => requestRender());
    controls.addEventListener('start', () => {
      animCamActive = false;
    });

    function createWallCassette(
      type: WallBayType,
      heightM: number,
      side: WallSide,
      index: number,
    ): THREE.Group {
      const g = new THREE.Group();
      const frameW = 0.089;

      const leftStile = new THREE.Mesh(
        new THREE.BoxGeometry(frameW, heightM, CASSETTE_D),
        mats.cedarFrame,
      );
      leftStile.position.set(-BAY_W / 2 + frameW / 2, heightM / 2, 0);
      leftStile.castShadow = !isSoftwareGl;

      const rightStile = new THREE.Mesh(
        new THREE.BoxGeometry(frameW, heightM, CASSETTE_D),
        mats.cedarFrame,
      );
      rightStile.position.set(BAY_W / 2 - frameW / 2, heightM / 2, 0);
      rightStile.castShadow = !isSoftwareGl;

      const innerW = BAY_W - frameW * 2;
      const topRail = new THREE.Mesh(
        new THREE.BoxGeometry(innerW, frameW, CASSETTE_D),
        mats.cedarFrame,
      );
      topRail.position.set(0, heightM - frameW / 2, 0);

      const botRail = new THREE.Mesh(
        new THREE.BoxGeometry(innerW, frameW, CASSETTE_D),
        mats.cedarFrame,
      );
      botRail.position.set(0, frameW / 2, 0);

      g.add(leftStile, rightStile, topRail, botRail);
      const innerH = heightM - frameW * 2;

      if (type === 'SO' || type === 'SV') {
        const panel = new THREE.Mesh(
          new THREE.BoxGeometry(innerW + 0.01, innerH + 0.01, 0.022),
          type === 'SO' ? mats.cedarPanel : mats.servicePanel,
        );
        panel.position.set(0, heightM / 2, 0);
        panel.castShadow = !isSoftwareGl;
        g.add(panel);
      } else if (type === 'GL') {
        const trimT = 0.032;
        const trimTop = new THREE.Mesh(new THREE.BoxGeometry(innerW, trimT, 0.044), mats.anodized);
        trimTop.position.set(0, heightM - frameW - trimT / 2, 0);
        const trimBot = new THREE.Mesh(new THREE.BoxGeometry(innerW, trimT, 0.044), mats.anodized);
        trimBot.position.set(0, frameW + trimT / 2, 0);
        const trimL = new THREE.Mesh(new THREE.BoxGeometry(trimT, innerH, 0.044), mats.anodized);
        trimL.position.set(-innerW / 2 + trimT / 2, heightM / 2, 0);
        const trimR = new THREE.Mesh(new THREE.BoxGeometry(trimT, innerH, 0.044), mats.anodized);
        trimR.position.set(innerW / 2 - trimT / 2, heightM / 2, 0);
        const glass = new THREE.Mesh(
          new THREE.BoxGeometry(innerW - trimT * 2, innerH - trimT * 2, 0.012),
          mats.glass,
        );
        glass.position.set(0, heightM / 2, 0);
        glass.renderOrder = 2;
        g.add(trimTop, trimBot, trimL, trimR, glass);
      } else if (type === 'LV') {
        const slats = 13;
        const step = innerH / (slats + 1);
        for (let s = 0; s < slats; s++) {
          const slat = new THREE.Mesh(
            new THREE.BoxGeometry(innerW, 0.022, 0.068),
            mats.cedarLouver,
          );
          slat.position.set(0, frameW + step * (s + 1), 0);
          slat.rotation.x = 0.42;
          g.add(slat);
        }
      } else if (type === 'DR') {
        const trimT = 0.036;
        const jambL = new THREE.Mesh(new THREE.BoxGeometry(trimT, innerH, 0.056), mats.anodized);
        jambL.position.set(-innerW / 2 + trimT / 2, heightM / 2, 0);
        const jambR = new THREE.Mesh(new THREE.BoxGeometry(trimT, innerH, 0.056), mats.anodized);
        jambR.position.set(innerW / 2 - trimT / 2, heightM / 2, 0);
        const head = new THREE.Mesh(new THREE.BoxGeometry(innerW, trimT, 0.056), mats.anodized);
        head.position.set(0, heightM - frameW - trimT / 2, 0);

        const leafW = innerW - trimT * 2 - 0.02;
        const lowerLeaf = new THREE.Mesh(
          new THREE.BoxGeometry(leafW, innerH * 0.46, 0.04),
          mats.cedarPanel,
        );
        lowerLeaf.position.set(0, frameW + innerH * 0.23, 0);
        const upperGlass = new THREE.Mesh(
          new THREE.BoxGeometry(leafW - 0.06, innerH * 0.48, 0.014),
          mats.glass,
        );
        upperGlass.position.set(0, frameW + innerH * 0.72, 0);
        const handle = new THREE.Mesh(
          new THREE.BoxGeometry(0.026, 0.16, 0.08),
          mats.anodized,
        );
        handle.position.set(leafW / 2 - 0.09, 1.02, 0.01);
        g.add(jambL, jambR, head, lowerLeaf, upperGlass, handle);
      }

      const proxy = new THREE.Mesh(
        new THREE.BoxGeometry(BAY_W * 0.98, heightM * 0.98, CASSETTE_D * 1.3),
        mats.proxyInvisible,
      );
      proxy.position.set(0, heightM / 2, 0);
      proxy.userData = { side, index, width: BAY_W, height: heightM };
      g.add(proxy);
      clickableProxies.push(proxy);

      return g;
    }

    function createUpperCassette(): THREE.Group {
      const g = new THREE.Group();
      const fw = 0.075;
      const innerW = BAY_W - fw * 2;
      const innerH = UPPER_H - fw * 2;

      const left = new THREE.Mesh(new THREE.BoxGeometry(fw, UPPER_H, CASSETTE_D), mats.cedarFrame);
      left.position.set(-BAY_W / 2 + fw / 2, UPPER_H / 2, 0);
      const right = new THREE.Mesh(new THREE.BoxGeometry(fw, UPPER_H, CASSETTE_D), mats.cedarFrame);
      right.position.set(BAY_W / 2 - fw / 2, UPPER_H / 2, 0);
      const top = new THREE.Mesh(new THREE.BoxGeometry(innerW, fw, CASSETTE_D), mats.cedarFrame);
      top.position.set(0, UPPER_H - fw / 2, 0);
      const bot = new THREE.Mesh(new THREE.BoxGeometry(innerW, fw, CASSETTE_D), mats.cedarFrame);
      bot.position.set(0, fw / 2, 0);

      const frameInner = new THREE.Mesh(
        new THREE.BoxGeometry(innerW, innerH, 0.036),
        mats.anodized,
      );
      frameInner.position.set(0, UPPER_H / 2, 0);
      const glass = new THREE.Mesh(
        new THREE.BoxGeometry(innerW - 0.05, innerH - 0.05, 0.042),
        mats.clerestoryGlass,
      );
      glass.position.set(0, UPPER_H / 2, 0);
      glass.renderOrder = 2;

      g.add(left, right, top, bot, frameInner, glass);
      return g;
    }

    function clearGroup(grp: THREE.Group) {
      while (grp.children.length > 0) {
        const child = grp.children[0];
        grp.remove(child);
        child.traverse((obj) => {
          if (obj instanceof THREE.Mesh && obj.geometry) {
            obj.geometry.dispose();
          }
        });
      }
    }

    function buildFurnishedInterior(spanW: number, spanD: number, floorY: number) {
      // Timber kitchen island + woven area rug + dining table + lounge sofa + warm pendant
      if (spanW < 3.4 || spanD < 3.0) return;

      // Interior warm plywood floor inlay + woven rug in cutaway zone
      const woodFloor = new THREE.Mesh(
        new THREE.BoxGeometry(spanW - 0.14, 0.03, spanD - 0.14),
        mats.cedarPanel,
      );
      woodFloor.position.set(0, floorY + 0.005, 0);
      interiorLayer.add(woodFloor);

      const rug = new THREE.Mesh(
        new THREE.BoxGeometry(Math.min(3.2, spanW * 0.44), 0.025, Math.min(2.4, spanD * 0.42)),
        mats.interiorCream,
      );
      rug.position.set(-spanW * 0.16, floorY + 0.025, spanD * 0.14);
      interiorLayer.add(rug);

      const island = new THREE.Mesh(
        new THREE.BoxGeometry(Math.min(2.2, spanW * 0.28), 0.9, 0.78),
        mats.cedarFrame,
      );
      island.position.set(-spanW * 0.22, floorY + 0.45, 0.2);
      const counterTop = new THREE.Mesh(
        new THREE.BoxGeometry(Math.min(2.28, spanW * 0.29), 0.06, 0.86),
        mats.interiorCream,
      );
      counterTop.position.set(-spanW * 0.22, floorY + 0.93, 0.2);
      interiorLayer.add(island, counterTop);

      // Dining table
      const tableTop = new THREE.Mesh(
        new THREE.BoxGeometry(1.7, 0.06, 0.92),
        mats.cedarPanel,
      );
      tableTop.position.set(spanW * 0.14, floorY + 0.76, -0.3);
      const legOffsets = [
        [-0.72, -0.36],
        [0.72, -0.36],
        [-0.72, 0.36],
        [0.72, 0.36],
      ];
      legOffsets.forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.74, 0.06), mats.cedarFrame);
        leg.position.set(spanW * 0.14 + lx, floorY + 0.37, -0.3 + lz);
        interiorLayer.add(leg);
      });
      interiorLayer.add(tableTop);

      // Lounge sofa facing veranda
      const sofaBase = new THREE.Mesh(
        new THREE.BoxGeometry(2.1, 0.36, 0.85),
        mats.cedarFrame,
      );
      sofaBase.position.set(spanW * 0.16, floorY + 0.18, spanD * 0.22);
      const sofaCushion = new THREE.Mesh(
        new THREE.BoxGeometry(1.96, 0.18, 0.74),
        mats.interiorCream,
      );
      sofaCushion.position.set(spanW * 0.16, floorY + 0.45, spanD * 0.22);
      const sofaBack = new THREE.Mesh(
        new THREE.BoxGeometry(1.96, 0.42, 0.18),
        mats.interiorCream,
      );
      sofaBack.position.set(spanW * 0.16, floorY + 0.65, spanD * 0.22 - 0.32);
      interiorLayer.add(sofaBase, sofaCushion, sofaBack);

      // Warm pendant lamp fixture
      const pendantCord = new THREE.Mesh(
        new THREE.CylinderGeometry(0.012, 0.012, 0.7, 6),
        mats.anodized,
      );
      pendantCord.position.set(-spanW * 0.22, floorY + 2.3, 0.2);
      const pendantShade = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.26, 0.22, 12),
        mats.interiorWarmLight,
      );
      pendantShade.position.set(-spanW * 0.22, floorY + 1.9, 0.2);
      interiorLayer.add(pendantCord, pendantShade);
    }

    function rebuildHouse() {
      const {
        config: cfg,
        layers: lay,
        placementMode: pMode,
        hillsidePitchDeg: pitch,
        foundationOnly: fOnly,
      } = propsRef.current;

      clearGroup(houseRoot);
      clickableProxies = [];
      hoverHighlightMesh = null;

      foundationLayer = new THREE.Group();
      interiorLayer = new THREE.Group();
      lowerLayer = new THREE.Group();
      upperLayer = new THREE.Group();
      roofLayer = new THREE.Group();
      houseRoot.add(foundationLayer, interiorLayer, lowerLayer, upperLayer, roofLayer);

      // Tilt hillside plane slightly to illustrate hillside pitch (capped so house remains grounded on piers/curb)
      terrainGroup.visible = lay.terrain;
      const pitchRad = pMode === 'hillside' ? THREE.MathUtils.degToRad(Math.min(pitch * 0.32, 9)) : 0;
      hillPlane.rotation.x = -Math.PI / 2 + pitchRad;
      hillPlane.position.y = pMode === 'hillside' ? -0.35 : -0.06;

      const preset = HOUSE_PRESETS[cfg.presetId];
      const baysX = cfg.walls.front.length;
      const baysZ = pMode === 'fence' ? 0 : cfg.walls.right.length;
      const isOpen = Boolean(preset.isOpenRun) || baysZ === 0;
      const isLive = cfg.specSystem === 'jackshill-live';

      const lowerH = (isLive ? 98 : 90) * IN_TO_M;
      const spanW = baysX * BAY_W;
      const spanD = isOpen ? BAY_W * 1.4 : baysZ * BAY_W;
      const baseY = pMode === 'hillside' && pitch >= 14 ? 0.68 : cfg.floorType === 'block-curb' ? 0.36 : 0.26;

      // 1. Foundation, gravel apron, piers & site-mode datum guides
      const gravelApron = new THREE.Mesh(
        new THREE.BoxGeometry(spanW + 3.4, 0.06, spanD + 3.4),
        mats.gravel,
      );
      gravelApron.position.set(0, -0.02, 0);
      foundationLayer.add(gravelApron);

      if (cfg.floorType === 'ply-cassettes' || (pMode === 'hillside' && pitch >= 14) || pMode === 'deck') {
        // Elevated timber deck on reinforced concrete piers (like Guide 6, 7 & 21)
        const deckW = pMode === 'deck' ? spanW + 1.8 : spanW + 0.22;
        const deckD = pMode === 'deck' ? spanD + 1.8 : spanD + 0.22;
        const deck = new THREE.Mesh(
          new THREE.BoxGeometry(deckW, 0.16, deckD),
          mats.cedarPanel,
        );
        deck.position.set(0, baseY - 0.06, pMode === 'deck' ? 0.6 : 0);
        foundationLayer.add(deck);

        const cols = Math.max(2, Math.min(5, baysX));
        const rows = isOpen ? 2 : Math.max(2, Math.min(4, baysZ));
        for (let cx = 0; cx < cols; cx++) {
          for (let cz = 0; cz < rows; cz++) {
            const px = -spanW / 2 + (cx / (cols - 1)) * spanW;
            const pz = -spanD / 2 + (cz / (rows - 1)) * spanD;
            const pierH = baseY + 0.55;
            const pier = new THREE.Mesh(new THREE.BoxGeometry(0.26, pierH, 0.26), mats.slab);
            pier.position.set(px, baseY - 0.12 - pierH / 2, pz);
            foundationLayer.add(pier);
          }
        }
      } else if (cfg.floorType === 'block-curb') {
        const curb = new THREE.Mesh(
          new THREE.BoxGeometry(spanW + 0.36, baseY, spanD + 0.36),
          mats.curb,
        );
        curb.position.set(0, baseY / 2 + 0.02, 0);
        const innerDeck = new THREE.Mesh(
          new THREE.BoxGeometry(spanW - 0.16, 0.04, spanD - 0.16),
          mats.cedarPanel,
        );
        innerDeck.position.set(0, baseY + 0.02, 0);
        foundationLayer.add(curb, innerDeck);
      } else {
        const slab = new THREE.Mesh(
          new THREE.BoxGeometry(spanW + 0.72, baseY, spanD + 0.72),
          mats.slab,
        );
        slab.position.set(0, baseY / 2 + 0.02, 0);
        // Entry concrete steps (matching Guide 8 & 10)
        const step1 = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.14, 0.42), mats.slab);
        step1.position.set(0, 0.07, spanD / 2 + 0.55);
        foundationLayer.add(slab, step1);
      }

      // In Site & Foundation mode, add crisp corner alignment reference pins & axis arrows
      if (fOnly) {
        const pinCorners: [number, number][] = [
          [-spanW / 2, spanD / 2],
          [spanW / 2, spanD / 2],
          [-spanW / 2, -spanD / 2],
          [spanW / 2, -spanD / 2],
        ];
        pinCorners.forEach(([cx, cz]) => {
          const pin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.85, 0.1), mats.steelTube);
          pin.position.set(cx, baseY + 0.44, cz);
          foundationLayer.add(pin);
        });
        const xAxis = new THREE.Mesh(
          new THREE.BoxGeometry(spanW * 0.85, 0.03, 0.06),
          mats.guideAxis,
        );
        xAxis.position.set(0, baseY + 0.08, 0);
        const zAxis = new THREE.Mesh(
          new THREE.BoxGeometry(0.06, 0.03, spanD * 0.85),
          mats.guideAxis,
        );
        zAxis.position.set(0, baseY + 0.08, 0);
        foundationLayer.add(xAxis, zAxis);
      }

      // 2. Interior furnishings (revealed by glazing & Cutaway Plane!)
      if (!isOpen) {
        buildFurnishedInterior(spanW, spanD, baseY + 0.04);
      }

      // 3. Wall Cassettes (+ Cutaway logic: removes front-left 2 bays when cutaway is ON!)
      const zFront = isOpen ? 0 : spanD / 2;
      const zRear = -spanD / 2;
      const xRight = spanW / 2;
      const xLeft = -spanW / 2;

      const addWallRun = (
        side: WallSide,
        bays: WallBayType[],
        placeFn: (i: number, obj: THREE.Object3D, yBase: number) => void,
        includeUpper: boolean,
      ) => {
        bays.forEach((bayType, i) => {
          // Cutaway Plane opens up the front-left corner cleanly to showcase the interior
          if (lay.cutaway && !isOpen) {
            if (side === 'front' && i < Math.min(3, Math.ceil(bays.length * 0.45))) return;
            if (side === 'left' && i < Math.min(3, Math.ceil(bays.length * 0.5))) return;
          }

          const lower = createWallCassette(bayType, lowerH, side, i);
          placeFn(i, lower, baseY + 0.02);
          lowerLayer.add(lower);

          if (cfg.upperRow && includeUpper) {
            const up = createUpperCassette();
            placeFn(i, up, baseY + 0.02 + lowerH);
            upperLayer.add(up);
          }
        });
      };

      addWallRun(
        'front',
        cfg.walls.front,
        (i, obj, y) => {
          obj.position.set(-spanW / 2 + BAY_W * (i + 0.5), y, zFront);
        },
        true,
      );

      if (!isOpen) {
        const perimeterUpper = !(isLive && cfg.presetId === 'base');
        addWallRun(
          'rear',
          cfg.walls.rear,
          (i, obj, y) => {
            obj.position.set(-spanW / 2 + BAY_W * (i + 0.5), y, zRear);
            obj.rotation.y = Math.PI;
          },
          perimeterUpper,
        );
        addWallRun(
          'right',
          cfg.walls.right,
          (i, obj, y) => {
            obj.position.set(xRight, y, spanD / 2 - BAY_W * (i + 0.5));
            obj.rotation.y = Math.PI / 2;
          },
          perimeterUpper,
        );
        addWallRun(
          'left',
          cfg.walls.left,
          (i, obj, y) => {
            obj.position.set(xLeft, y, spanD / 2 - BAY_W * (i + 0.5));
            obj.rotation.y = -Math.PI / 2;
          },
          perimeterUpper,
        );
      }

      // Corner columns (steel tubes only in Live Spec, oiled timber in Locked Timber)
      if (!isOpen) {
        const totalWallH = lowerH + (cfg.upperRow ? UPPER_H : 0);
        const postSize = isLive ? 0.082 : 0.092;
        const postMat = isLive ? mats.steelTube : mats.cedarFrame;
        const corners: [number, number][] = [
          [-spanW / 2 - postSize / 2, spanD / 2 + postSize / 2],
          [spanW / 2 + postSize / 2, spanD / 2 + postSize / 2],
          [-spanW / 2 - postSize / 2, -spanD / 2 - postSize / 2],
          [spanW / 2 + postSize / 2, -spanD / 2 - postSize / 2],
        ];
        corners.forEach(([cx, cz], idx) => {
          if (lay.cutaway && idx === 0) return;
          const post = new THREE.Mesh(new THREE.BoxGeometry(postSize, totalWallH, postSize), postMat);
          post.position.set(cx, baseY + 0.02 + totalWallH / 2, cz);
          lowerLayer.add(post);
        });
      }

      // 4. Roof & Timber Frieze
      if (cfg.roofOn && cfg.presetId !== 'one-piece' && pMode !== 'fence') {
        const wallTopY = baseY + 0.02 + lowerH + (cfg.upperRow ? UPPER_H : 0);
        const friezeH = isLive ? 0.24 : 0.28;
        const overhang = isLive ? 0.34 : 0.2;
        const roofW = spanW + overhang * 2;
        const roofD = spanD + overhang * 2;

        const slopeRad = isLive ? -0.09 : -0.026;
        const roofBaseY = wallTopY + friezeH + 0.12 + (isLive ? 0.18 : 0.04);

        if (lay.cutaway && !isOpen) {
          // Architectural L-section cutaway roof & frieze exposing the front-left interior bays
          const rearD = spanD * 0.46;
          const frontRightW = spanW * 0.54;

          const friezeRear = new THREE.Mesh(
            new THREE.BoxGeometry(spanW + 0.14, friezeH, rearD),
            mats.cedarFrame,
          );
          friezeRear.position.set(0, wallTopY + friezeH / 2, -spanD / 2 + rearD / 2 - 0.07);

          const friezeRight = new THREE.Mesh(
            new THREE.BoxGeometry(frontRightW, friezeH, spanD - rearD + 0.14),
            mats.cedarFrame,
          );
          friezeRight.position.set(
            spanW / 2 - frontRightW / 2 + 0.07,
            wallTopY + friezeH / 2,
            spanD / 2 - (spanD - rearD) / 2,
          );
          roofLayer.add(friezeRear, friezeRight);

          const roofDeck = new THREE.Group();
          const rearRoofD = roofD * 0.48;
          const frontRoofD = roofD - rearRoofD;
          const frontRoofW = roofW * 0.54;

          const timberRear = new THREE.Mesh(
            new THREE.BoxGeometry(roofW, 0.11, rearRoofD),
            mats.cedarFrame,
          );
          timberRear.position.set(0, 0, -roofD / 2 + rearRoofD / 2);
          const zincRear = new THREE.Mesh(
            new THREE.BoxGeometry(roofW + 0.06, 0.045, rearRoofD + 0.04),
            mats.zincRoof,
          );
          zincRear.position.set(0, 0.075, -roofD / 2 + rearRoofD / 2);

          const timberFrontR = new THREE.Mesh(
            new THREE.BoxGeometry(frontRoofW, 0.11, frontRoofD),
            mats.cedarFrame,
          );
          timberFrontR.position.set(
            roofW / 2 - frontRoofW / 2,
            0,
            roofD / 2 - frontRoofD / 2,
          );
          const zincFrontR = new THREE.Mesh(
            new THREE.BoxGeometry(frontRoofW + 0.04, 0.045, frontRoofD + 0.04),
            mats.zincRoof,
          );
          zincFrontR.position.set(
            roofW / 2 - frontRoofW / 2,
            0.075,
            roofD / 2 - frontRoofD / 2,
          );

          roofDeck.add(timberRear, zincRear, timberFrontR, zincFrontR);
          roofDeck.rotation.x = slopeRad;
          roofDeck.position.set(0, roofBaseY, 0);
          roofLayer.add(roofDeck);
        } else {
          const frieze = new THREE.Mesh(
            new THREE.BoxGeometry(spanW + 0.14, friezeH, spanD + 0.14),
            mats.cedarFrame,
          );
          frieze.position.set(0, wallTopY + friezeH / 2, 0);
          roofLayer.add(frieze);

          const roofDeck = new THREE.Group();
          const timberCassettes = new THREE.Mesh(
            new THREE.BoxGeometry(roofW, 0.08, roofD),
            mats.cedarFrame,
          );
          const zincCap = new THREE.Mesh(
            new THREE.BoxGeometry(roofW + 0.08, 0.045, roofD + 0.08),
            mats.zincRoof,
          );
          zincCap.position.y = 0.062;
          roofDeck.add(timberCassettes, zincCap);

          // Exposed 2x6 timber rafter tails running front-to-rear beneath the mono-slope zinc overhang
          const rafterCount = Math.max(5, baysX * 2 + 1);
          for (let r = 0; r < rafterCount; r++) {
            const rx = -roofW / 2 + 0.08 + (r / (rafterCount - 1)) * (roofW - 0.16);
            const rafter = new THREE.Mesh(
              new THREE.BoxGeometry(0.052, 0.15, roofD + 0.18),
              mats.cedarFrame,
            );
            rafter.position.set(rx, -0.095, 0.04);
            roofDeck.add(rafter);
          }

          roofDeck.rotation.x = slopeRad;
          roofDeck.position.set(0, roofBaseY, 0);
          roofLayer.add(roofDeck);
        }

        // Rear 6" PVC gutter & downpipe
        const rearEdgeY = wallTopY + friezeH + 0.05 + Math.sin(slopeRad) * (roofD / 2);
        const gutter = new THREE.Mesh(
          new THREE.BoxGeometry(roofW + 0.04, 0.11, 0.13),
          mats.pvcGutter,
        );
        gutter.position.set(0, rearEdgeY, -roofD / 2 - 0.04);
        roofLayer.add(gutter);

        if (!isOpen) {
          const pipeH = rearEdgeY - 0.08;
          const downpipe = new THREE.Mesh(
            new THREE.CylinderGeometry(0.042, 0.042, pipeH, 8),
            mats.pvcGutter,
          );
          downpipe.position.set(spanW / 2 - 0.15, pipeH / 2 + 0.04, -roofD / 2 - 0.04);
          roofLayer.add(downpipe);
        }
      }

      hoverHighlightMesh = new THREE.Mesh(
        new THREE.BoxGeometry(BAY_W * 1.02, lowerH * 1.02, CASSETTE_D * 1.8),
        mats.hoverOutline,
      );
      hoverHighlightMesh.visible = false;
      houseRoot.add(hoverHighlightMesh);

      applyAssemblyTransform(assemblyT);
      requestRender();
    }

    function setCameraPreset(mode: CameraViewMode) {
      const cfg = propsRef.current.config;
      const baysX = cfg.walls.front.length;
      const baysZ = cfg.walls.right.length;
      const span = Math.max(baysX, baysZ, 2.5) * BAY_W;

      if (mode === 'inside' && baysZ > 0) {
        _camGoal.set(0, 1.8, span * 0.22);
        _targetGoal.set(0, 1.5, -span * 0.35);
      } else if (mode === 'top') {
        _camGoal.set(0.01, Math.max(12, span * 1.75), 0.5);
        _targetGoal.set(0, 0.8, 0);
      } else if (mode === 'iso') {
        const dist = Math.max(10, span * 1.75);
        _camGoal.set(-dist * 0.88, dist * 0.72, dist * 0.88);
        _targetGoal.set(0, 1.1, 0);
      } else {
        const dist = Math.max(7.2, span * 1.38);
        _camGoal.set(-dist * 0.78, Math.max(3.6, span * 0.48), dist * 0.96);
        _targetGoal.set(0, cfg.upperRow ? 1.25 : 0.95, 0);
      }
      animCamActive = true;
      requestRender();
    }

    const raycaster = new THREE.Raycaster();
    let pointerDownPos = { x: 0, y: 0 };
    let lastHoverTime = 0;

    const getIntersectedBay = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      _pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      _pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_pointer, camera);
      const hits = raycaster.intersectObjects(clickableProxies, false);
      return hits.length > 0 ? hits[0].object : null;
    };

    const onPointerDown = (ev: PointerEvent) => {
      pointerDownPos = { x: ev.clientX, y: ev.clientY };
    };

    const onPointerUp = (ev: PointerEvent) => {
      if (Math.hypot(ev.clientX - pointerDownPos.x, ev.clientY - pointerDownPos.y) > 6) return;
      const hit = getIntersectedBay(ev);
      if (hit && hit.userData.side !== undefined) {
        propsRef.current.onClickBay(hit.userData.side as WallSide, hit.userData.index as number);
      }
    };

    const onPointerMove = (ev: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverTime < 60) return;
      lastHoverTime = now;
      const hit = getIntersectedBay(ev);
      if (hit && hoverHighlightMesh && hit.parent) {
        renderer.domElement.style.cursor = 'pointer';
        hoverHighlightMesh.position.copy(hit.parent.position);
        hoverHighlightMesh.position.y += (hit.userData.height as number) / 2;
        hoverHighlightMesh.rotation.copy(hit.parent.rotation);
        hoverHighlightMesh.visible = true;
        requestRender();
      } else if (hoverHighlightMesh && hoverHighlightMesh.visible) {
        renderer.domElement.style.cursor = 'grab';
        hoverHighlightMesh.visible = false;
        requestRender();
      }
    };

    renderer.domElement.style.cursor = 'grab';
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);

    const onResize = () => {
      if (!mountRef.current) return;
      const w = mountRef.current.clientWidth || 960;
      const h = mountRef.current.clientHeight || 580;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(container);

    applySun(propsRef.current.sunPreset);
    rebuildHouse();
    setCameraPreset(propsRef.current.cameraView);
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    setWebglReady(true);

    sceneApiRef.current = {
      rebuildHouse,
      applySun,
      setCameraPreset,
      startAssembly: () => {
        assemblyT = 0.02;
        assemblyActive = true;
        applyAssemblyTransform(assemblyT);
        requestRender();
      },
      requestRender,
    };

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      controls.dispose();
      clearGroup(houseRoot);
      Object.values(mats).forEach((m) => m.dispose());
      cedarPanelTex.dispose();
      cedarFrameTex.dispose();
      zincTex.dispose();
      gravelTex.dispose();
      curbTex.dispose();
      envRT.dispose();
      renderer.dispose();
    };
  }, []);

  useEffect(() => {
    sceneApiRef.current?.rebuildHouse();
  }, [config, layers, placementMode, hillsidePitchDeg, foundationOnly]);

  useEffect(() => {
    sceneApiRef.current?.applySun(sunPreset);
  }, [sunPreset]);

  useEffect(() => {
    sceneApiRef.current?.setCameraPreset(cameraView);
  }, [cameraView, config.presetId]);

  useEffect(() => {
    if (assemblyTrigger > 0) {
      sceneApiRef.current?.startAssembly();
    }
  }, [assemblyTrigger]);

  return (
    <div
      className="relative w-full h-full min-h-[420px] bg-[#EAE6DC] overflow-hidden select-none"
      data-testid="house-viewport-3d"
      data-ready={webglReady ? 'true' : 'false'}
      data-preset={config.presetId}
      data-spec={config.specSystem}
      data-sun={sunPreset}
    >
      <div ref={mountRef} className="w-full h-full" />

      {/* Subtle architectural datum bar top-left (zero backdrop-filter over WebGL) */}
      <div className="pointer-events-none absolute top-3 left-3 z-10 max-w-sm">
        <div className="bg-[#F7F4EE]/95 border border-[#D8D1C4] px-3 py-1.5 text-[#1C1917]">
          <p className="font-mono text-[11px] text-[#57534E] tabular-nums">
            {foundationOnly
              ? `Site & Foundation · ${hillsidePitchDeg}° Slope · St. Andrew`
              : config.specSystem === 'locked-timber'
                ? 'Locked Timber · 50 × 90 × 3½ in · Zero Steel'
                : 'Jack’s Hill Live · 50 × 98 × 3½ in · 3" Corner Tubes'}
          </p>
          <p className="hidden sm:block text-xs text-[#292524] mt-0.5">
            {selectedBayLabel
              ? `Updated ${selectedBayLabel} · click any bay to cycle`
              : 'Drag to orbit · Scroll to zoom · Click any bay to swap'}
          </p>
        </div>
      </div>

      {/* Bottom-left dimensional badge */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-10 hidden sm:flex items-center gap-2">
        <div className="bg-[#1C1917]/90 text-[#F7F4EE] px-2.5 py-1 font-mono text-[11px] tabular-nums">
          {config.walls.front.length} × {config.walls.right.length || 1} Bays
          {' · '}
          {((config.walls.front.length * BAY_WIDTH_IN) / 12).toFixed(1)} ft span
        </div>
        {layers.cutaway && !foundationOnly && (
          <div className="bg-[#173B31] text-[#F7F4EE] px-2.5 py-1 font-mono text-[11px]">
            Cutaway Active
          </div>
        )}
      </div>
    </div>
  );
}
