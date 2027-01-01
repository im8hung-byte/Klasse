import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import {
  BAY_WIDTH_IN,
  computeRoofRows,
  ConfigState,
  FloorBayType,
  getInteriorPartitionSegments,
  normalizeFloorBays,
  normalizeRoofBays,
  normalizeUpperWalls,
  ROOF_PITCH_SLOPE,
  RoofBayType,
  SitePlacementMode,
  SunPresetId,
  UPPER_HEIGHT_IN,
  UpperBayType,
  WallBayType,
  WallSide,
} from '../lib/cassetteMath';
import {
  createArchitecturalConcretePbr,
  createBananaLeafAlphaTexture,
  createCedarFramePbr,
  createCedarPlywoodPbr,
  createCorrugatedZincPbr,
  createHillsideMeadowPbr,
  createLimestoneGravelPbr,
  createPalmBarkPbr,
  createPalmFrondAlphaTexture,
  createRectContactShadowTexture,
  createSeaWaveNormalTexture,
  createSkyDomeTexture,
  createTropicalCanopyClusterAlphaTexture,
  createTropicalTuftAlphaTexture,
} from '../lib/pbrTextures';
import {
  buildDetachedSteelPostGarage,
  DETACHED_GARAGE_GAP_M,
  DETACHED_GARAGE_WIDTH_M,
  getDetachedGarageLayout,
} from '../lib/garageVehicles3D';
import {
  buildPhotographicPanoramaTexture,
  SUN_LIGHTING_RIG,
} from '../lib/realityEnvironment';
import {
  applyWorldSpaceLawnShader,
  ArchitecturalFinishShader,
  getBayWoodTint,
} from '../lib/photorealShaders';
import { loadPhotoBackedCedarPbr, PhotoCedarSet } from '../lib/photorealTextures';
import {
  attemptCreateWebGpuRenderer,
  FallbackReason,
  ProgressiveAssetQueue,
  RenderBackendKind,
} from '../lib/renderEngine';
import {
  downloadGlbFromObject,
  registerActiveGlbExporter,
} from '../lib/glbExport';
import {
  BrowserCaptureTier,
  DeviceQualityProfile,
  DeviceQualityTier,
  registerActiveHighResCapturer,
  renderTiledHighResPng,
  selectDeviceQualityProfile,
} from '../lib/browserHighResCapture';

export type CameraViewMode =
  | 'perspective'
  | 'hero'
  | 'iso'
  | 'top'
  | 'inside'
  | 'front-elev'
  | 'right-elev'
  | 'rear-elev'
  | 'left-elev'
  | 'aerial-nw';

export interface BuilderLayerVisibility {
  lower: boolean;
  clerestory: boolean;
  roof: boolean;
  terrain: boolean;
  interior: boolean;
  cutaway: boolean;
}

interface HouseViewport3DProps {
  config: ConfigState;
  sunPreset: SunPresetId;
  cameraView: CameraViewMode;
  layers: BuilderLayerVisibility;
  placementMode: SitePlacementMode;
  hillsidePitchDeg: number;
  foundationOnly?: boolean;
  onClickBay: (side: WallSide, index: number) => void;
  onClickUpperBay?: (side: WallSide, index: number) => void;
  onClickRoofBay?: (index: number) => void;
  onClickFloorBay?: (index: number) => void;
  selectedBayLabel?: string | null;
  assemblyTrigger?: number;
  explodedFactor?: number;
  zoomFactor?: number;
  resetSignal?: number;
  hideOverlayHud?: boolean;
}

interface HouseMaterialBank {
  cedarPly: THREE.MeshStandardMaterial;
  cedarPlyVariants: THREE.MeshStandardMaterial[];
  cedarDoorLeaf: THREE.MeshStandardMaterial;
  cedarFrame: THREE.MeshStandardMaterial;
  cedarLouver: THREE.MeshStandardMaterial;
  dadoShadow: THREE.MeshBasicMaterial;
  zincRoof: THREE.MeshStandardMaterial;
  zincTrim: THREE.MeshStandardMaterial;
  concrete: THREE.MeshStandardMaterial;
  gravel: THREE.MeshStandardMaterial;
  glass: THREE.MeshPhysicalMaterial;
  anodized: THREE.MeshStandardMaterial;
  stainless: THREE.MeshStandardMaterial;
  louverScreen: THREE.MeshStandardMaterial;
  interiorWarmFloor: THREE.MeshStandardMaterial;
  wovenRug: THREE.MeshStandardMaterial;
  furnitureWood: THREE.MeshStandardMaterial;
  fabricSofa: THREE.MeshStandardMaterial;
  pendantLamp: THREE.MeshStandardMaterial;
  gutterGalv: THREE.MeshStandardMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  rectContactShadow: THREE.MeshBasicMaterial;
  palmBark: THREE.MeshStandardMaterial;
  palmFrondDark: THREE.MeshStandardMaterial;
  palmFrondLight: THREE.MeshStandardMaterial;
  tuftMat: THREE.MeshStandardMaterial;
  canopyMat: THREE.MeshStandardMaterial;
  canopyLeafMat: THREE.MeshStandardMaterial;
  bananaLeafMat: THREE.MeshStandardMaterial;
  boulderMat: THREE.MeshStandardMaterial;
  seaMat: THREE.MeshStandardMaterial;
  rayProxy: THREE.MeshBasicMaterial;
  guideWire: THREE.LineBasicMaterial;
}

const INCH_TO_M = 0.0254;
const BAY_W = BAY_WIDTH_IN * INCH_TO_M; // 1.27m
const CASSETTE_D = 3.5 * INCH_TO_M; // 0.0889m
const UPPER_H = UPPER_HEIGHT_IN * INCH_TO_M; // 0.6604m

function detectSoftwareGl(renderer: THREE.WebGLRenderer): boolean {
  const gl = renderer.getContext();
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const label = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
  return /SwiftShader|Software|llvmpipe|Mesa/i.test(label);
}

/**
 * Evaluates natural Jack's Hill / Blue Mountain ridge elevation around the flat graded house pad.
 */
function sampleHillsideY(
  x: number,
  z: number,
  pitchDeg: number,
  padHalfW: number,
  padHalfD: number,
): number {
  // Flatten the manicured green lawn terrace across both the single-story house AND the 15-ft detached garage on the left
  const minX = -padHalfW - DETACHED_GARAGE_GAP_M - DETACHED_GARAGE_WIDTH_M - 3.2;
  const maxX = padHalfW + 4.0;
  const padDx = x < minX ? minX - x : x > maxX ? x - maxX : 0;
  const padDz = Math.max(0, Math.abs(z - 1.2) - (padHalfD + 5.4));
  const distFromPad = Math.hypot(padDx, padDz);
  if (distFromPad <= 0.01) return 0;

  const smoothFactor = Math.min(1, distFromPad / 8.5);
  const eased = smoothFactor * smoothFactor * (3 - 2 * smoothFactor);
  const slopeRatio = Math.tan((Math.max(5, pitchDeg) * Math.PI) / 180) * 0.44;

  // Drops smoothly downhill toward -Z (revealing Kingston City & Kingston Harbour behind the house!)
  // while gently cradling the lush ridge flank on +Z.
  const directionalSlope = z < 0 ? z * slopeRatio * 0.72 : -z * slopeRatio * 0.24;
  const ridgeUndulation =
    Math.sin(x * 0.085 + 0.4) * 1.25 +
    Math.cos(z * 0.072 - 0.3) * 0.95 +
    Math.sin((x - z) * 0.042) * 1.45 +
    Math.sin(x * 0.24 + z * 0.21) * 0.28;

  return (directionalSlope + ridgeUndulation) * eased;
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
  onClickUpperBay,
  onClickRoofBay,
  onClickFloorBay,
  selectedBayLabel,
  assemblyTrigger = 0,
  explodedFactor = 0,
  zoomFactor = 1,
  resetSignal = 0,
  hideOverlayHud = false,
}: HouseViewport3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const onClickBayRef = useRef(onClickBay);
  onClickBayRef.current = onClickBay;
  const onClickUpperBayRef = useRef(onClickUpperBay);
  onClickUpperBayRef.current = onClickUpperBay;
  const onClickRoofBayRef = useRef(onClickRoofBay);
  onClickRoofBayRef.current = onClickRoofBay;
  const onClickFloorBayRef = useRef(onClickFloorBay);
  onClickFloorBayRef.current = onClickFloorBay;
  const zoomFactorRef = useRef(zoomFactor);
  zoomFactorRef.current = zoomFactor;

  const [assemblyHud, setAssemblyHud] = useState<{
    active: boolean;
    stageIdx: number;
    stageLabel: string;
    progressPct: number;
  }>({ active: false, stageIdx: 0, stageLabel: '', progressPct: 0 });
  const assemblyCancelRef = useRef<(() => void) | null>(null);

  const [renderMeta, setRenderMeta] = useState<{
    backend: RenderBackendKind;
    reason: FallbackReason;
    qualityTier: DeviceQualityTier;
    loadPct: number;
    contextLost: boolean;
    liveFov: number;
  }>({
    backend: 'webgl2',
    reason: 'webgpu-unavailable',
    qualityTier: 'high',
    loadPct: 0,
    contextLost: false,
    liveFov: 39,
  });
  const [engineReady, setEngineReady] = useState(0);

  const sceneRefs = useRef<{
    renderer: {
      domElement: HTMLCanvasElement;
      setPixelRatio: (r: number) => void;
      getPixelRatio?: () => number;
      setSize: (w: number, h: number, updateStyle?: boolean) => void;
      render: (scene: THREE.Scene, camera: THREE.Camera) => void;
      dispose: () => void;
      toneMappingExposure: number;
    };
    activeBackend: RenderBackendKind;
    qualityProfile: DeviceQualityProfile;
    baseFov: number;
    composer: EffectComposer | null;
    bloomPass: UnrealBloomPass | null;
    finishPass: ShaderPass | null;
    pmrem: THREE.PMREMGenerator | null;
    envRT: THREE.WebGLRenderTarget | null;
    photoCedar: PhotoCedarSet | null;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    houseGroup: THREE.Group;
    terrainGroup: THREE.Group;
    skyMesh: THREE.Mesh;
    skyTex: THREE.CanvasTexture;
    sunLight: THREE.DirectionalLight;
    hemiLight: THREE.HemisphereLight;
    rimLight: THREE.DirectionalLight;
    interiorGlow: THREE.PointLight;
    interiorGlow2: THREE.PointLight;
    interiorGlow3: THREE.PointLight;
    interiorSpill: THREE.PointLight;
    bollardGlow: THREE.PointLight;
    clickableMeshes: THREE.Object3D[];
    animatedLayers: { obj: THREE.Object3D; targetY: number; order: number }[];
    disposableMaterials: THREE.Material[];
    disposeGarageMaterials: (() => void) | null;
    setGarageLightingMode: ((preset: SunPresetId) => void) | null;
    cameraGoal: {
      pos: THREE.Vector3;
      target: THREE.Vector3;
      fov: number;
      active: boolean;
    };
    isSoftwareGl: boolean;
    requestRender: () => void;
    materials: HouseMaterialBank;
  } | null>(null);
  const sunPresetRef = useRef<SunPresetId>(sunPreset);
  sunPresetRef.current = sunPreset;

  // Mount Three.js WebGPU primary (with automatic WebGL 2 compatibility fallback),
  // physical sky-derived IBL, normal-mapped PBR materials, progressive asset queue,
  // and coalesced on-demand rendering.
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let disposed = false;
    let teardownScene: (() => void) | null = null;

    const mountWithEngine = (
      webgpuCandidate: unknown | null,
      activeBackend: RenderBackendKind,
      fallbackReason: FallbackReason,
    ) => {
      if (disposed || !container) {
        (webgpuCandidate as { dispose?: () => void } | null)?.dispose?.();
        return;
      }

      const width = container.clientWidth || 840;
      const height = container.clientHeight || 540;
      const isTouchDevice =
        typeof window !== 'undefined' &&
        (window.matchMedia?.('(pointer: coarse)').matches || (navigator.maxTouchPoints ?? 0) > 0);

      const isWebGpu = activeBackend === 'webgpu' && webgpuCandidate !== null;
      const webglRenderer = isWebGpu
        ? null
        : new THREE.WebGLRenderer({
            antialias: true,
            powerPreference: 'high-performance',
            preserveDrawingBuffer: false,
          });
      const isSoftwareGl = webglRenderer ? detectSoftwareGl(webglRenderer) : false;

      const qualityProfile = selectDeviceQualityProfile({
        viewportWidth: width,
        viewportHeight: height,
        devicePixelRatio: typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
        isTouch: isTouchDevice,
        isSoftwareGl,
        backend: activeBackend,
        hardwareConcurrency: typeof navigator !== 'undefined' ? navigator.hardwareConcurrency : undefined,
      });

      setRenderMeta((prev) => ({
        ...prev,
        backend: activeBackend,
        reason: fallbackReason,
        qualityTier: qualityProfile.tier,
        loadPct: 25,
        contextLost: false,
      }));

      const renderer = (isWebGpu ? webgpuCandidate : webglRenderer) as {
        domElement: HTMLCanvasElement;
        setPixelRatio: (r: number) => void;
        getPixelRatio?: () => number;
        setSize: (w: number, h: number, updateStyle?: boolean) => void;
        render: (scene: THREE.Scene, camera: THREE.Camera) => void;
        dispose: () => void;
        toneMapping: number;
        toneMappingExposure: number;
        shadowMap?: { enabled: boolean; type: THREE.ShadowMapType };
        capabilities?: { getMaxAnisotropy?: () => number };
        backend?: { device?: { lost?: Promise<{ reason?: string; message?: string }> } };
      };

      if (webglRenderer) {
        webglRenderer.setPixelRatio(qualityProfile.pixelRatioCap);
        webglRenderer.setSize(width, height);
        webglRenderer.outputColorSpace = THREE.SRGBColorSpace;
        webglRenderer.toneMapping = THREE.ACESFilmicToneMapping;
        webglRenderer.toneMappingExposure = 1.08;
        webglRenderer.shadowMap.enabled = qualityProfile.enableShadows;
        webglRenderer.shadowMap.type = THREE.PCFSoftShadowMap;
      } else {
        renderer.setPixelRatio(qualityProfile.pixelRatioCap);
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.08;
        if (renderer.shadowMap) {
          renderer.shadowMap.enabled = qualityProfile.enableShadows;
          renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        }
      }
      renderer.domElement.style.touchAction = 'none';
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      container.replaceChildren();
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      scene.fog = new THREE.FogExp2(0xd2e3f0, 0.0014);

      // Physical Caribbean sky dome + real sky-derived IBL reflections
      const pmrem = webglRenderer ? new THREE.PMREMGenerator(webglRenderer) : null;
      if (pmrem) {
        pmrem.compileEquirectangularShader();
      }

      const skyTex = createSkyDomeTexture('morning');
      const initialEnvRT = pmrem ? pmrem.fromEquirectangular(skyTex) : null;
      scene.environment = initialEnvRT ? initialEnvRT.texture : skyTex;

      const skyGeo = new THREE.SphereGeometry(220, 48, 32);
    // Invert X so equirectangular panorama reads naturally left-to-right from inside
    // and places u = 0.75 (Kingston Harbour & Blue Mountains) strictly behind the house (-Z).
    skyGeo.scale(-1, 1, 1);
    const skyMat = new THREE.MeshBasicMaterial({
      map: skyTex,
      side: THREE.FrontSide,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });
    const skyMesh = new THREE.Mesh(skyGeo, skyMat);
    scene.add(skyMesh);

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 460);
    camera.position.set(-16.5, 4.9, 17.8);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.075;
    controls.rotateSpeed = 0.88;
    controls.zoomSpeed = 0.95;
    controls.screenSpacePanning = true;
    controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };
    controls.maxPolarAngle = Math.PI / 2 - 0.025;
    controls.minDistance = 2.8;
    controls.maxDistance = 58;
    controls.target.set(0.3, 2.75, 0);
    controls.update();

    // GPU Post-Processing (EffectComposer + subtle architectural bloom + micro-contrast finish + OutputPass)
    let composer: EffectComposer | null = null;
    let bloomPass: UnrealBloomPass | null = null;
    let finishPass: ShaderPass | null = null;
    if (webglRenderer && qualityProfile.enablePostProcessing) {
      composer = new EffectComposer(webglRenderer);
      composer.addPass(new RenderPass(scene, camera));
      bloomPass = new UnrealBloomPass(
        new THREE.Vector2(width, height),
        0.14,
        0.34,
        0.92,
      );
      composer.addPass(bloomPass);
      finishPass = new ShaderPass(ArchitecturalFinishShader);
      finishPass.uniforms.uResolution.value.set(width, height);
      composer.addPass(finishPass);
      composer.addPass(new OutputPass());
    }

    // Physical Outdoor Caribbean Sun & Bounce Rig
    const hemiLight = new THREE.HemisphereLight(0xcde2f7, 0x45583a, 0.72);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xffd296, 3.15);
    sunLight.position.set(-25, 11.5, 18);
    if (qualityProfile.enableShadows && qualityProfile.shadowMapSize > 0) {
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.set(qualityProfile.shadowMapSize, qualityProfile.shadowMapSize);
      sunLight.shadow.camera.near = 2;
      sunLight.shadow.camera.far = 110;
      sunLight.shadow.camera.left = -30;
      sunLight.shadow.camera.right = 24;
      sunLight.shadow.camera.top = 24;
      sunLight.shadow.camera.bottom = -22;
      sunLight.shadow.bias = -0.00022;
      sunLight.shadow.normalBias = 0.016;
      sunLight.shadow.radius = 2.6;
    }
    scene.add(sunLight);

    // Subtle cool Blue Mountain atmospheric rim fill (keeps shadow side rich, never washed out)
    const rimLight = new THREE.DirectionalLight(0x8cb4e0, 0.42);
    rimLight.position.set(18, 14, -18);
    scene.add(rimLight);

    // Warm 2700K Interior Architectural Pendant Lights + threshold & path bollard glow
    const interiorGlow = new THREE.PointLight(0xffae52, 1.85, 20, 1.35);
    interiorGlow.position.set(-2.4, 2.38, 0.25);
    scene.add(interiorGlow);

    const interiorGlow2 = new THREE.PointLight(0xffae52, 1.75, 20, 1.35);
    interiorGlow2.position.set(0.3, 2.38, -0.15);
    scene.add(interiorGlow2);

    const interiorGlow3 = new THREE.PointLight(0xffae52, 1.6, 18, 1.35);
    interiorGlow3.position.set(2.9, 2.38, 0.25);
    scene.add(interiorGlow3);

    const interiorSpill = new THREE.PointLight(0xffa444, 0.65, 18, 1.4);
    interiorSpill.position.set(0.2, 1.75, 5.2);
    scene.add(interiorSpill);

    const bollardGlow = new THREE.PointLight(0xffb45c, 0.4, 14, 1.5);
    bollardGlow.position.set(-7.8, 0.68, 2.2);
    scene.add(bollardGlow);

    // Generate high-res Sobel normal-mapped procedural PBR textures
    const maxAniso = Math.min(
      qualityProfile.maxAnisotropy,
      typeof renderer.capabilities?.getMaxAnisotropy === 'function'
        ? renderer.capabilities.getMaxAnisotropy()
        : qualityProfile.maxAnisotropy,
    );
    const plyPbr = createCedarPlywoodPbr(maxAniso);
    const framePbr = createCedarFramePbr(maxAniso);
    const zincPbr = createCorrugatedZincPbr(maxAniso);
    const concretePbr = createArchitecturalConcretePbr(maxAniso);
    const gravelPbr = createLimestoneGravelPbr(maxAniso);
    const meadowPbr = createHillsideMeadowPbr(maxAniso);
    const palmBarkPbr = createPalmBarkPbr(maxAniso);
    const palmFrondTex = createPalmFrondAlphaTexture(maxAniso);
    const canopyLeafTex = createTropicalCanopyClusterAlphaTexture(maxAniso);
    const bananaLeafTex = createBananaLeafAlphaTexture(maxAniso);
    const tuftTex = createTropicalTuftAlphaTexture(maxAniso);
    const seaWaveNormal = createSeaWaveNormalTexture(maxAniso);
    const rectShadowAsset = createRectContactShadowTexture();

    // Soft rectangular-feathered contact ambient occlusion shadow beneath slab curb
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 256;
    shadowCanvas.height = 256;
    const sCtx = shadowCanvas.getContext('2d')!;
    const sGrad = sCtx.createRadialGradient(128, 128, 30, 128, 128, 124);
    sGrad.addColorStop(0, 'rgba(14, 15, 16, 0.52)');
    sGrad.addColorStop(0.62, 'rgba(14, 15, 16, 0.24)');
    sGrad.addColorStop(1, 'rgba(14, 15, 16, 0)');
    sCtx.fillStyle = sGrad;
    sCtx.fillRect(0, 0, 256, 256);
    const shadowTex = new THREE.CanvasTexture(shadowCanvas);

    const cedarBaseTint = [0xd8b896, 0xe2c4a2, 0xcfae8c, 0xead0b0, 0xd4b290];
    const cedarPlyBase = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: plyPbr.map,
      normalMap: plyPbr.normalMap,
      normalScale: new THREE.Vector2(1.18, 1.18),
      roughnessMap: plyPbr.roughnessMap,
      roughness: 0.48,
      metalness: 0.02,
      envMapIntensity: 0.72,
    });
    const cedarPlyVariants = cedarBaseTint.map(
      (hex) =>
        new THREE.MeshStandardMaterial({
          color: hex,
          map: plyPbr.map,
          normalMap: plyPbr.normalMap,
          normalScale: new THREE.Vector2(1.18, 1.18),
          roughnessMap: plyPbr.roughnessMap,
          roughness: 0.48,
          metalness: 0.02,
          envMapIntensity: 0.72,
        }),
    );

    const materials: HouseMaterialBank = {
      cedarPly: cedarPlyBase,
      cedarPlyVariants,
      // Warm honey-amber solid entry door leaf matching the front hero photo
      cedarDoorLeaf: new THREE.MeshStandardMaterial({
        color: 0xdcb890,
        map: plyPbr.map,
        normalMap: plyPbr.normalMap,
        normalScale: new THREE.Vector2(0.88, 0.88),
        roughnessMap: plyPbr.roughnessMap,
        roughness: 0.48,
        metalness: 0.02,
        envMapIntensity: 0.62,
      }),
      cedarFrame: new THREE.MeshStandardMaterial({
        color: 0xc99666,
        map: framePbr.map,
        normalMap: framePbr.normalMap,
        normalScale: new THREE.Vector2(1.26, 1.26),
        roughnessMap: framePbr.roughnessMap,
        roughness: 0.54,
        metalness: 0.02,
        envMapIntensity: 0.58,
      }),
      // Rich warm golden-terracotta louver slats matching Overview hero photograph
      cedarLouver: new THREE.MeshStandardMaterial({
        color: 0xdca874,
        map: framePbr.map,
        normalMap: framePbr.normalMap,
        normalScale: new THREE.Vector2(1.08, 1.08),
        roughness: 0.5,
        metalness: 0.02,
        envMapIntensity: 0.6,
      }),
      dadoShadow: new THREE.MeshBasicMaterial({
        color: 0x1a0c04,
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
      }),
      // Architectural metallic galvalume/zinc corrugated roof reflecting real sky & Blue Mountains
      zincRoof: new THREE.MeshStandardMaterial({
        color: 0xaab4be,
        map: zincPbr.map,
        normalMap: zincPbr.normalMap,
        normalScale: new THREE.Vector2(2.25, 2.25),
        roughnessMap: zincPbr.roughnessMap,
        roughness: 0.28,
        metalness: 0.82,
        envMapIntensity: 1.45,
      }),
      zincTrim: new THREE.MeshStandardMaterial({
        color: 0x909aa4,
        roughness: 0.24,
        metalness: 0.86,
        envMapIntensity: 1.35,
      }),
      concrete: new THREE.MeshStandardMaterial({
        color: 0xd8d2c8,
        map: concretePbr.map,
        normalMap: concretePbr.normalMap,
        normalScale: new THREE.Vector2(1.18, 1.18),
        roughnessMap: concretePbr.roughnessMap,
        roughness: 0.9,
        metalness: 0.02,
        envMapIntensity: 0.38,
      }),
      gravel: new THREE.MeshStandardMaterial({
        color: 0xd4cbc0,
        map: gravelPbr.map,
        normalMap: gravelPbr.normalMap,
        normalScale: new THREE.Vector2(1.85, 1.85),
        roughness: 0.96,
        metalness: 0.0,
        envMapIntensity: 0.28,
      }),
      // Deep dark architectural Fresnel glazing revealing warm shaded interiors & reflecting real sky
      glass: new THREE.MeshPhysicalMaterial({
        color: 0x0b161e,
        roughness: 0.03,
        metalness: 0.2,
        opacity: 0.42,
        transparent: true,
        ior: 1.52,
        reflectivity: 0.98,
        clearcoat: 1.0,
        clearcoatRoughness: 0.02,
        envMapIntensity: 2.2,
        depthWrite: false,
      }),
      anodized: new THREE.MeshStandardMaterial({
        color: 0x161513,
        roughness: 0.36,
        metalness: 0.68,
        envMapIntensity: 0.95,
      }),
      stainless: new THREE.MeshStandardMaterial({
        color: 0xd2d6da,
        roughness: 0.24,
        metalness: 0.88,
        envMapIntensity: 1.3,
      }),
      // Dark interior backing behind horizontal cedar louvers so bays read solid & architectural
      louverScreen: new THREE.MeshStandardMaterial({
        color: 0x1b120a,
        roughness: 0.92,
        metalness: 0.05,
        transparent: true,
        opacity: 0.82,
      }),
      interiorWarmFloor: new THREE.MeshStandardMaterial({
        color: 0xc6c0b6,
        map: concretePbr.map,
        normalMap: concretePbr.normalMap,
        normalScale: new THREE.Vector2(0.3, 0.3),
        roughness: 0.42,
        metalness: 0.04,
        envMapIntensity: 0.75,
      }),
      wovenRug: new THREE.MeshStandardMaterial({
        color: 0xd8cbb6,
        roughness: 0.96,
        metalness: 0.0,
      }),
      furnitureWood: new THREE.MeshStandardMaterial({
        color: 0xaa7340,
        map: framePbr.map,
        roughness: 0.52,
        metalness: 0.03,
      }),
      fabricSofa: new THREE.MeshStandardMaterial({
        color: 0x9b9080,
        roughness: 0.94,
        metalness: 0.0,
      }),
      pendantLamp: new THREE.MeshStandardMaterial({
        color: 0xfff0d4,
        emissive: 0xffb357,
        emissiveIntensity: 1.35,
        roughness: 0.35,
      }),
      gutterGalv: new THREE.MeshStandardMaterial({
        color: 0x7b838b,
        roughness: 0.36,
        metalness: 0.58,
        envMapIntensity: 1.1,
      }),
      contactShadow: new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
      }),
      rectContactShadow: new THREE.MeshBasicMaterial({
        map: rectShadowAsset.map,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      }),
      palmBark: new THREE.MeshStandardMaterial({
        color: 0xd4c8b6,
        map: palmBarkPbr.map,
        normalMap: palmBarkPbr.normalMap,
        normalScale: new THREE.Vector2(1.1, 1.1),
        roughness: 0.9,
      }),
      palmFrondDark: new THREE.MeshStandardMaterial({
        color: 0xe6f0d6,
        emissive: 0x3b5820,
        emissiveIntensity: 0.28,
        map: palmFrondTex.map,
        alphaTest: 0.42,
        roughness: 0.7,
        metalness: 0.0,
        side: THREE.DoubleSide,
      }),
      palmFrondLight: new THREE.MeshStandardMaterial({
        color: 0xf7fde8,
        emissive: 0x4f7228,
        emissiveIntensity: 0.34,
        map: palmFrondTex.map,
        alphaTest: 0.42,
        roughness: 0.64,
        metalness: 0.0,
        side: THREE.DoubleSide,
      }),
      tuftMat: new THREE.MeshStandardMaterial({
        color: 0xeef5de,
        emissive: 0x3c5822,
        emissiveIntensity: 0.28,
        map: tuftTex.map,
        alphaTest: 0.38,
        roughness: 0.78,
        side: THREE.DoubleSide,
      }),
      canopyMat: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: meadowPbr.map,
        normalMap: meadowPbr.normalMap,
        normalScale: new THREE.Vector2(0.8, 0.8),
        roughness: 0.84,
        metalness: 0.0,
      }),
      canopyLeafMat: new THREE.MeshStandardMaterial({
        color: 0xf0f6e2,
        emissive: 0x36521e,
        emissiveIntensity: 0.24,
        map: canopyLeafTex.map,
        alphaTest: 0.4,
        roughness: 0.74,
        metalness: 0.0,
        side: THREE.DoubleSide,
      }),
      bananaLeafMat: new THREE.MeshStandardMaterial({
        color: 0xf4fae6,
        emissive: 0x426424,
        emissiveIntensity: 0.26,
        map: bananaLeafTex.map,
        alphaTest: 0.38,
        roughness: 0.58,
        metalness: 0.01,
        side: THREE.DoubleSide,
      }),
      boulderMat: new THREE.MeshStandardMaterial({
        color: 0x99958b,
        map: concretePbr.map,
        normalMap: concretePbr.normalMap,
        normalScale: new THREE.Vector2(1.25, 1.25),
        roughness: 0.94,
      }),
      seaMat: new THREE.MeshStandardMaterial({
        color: 0x5c96b4,
        normalMap: seaWaveNormal.map,
        normalScale: new THREE.Vector2(0.55, 0.55),
        roughness: 0.24,
        metalness: 0.36,
        envMapIntensity: 1.35,
      }),
      rayProxy: new THREE.MeshBasicMaterial({ visible: false }),
      guideWire: new THREE.LineBasicMaterial({
        color: 0x1b4332,
        transparent: true,
        opacity: 0.55,
      }),
    };

    const terrainGroup = new THREE.Group();
    const houseGroup = new THREE.Group();
    scene.add(terrainGroup);
    scene.add(houseGroup);

    let needsRender = true;
    let rafId = 0;
    let timerId = 0;
    let isContextLost = false;

    const drawOnce = () => {
      if (isContextLost) return;
      if (composer && qualityProfile.enablePostProcessing) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }
    };

    const requestRender = () => {
      if (isContextLost) return;
      needsRender = true;
      if (!rafId && !timerId && !disposed) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    const renderFrame = () => {
      rafId = 0;
      if (disposed) return;

      let cameraGliding = false;
      const goal = sceneRefs.current?.cameraGoal;
      if (goal?.active) {
        const lerpAlpha = isSoftwareGl ? 1.0 : 0.16;
        camera.position.lerp(goal.pos, lerpAlpha);
        controls.target.lerp(goal.target, lerpAlpha);
        if (Math.abs(camera.fov - goal.fov) > 0.05) {
          camera.fov = THREE.MathUtils.lerp(camera.fov, goal.fov, lerpAlpha);
          camera.updateProjectionMatrix();
        }
        const remaining =
          camera.position.distanceTo(goal.pos) +
          controls.target.distanceTo(goal.target);
        if (remaining < 0.04 || lerpAlpha >= 1.0) {
          camera.position.copy(goal.pos);
          controls.target.copy(goal.target);
          camera.fov = goal.fov;
          camera.updateProjectionMatrix();
          goal.active = false;
        } else {
          cameraGliding = true;
        }
        needsRender = true;
      }

      const dampingMoving = controls.update();
      if (needsRender || dampingMoving || cameraGliding) {
        drawOnce();
        needsRender = false;
      }

      if (dampingMoving || cameraGliding) {
        if (isSoftwareGl) {
          timerId = window.setTimeout(() => {
            timerId = 0;
            if (!disposed) rafId = requestAnimationFrame(renderFrame);
          }, 48);
        } else {
          rafId = requestAnimationFrame(renderFrame);
        }
      }
    };

    const handleControlStart = () => {
      if (sceneRefs.current?.cameraGoal.active) {
        sceneRefs.current.cameraGoal.active = false;
      }
    };
    controls.addEventListener('start', handleControlStart);
    controls.addEventListener('change', requestRender);

    // Raycast bay-swap click without interfering with orbit drag
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downPos = { x: 0, y: 0 };

    const handlePointerDown = (e: PointerEvent) => {
      downPos = { x: e.clientX, y: e.clientY };
    };

    const handlePointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
      if (dist > 6 || !sceneRefs.current) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      const hits = raycaster.intersectObjects(sceneRefs.current.clickableMeshes, false);
      if (hits.length > 0) {
        const meta = hits[0].object.userData as {
          kind?: 'lower' | 'upper' | 'roof' | 'floor';
          side?: WallSide;
          index?: number;
        };
        if (meta.kind === 'upper' && meta.side && typeof meta.index === 'number') {
          onClickUpperBayRef.current?.(meta.side, meta.index);
        } else if (meta.kind === 'roof' && typeof meta.index === 'number') {
          onClickRoofBayRef.current?.(meta.index);
        } else if (meta.kind === 'floor' && typeof meta.index === 'number') {
          onClickFloorBayRef.current?.(meta.index);
        } else if (meta.side && typeof meta.index === 'number') {
          onClickBayRef.current(meta.side, meta.index);
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    // WebGL 2 context-loss & automatic restoration recovery
    const handleContextLost = (e: Event) => {
      e.preventDefault();
      isContextLost = true;
      cancelAnimationFrame(rafId);
      rafId = 0;
      setRenderMeta((prev) => ({ ...prev, contextLost: true }));
    };
    const handleContextRestored = () => {
      isContextLost = false;
      setRenderMeta((prev) => ({ ...prev, contextLost: false }));
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost, false);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored, false);

    // WebGPU device-loss recovery: cleanly fall back to WebGL 2 without crashing the session
    const webgpuLostPromise = isWebGpu ? renderer.backend?.device?.lost : undefined;
    if (webgpuLostPromise && typeof webgpuLostPromise.then === 'function') {
      void webgpuLostPromise.then((info) => {
        if (disposed || info?.reason === 'destroyed') return;
        teardownScene?.();
        teardownScene = null;
        if (!disposed) {
          mountWithEngine(null, 'webgl2', 'webgpu-init-failed');
        }
      });
    }

    // Keyboard 3D orbit & dolly navigation (Arrow keys / WASD) when viewport or canvas is focused
    const handleKeyOrbit = (e: KeyboardEvent) => {
      const targetEl = e.target as HTMLElement | null;
      if (
        targetEl &&
        (targetEl.tagName === 'INPUT' ||
          targetEl.tagName === 'TEXTAREA' ||
          targetEl.tagName === 'SELECT')
      ) {
        return;
      }
      const key = e.key;
      const isArrowOrWasd =
        key === 'ArrowLeft' ||
        key === 'ArrowRight' ||
        key === 'ArrowUp' ||
        key === 'ArrowDown' ||
        key === 'a' ||
        key === 'A' ||
        key === 'd' ||
        key === 'D' ||
        key === 'w' ||
        key === 'W' ||
        key === 's' ||
        key === 'S';
      if (!isArrowOrWasd) return;

      e.preventDefault();
      if (sceneRefs.current?.cameraGoal.active) {
        sceneRefs.current.cameraGoal.active = false;
      }
      const offset = camera.position.clone().sub(controls.target);
      const spherical = new THREE.Spherical().setFromVector3(offset);
      const yawStep = 0.14;
      const pitchStep = 0.08;
      if (key === 'ArrowLeft' || key === 'a' || key === 'A') spherical.theta -= yawStep;
      if (key === 'ArrowRight' || key === 'd' || key === 'D') spherical.theta += yawStep;
      if (key === 'ArrowUp' || key === 'w' || key === 'W') {
        spherical.phi = Math.max(0.18, spherical.phi - pitchStep);
      }
      if (key === 'ArrowDown' || key === 's' || key === 'S') {
        spherical.phi = Math.min(Math.PI / 2 - 0.04, spherical.phi + pitchStep);
      }
      offset.setFromSpherical(spherical);
      camera.position.copy(controls.target).add(offset);
      controls.update();
      requestRender();
    };
    container.addEventListener('keydown', handleKeyOrbit);

    const resizeObserver = new ResizeObserver(() => {
      if (!container || disposed) return;
      const w = container.clientWidth || 840;
      const h = container.clientHeight || 540;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (composer) {
        composer.setSize(w, h);
      }
      if (bloomPass) {
        bloomPass.resolution.set(w, h);
      }
      if (finishPass) {
        finishPass.uniforms.uResolution.value.set(w, h);
      }
      requestRender();
    });
    resizeObserver.observe(container);

    sceneRefs.current = {
      renderer,
      activeBackend,
      qualityProfile,
      baseFov: 39,
      composer,
      bloomPass,
      finishPass,
      pmrem,
      envRT: initialEnvRT,
      photoCedar: null,
      scene,
      camera,
      controls,
      houseGroup,
      terrainGroup,
      skyMesh,
      skyTex,
      sunLight,
      hemiLight,
      rimLight,
      interiorGlow,
      interiorGlow2,
      interiorGlow3,
      interiorSpill,
      bollardGlow,
      clickableMeshes: [],
      animatedLayers: [],
      disposableMaterials: [],
      disposeGarageMaterials: null,
      setGarageLightingMode: null,
      cameraGoal: {
        pos: camera.position.clone(),
        target: controls.target.clone(),
        fov: camera.fov,
        active: false,
      },
      isSoftwareGl,
      requestRender,
      materials,
    };
    setEngineReady((n) => n + 1);

    // Progressive asset queue: upgrade cedar PBR maps & register live GLB + browser-native 4K/8K PNG exporters
    registerActiveGlbExporter((filename) => downloadGlbFromObject(houseGroup, filename));
    registerActiveHighResCapturer(
      (tier: BrowserCaptureTier, filename: string, onProgress?: (pct: number, idx: number, total: number) => void) =>
        renderTiledHighResPng({
          renderer,
          scene,
          camera,
          tier,
          filename,
          maxTileEdge: qualityProfile.maxCaptureTileEdge,
          maxCanvasPixels: isTouchDevice && width < 760 ? 16_777_216 : 67_108_864,
          onProgress,
          onRestoreRender: () => {
            const cw = container.clientWidth || width;
            const ch = container.clientHeight || height;
            if (composer) composer.setSize(cw, ch);
            if (bloomPass) bloomPass.resolution.set(cw, ch);
            if (finishPass) finishPass.uniforms.uResolution.value.set(cw, ch);
            requestRender();
          },
        }),
    );
    const assetQueue = new ProgressiveAssetQueue();
    assetQueue.enqueue({
      id: 'cedar-photo-pbr',
      priority: 'pbr',
      run: async () => {
        const photoSet = await loadPhotoBackedCedarPbr(maxAniso);
        if (disposed || !sceneRefs.current) {
          photoSet.dispose();
          return;
        }
        sceneRefs.current.photoCedar = photoSet;
        const plyTargets = [materials.cedarPly, ...materials.cedarPlyVariants, materials.cedarDoorLeaf];
        const variantHexes = [0xecd0b0, 0xe2c098, 0xf2d8b8, 0xdcb488, 0xefd2b2, 0xe0bc92];
        plyTargets.forEach((mat, i) => {
          mat.map = photoSet.plyMap;
          mat.normalMap = photoSet.plyNormal;
          mat.roughnessMap = photoSet.plyRoughness;
          if (i < variantHexes.length) {
            mat.color.setHex(i === plyTargets.length - 1 ? 0xf2d8b6 : variantHexes[i]);
          }
          mat.needsUpdate = true;
        });
        materials.cedarDoorLeaf.color.setHex(0xf4dab8);
        materials.cedarDoorLeaf.needsUpdate = true;

        materials.cedarFrame.map = photoSet.frameMap;
        materials.cedarFrame.normalMap = photoSet.frameNormal;
        materials.cedarFrame.color.setHex(0xe2b88a);
        materials.cedarFrame.needsUpdate = true;

        materials.cedarLouver.map = photoSet.frameMap;
        materials.cedarLouver.normalMap = photoSet.frameNormal;
        materials.cedarLouver.color.setHex(0xeec492);
        materials.cedarLouver.needsUpdate = true;
        requestRender();
      },
    });
    void assetQueue.runAll(
      (pct) => {
        if (!disposed) {
          setRenderMeta((prev) => ({ ...prev, loadPct: Math.max(prev.loadPct, 25 + Math.round(pct * 0.75)) }));
        }
      },
      () => disposed,
    );

    requestRender();

    teardownScene = () => {
      registerActiveGlbExporter(null);
      registerActiveHighResCapturer(null);
      assemblyCancelRef.current?.();
      cancelAnimationFrame(rafId);
      clearTimeout(timerId);
      resizeObserver.disconnect();
      container.removeEventListener('keydown', handleKeyOrbit);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      controls.dispose();
      composer?.dispose();
      sceneRefs.current?.disposableMaterials.forEach((m) => m.dispose());
      sceneRefs.current?.disposeGarageMaterials?.();
      sceneRefs.current?.envRT?.dispose();
      sceneRefs.current?.photoCedar?.dispose();
      pmrem?.dispose();
      skyGeo.dispose();
      skyMat.dispose();
      sceneRefs.current?.skyTex.dispose();
      plyPbr.dispose();
      framePbr.dispose();
      zincPbr.dispose();
      concretePbr.dispose();
      gravelPbr.dispose();
      meadowPbr.dispose();
      palmBarkPbr.dispose();
      palmFrondTex.dispose();
      canopyLeafTex.dispose();
      bananaLeafTex.dispose();
      tuftTex.dispose();
      seaWaveNormal.dispose();
      rectShadowAsset.dispose();
      shadowTex.dispose();
      Object.values(materials).forEach((m) => {
        if (Array.isArray(m)) {
          m.forEach((entry) => entry.dispose());
        } else {
          m.dispose();
        }
      });
      renderer.dispose();
      sceneRefs.current = null;
    };
    }; // end mountWithEngine

    void attemptCreateWebGpuRenderer({
      width: container.clientWidth || 840,
      height: container.clientHeight || 540,
      pixelRatio: Math.min(window.devicePixelRatio, 2),
    })
      .then((res) => {
        if (disposed) {
          (res.renderer as { dispose?: () => void } | null)?.dispose?.();
          return;
        }
        if (res.renderer) {
          mountWithEngine(res.renderer, 'webgpu', res.reason);
        } else {
          mountWithEngine(null, 'webgl2', res.reason);
        }
      })
      .catch(() => {
        if (!disposed) {
          mountWithEngine(null, 'webgl2', 'webgpu-init-failed');
        }
      });

    return () => {
      disposed = true;
      teardownScene?.();
    };
  }, []);

  // Update Physical Sky + Real Photographic 360° Jamaican Panorama, PMREM IBL, Fog, Sun & Interior Glow
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    let cancelled = false;

    const p = SUN_LIGHTING_RIG[sunPreset];
    const applySkyTexture = (tex: THREE.CanvasTexture) => {
      const skyMat = refs.skyMesh.material as THREE.MeshBasicMaterial;
      refs.skyTex.dispose();
      refs.skyTex = tex;
      skyMat.map = tex;
      skyMat.needsUpdate = true;
      const nextEnv = refs.pmrem ? refs.pmrem.fromEquirectangular(tex) : null;
      refs.envRT?.dispose();
      refs.envRT = nextEnv;
      refs.scene.environment = nextEnv ? nextEnv.texture : tex;
      refs.requestRender();
    };

    // Instant procedural frame while the high-res real Jamaican horizon photographs decode
    applySkyTexture(createSkyDomeTexture(sunPreset));

    // Seamlessly upgrade sky + PMREM reflections to real Kingston Harbour & Blue Mountain photography
    buildPhotographicPanoramaTexture(sunPreset)
      .then((photoTex) => {
        if (cancelled) {
          photoTex.dispose();
          return;
        }
        applySkyTexture(photoTex);
      })
      .catch(() => {
        // Keep procedural Caribbean sky cleanly on error
      });

    refs.scene.fog = new THREE.FogExp2(p.fog, p.fogDensity);
    refs.sunLight.position.set(...p.sunPos);
    refs.sunLight.color.setHex(p.sunColor);
    refs.sunLight.intensity = p.sunInt;
    refs.hemiLight.color.setHex(p.hemiSky);
    refs.hemiLight.groundColor.setHex(p.hemiGround);
    refs.hemiLight.intensity = p.hemiInt;
    refs.rimLight.color.setHex(p.rimColor);
    refs.rimLight.intensity = p.rimInt;
    refs.interiorGlow.intensity = p.interiorInt;
    refs.interiorGlow2.intensity = p.interiorInt * 0.96;
    refs.interiorGlow3.intensity = p.interiorInt * 0.96;
    refs.interiorSpill.intensity = sunPreset === 'dusk' ? 0.85 : sunPreset === 'golden' ? 0.45 : 0.08;
    refs.bollardGlow.intensity = sunPreset === 'dusk' ? 4.4 : sunPreset === 'golden' ? 1.4 : 0.0;
    refs.materials.pendantLamp.emissiveIntensity = p.pendantEmissive;
    const isDusk = sunPreset === 'dusk';
    const isGolden = sunPreset === 'golden';
    const foliageFill = isDusk ? 0.04 : isGolden ? 0.1 : 0.12;
    refs.materials.palmFrondDark.emissiveIntensity = foliageFill;
    refs.materials.palmFrondLight.emissiveIntensity = foliageFill * 1.15;
    refs.materials.tuftMat.emissiveIntensity = foliageFill;
    refs.materials.canopyLeafMat.emissiveIntensity = foliageFill * 0.85;
    refs.materials.bananaLeafMat.emissiveIntensity = foliageFill * 0.9;
    refs.materials.interiorWarmFloor.emissive.setHex(0xffa94d);
    refs.materials.interiorWarmFloor.emissiveIntensity = isDusk ? 0.42 : isGolden ? 0.08 : 0.0;
    refs.materials.fabricSofa.emissive.setHex(0xffb562);
    refs.materials.fabricSofa.emissiveIntensity = isDusk ? 0.28 : isGolden ? 0.06 : 0.0;
    refs.materials.wovenRug.emissive.setHex(0xffb058);
    refs.materials.wovenRug.emissiveIntensity = isDusk ? 0.24 : isGolden ? 0.04 : 0.0;
    refs.materials.cedarPly.emissive.setHex(0xff9b38);
    refs.materials.cedarPly.emissiveIntensity = isDusk ? 0.035 : 0.0;
    refs.materials.cedarDoorLeaf.color.setHex(isDusk ? 0xc09e7c : 0xdcb890);
    refs.materials.zincRoof.metalness = isDusk ? 0.24 : 0.82;
    refs.materials.zincRoof.envMapIntensity = isDusk ? 0.16 : isGolden ? 1.3 : 1.45;
    refs.materials.zincRoof.roughness = isDusk ? 0.68 : 0.28;
    refs.materials.zincRoof.color.setHex(isDusk ? 0x807c77 : 0xaab4be);
    refs.materials.zincTrim.metalness = isDusk ? 0.28 : 0.86;
    refs.materials.zincTrim.envMapIntensity = isDusk ? 0.2 : 1.35;
    refs.materials.zincTrim.color.setHex(isDusk ? 0x76726e : 0x909aa4);
    refs.setGarageLightingMode?.(sunPreset);
    if (refs.bloomPass) {
      refs.bloomPass.strength = p.bloomStrength;
    }
    refs.renderer.toneMappingExposure = p.exposure;
    refs.requestRender();

    return () => {
      cancelled = true;
    };
  }, [sunPreset, engineReady]);

  // Full 360° orbit rotation, zoom, and pan enabled across all configurations including Mini 4×3.
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    refs.controls.enableRotate = true;
    refs.controls.enableZoom = true;
    refs.controls.enablePan = true;
    refs.requestRender();
  }, [config.presetId, engineReady]);

  // Architectural Camera Presets (wide pulled-back framing of single-story house + 15-ft detached garage + lush lawn)
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    const isOnePiece = config.presetId === 'one-piece';
    const baysX = isOnePiece ? 1 : Math.max(1, config.walls.front.length);
    const baysZ = isOnePiece ? 0 : config.walls.right.length;
    const lowerH = (config.specSystem === 'locked-timber' ? 90 : 98) * INCH_TO_M;
    const widthM = baysX * BAY_W;
    const depthM = isOnePiece ? CASSETTE_D : Math.max(1, baysZ || 1) * BAY_W;
    const hasDetachedGarage = !isOnePiece && baysZ > 0 && baysX >= 4;
    const gFitLayout = hasDetachedGarage ? getDetachedGarageLayout(widthM, depthM) : null;
    const minBoundX = gFitLayout ? gFitLayout.centerX - gFitLayout.padW / 2 - 1.15 : -widthM / 2 - 0.8;
    const maxBoundX = widthM / 2 + 0.95;
    const compoundSpan = maxBoundX - minBoundX;
    const centerShiftX = (minBoundX + maxBoundX) / 2;
    const aspect = Math.max(1.0, refs.camera.aspect || 1.46);
    const computeHorizontalFitDist = (fovDeg: number, marginScale: number) => {
      const hTan = Math.tan(THREE.MathUtils.degToRad(fovDeg * 0.5)) * aspect;
      return Math.max(10.5, (compoundSpan * 0.5 * marginScale) / hTan);
    };
    const baseY = isOnePiece ? 0 : config.floorType === 'ply-cassettes' ? 0.48 : 0.26;
    const targetMidY = isOnePiece ? lowerH * 0.5 : foundationOnly ? 0.65 : 1.55;

    let targetFov = 38;
    const goalPos = new THREE.Vector3();
    const goalTarget = new THREE.Vector3();

    if (isOnePiece) {
      targetFov = 36;
      goalPos.set(1.15, lowerH * 0.58, 4.35);
      goalTarget.set(0, lowerH * 0.48, 0);
    } else if (cameraView === 'hero') {
      // Eye-level straight-on Photo Match keeping BOTH full garage left roof eave & house right eave cleanly inside frame
      targetFov = 36;
      const fitZ = computeHorizontalFitDist(targetFov, 1.07);
      goalPos.set(centerShiftX, 2.45, Math.max(depthM * 0.5 + 7.5, fitZ + depthM * 0.14));
      goalTarget.set(centerShiftX, targetMidY + 0.16, 0.0);
    } else if (cameraView === 'perspective') {
      targetFov = 37;
      const fitZ = computeHorizontalFitDist(targetFov, 1.08);
      goalPos.set(centerShiftX + compoundSpan * 0.38, foundationOnly ? 6.8 : 3.45, fitZ * 0.94);
      goalTarget.set(centerShiftX, targetMidY - 0.02, 0.15);
    } else if (cameraView === 'iso') {
      targetFov = 35;
      goalPos.set(centerShiftX + compoundSpan * 0.85, compoundSpan * 0.68, compoundSpan * 0.92);
      goalTarget.set(centerShiftX, targetMidY * 0.85, 0);
    } else if (cameraView === 'top') {
      targetFov = 37;
      goalPos.set(centerShiftX, compoundSpan * 1.38, 0.01);
      goalTarget.set(centerShiftX, baseY * 0.5, 0);
    } else if (cameraView === 'inside') {
      targetFov = 48;
      goalPos.set(-widthM * 0.24, baseY + 1.54, depthM * 0.22);
      goalTarget.set(widthM * 0.22, baseY + 1.44, -depthM * 0.22);
    } else if (cameraView === 'front-elev') {
      targetFov = 42;
      const dist = Math.max(7.8, widthM * 1.1);
      goalPos.set(0, targetMidY + 0.85, depthM * 0.5 + dist);
      goalTarget.set(0, targetMidY + 0.08, 0);
    } else if (cameraView === 'rear-elev') {
      targetFov = 42;
      const fitZ = computeHorizontalFitDist(targetFov, 1.16);
      goalPos.set(centerShiftX, 4.1, -Math.max(depthM * 0.5 + 8.5, fitZ + depthM * 0.28));
      goalTarget.set(centerShiftX, targetMidY + 0.1, 0.0);
    } else if (cameraView === 'aerial-nw') {
      targetFov = 44;
      const fitZ = computeHorizontalFitDist(targetFov, 1.14);
      goalPos.set(centerShiftX - compoundSpan * 0.36, 8.2, -fitZ * 0.92);
      goalTarget.set(centerShiftX + 0.1, targetMidY - 0.1, 0.1);
    } else if (cameraView === 'right-elev') {
      targetFov = 42;
      const dist = Math.max(7.4, depthM * 1.08);
      goalPos.set(widthM * 0.5 + dist, targetMidY + 1.1, 0.8);
      goalTarget.set(0, targetMidY + 0.1, 0);
    } else if (cameraView === 'left-elev') {
      targetFov = 42;
      const dist = Math.max(7.4, depthM * 1.08);
      goalPos.set(-(widthM * 0.5 + dist), targetMidY + 1.1, 0.8);
      goalTarget.set(0, targetMidY + 0.1, 0);
    }

    refs.baseFov = targetFov;
    const effectiveFov = THREE.MathUtils.clamp(
      targetFov / Math.max(1, zoomFactorRef.current || 1),
      14,
      65,
    );
    setRenderMeta((prev) => ({ ...prev, liveFov: Math.round(effectiveFov) }));

    if (refs.isSoftwareGl) {
      refs.camera.fov = effectiveFov;
      refs.camera.updateProjectionMatrix();
      refs.camera.position.copy(goalPos);
      refs.controls.target.copy(goalTarget);
      refs.cameraGoal.active = false;
      refs.controls.update();
    } else {
      refs.cameraGoal.pos.copy(goalPos);
      refs.cameraGoal.target.copy(goalTarget);
      refs.cameraGoal.fov = effectiveFov;
      refs.cameraGoal.active = true;
    }
    refs.requestRender();
  }, [cameraView, config.presetId, config.specSystem, config.walls.front.length, config.walls.right.length, config.floorType, foundationOnly, engineReady, resetSignal]);

  // Live optical zoom synchronization (links Reality 360° focal-length / +/- / detail zoom buttons to the live 3D PerspectiveCamera)
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    const clampedZoom = THREE.MathUtils.clamp(zoomFactor || 1, 1, 2.4);
    const effectiveFov = THREE.MathUtils.clamp(refs.baseFov / clampedZoom, 14, 65);
    setRenderMeta((prev) => ({ ...prev, liveFov: Math.round(effectiveFov) }));
    if (refs.cameraGoal.active) {
      refs.cameraGoal.fov = effectiveFov;
    } else {
      refs.camera.fov = effectiveFov;
      refs.camera.updateProjectionMatrix();
    }
    refs.requestRender();
  }, [zoomFactor, engineReady]);

  // Rebuild Photorealistic Jamaican Blue Mountain Panorama & Precision Modular Timber House
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;

    const { houseGroup, terrainGroup, materials, isSoftwareGl } = refs;
    const clearGroup = (grp: THREE.Group) => {
      while (grp.children.length > 0) {
        const child = grp.children.pop()!;
        child.traverse((node) => {
          if (
            node instanceof THREE.Mesh ||
            node instanceof THREE.InstancedMesh ||
            node instanceof THREE.LineSegments
          ) {
            node.geometry.dispose();
          }
        });
      }
    };
    assemblyCancelRef.current?.();
    refs.disposableMaterials.forEach((m) => m.dispose());
    refs.disposableMaterials = [];
    refs.disposeGarageMaterials?.();
    refs.disposeGarageMaterials = null;
    clearGroup(houseGroup);
    clearGroup(terrainGroup);
    refs.clickableMeshes = [];
    refs.animatedLayers = [];

    const isOnePiece = config.presetId === 'one-piece';
    const baysX = isOnePiece ? 1 : Math.max(1, config.walls.front.length);
    const baysZ = isOnePiece ? 0 : config.walls.right.length;
    const isSingleLine = baysZ === 0;
    const widthM = baysX * BAY_W;
    // One Piece is strictly a standalone 3.5"-thick panel with zero building depth.
    const depthM = isOnePiece ? CASSETTE_D : isSingleLine ? BAY_W * 0.7 : baysZ * BAY_W;
    const lowerH = (config.specSystem === 'locked-timber' ? 90 : 98) * INCH_TO_M;
    // Keep the 15-ft detached 2-car garage & vehicles visible in BOTH Live 3D and Site & Foundation!
    const includeDetachedGarage = !isOnePiece && !isSingleLine && baysX >= 4;

    const cast = refs.qualityProfile.enableShadows;
    const recv = refs.qualityProfile.enableShadows;

    // ==================== 1. JAMAICAN HILLSIDE LAWN & PHOTOGRAPHIC 360° HORIZON ====================
    if (layers.terrain) {
      // Sculpted sunlit Jamaican ridge lawn with world-space multi-octave shader (zero repeating tile grids)
      // Drops cleanly along the rear edge so the photographic Kingston Harbour & Blue Mountain panorama stays wide open.
      const tSegs = refs.qualityProfile.terrainSegments;
      const terrainGeo = new THREE.PlaneGeometry(172, 172, tSegs, tSegs);
      terrainGeo.rotateX(-Math.PI / 2);
      const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
      const colors = new Float32Array(posAttr.count * 3);
      const cDeepFern = new THREE.Color('#2B4416');
      const cSunMeadow = new THREE.Color('#4B6B26');
      const cRidgeCanopy = new THREE.Color('#1D3313');
      const tmpC = new THREE.Color();

      for (let i = 0; i < posAttr.count; i++) {
        const x = posAttr.getX(i);
        const z = posAttr.getZ(i);
        const y = sampleHillsideY(x, z, hillsidePitchDeg, widthM / 2, depthM / 2);
        // Gently feather far rear/horizon lip downward so the real photographic harbour & mountains rise unobstructed
        const edgeDist = Math.hypot(x, z);
        const dropEdge = edgeDist > 42 ? Math.pow((edgeDist - 42) / 48, 2) * 5.2 : 0;
        posAttr.setY(i, y - 0.14 - dropEdge);

        const patch = Math.sin(x * 0.11 + z * 0.08) * 0.5 + 0.5;
        tmpC.copy(cDeepFern).lerp(cSunMeadow, patch);
        if (edgeDist > 28) tmpC.lerp(cRidgeCanopy, Math.min(0.65, (edgeDist - 28) / 36));
        colors[i * 3] = tmpC.r;
        colors[i * 3 + 1] = tmpC.g;
        colors[i * 3 + 2] = tmpC.b;
      }
      terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      terrainGeo.computeVertexNormals();

      const gLayoutForLawn = getDetachedGarageLayout(widthM, depthM);
      const terrainMat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        normalMap: materials.canopyMat.normalMap,
        normalScale: new THREE.Vector2(0.72, 0.72),
        roughness: 0.94,
        metalness: 0.0,
        envMapIntensity: 0.35,
      });
      if (refs.activeBackend === 'webgl2') {
        applyWorldSpaceLawnShader(
          terrainMat,
          widthM / 2 + 0.45,
          depthM / 2 + 0.45,
          includeDetachedGarage ? gLayoutForLawn.centerX : -999,
          includeDetachedGarage ? gLayoutForLawn.centerZ + gLayoutForLawn.padCenterZ : -999,
          gLayoutForLawn.padW / 2,
          gLayoutForLawn.padD / 2,
        );
      }
      refs.disposableMaterials.push(terrainMat);
      const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
      terrainMesh.receiveShadow = recv;
      terrainGroup.add(terrainMesh);

      const padW = widthM + 0.85;
      const padD = depthM + 0.85;
      // Tight hidden-rear gravel drip border closely hugging the concrete plinth so manicured green
      // tropical lawn meets the crisp concrete foundation edge directly across the front (hero photo 1:1).
      if (!isOnePiece) {
        const gravelSkirt = new THREE.Mesh(
          new THREE.BoxGeometry(padW, 0.14, padD),
          materials.gravel,
        );
        gravelSkirt.position.set(0, -0.09, -0.08);
        gravelSkirt.receiveShadow = recv;
        terrainGroup.add(gravelSkirt);

        // Soft contact shadow grounding beneath house curb (adds photoreal depth on GPU & software WebGL)
        const houseGroundShadow = new THREE.Mesh(
          new THREE.PlaneGeometry(widthM + 1.5, depthM + 1.5),
          materials.rectContactShadow,
        );
        houseGroundShadow.rotation.x = -Math.PI / 2;
        houseGroundShadow.position.set(0, 0.022, 0);
        terrainGroup.add(houseGroundShadow);
      }

      // Arching Jamaican Royal & Coconut Palms framing the yard (matching hero plate; clean garage/walk sightline in Rear)
      const leftClearX = -widthM / 2 - DETACHED_GARAGE_GAP_M - DETACHED_GARAGE_WIDTH_M - 2.6;
      const palmSpots: [number, number, number, number][] = [
        // Hero-plate iconic lush palm silhouettes framing garage left & behind house-garage gap
        [leftClearX + 0.6, -depthM / 2 - 1.6, 1.14, 0.5],
        [leftClearX + 3.2, -depthM / 2 - 2.2, 1.02, 1.4],
        [-widthM / 2 - 1.35, -depthM / 2 - 2.2, 1.06, 2.1],
        [leftClearX - 1.4, -depthM / 2 - 0.8, 1.08, 1.3],
        // Dense flanking jungle borders on both outer sides (matches hero edges tightly)
        [leftClearX - 2.4, -depthM / 2 + 1.8, 1.02, 1.8],
        [leftClearX - 2.0, depthM / 2 + 2.0, 0.96, 5.1],
        [widthM / 2 + 2.6, -depthM / 2 - 1.8, 1.18, 2.7],
        [widthM / 2 + 3.8, -depthM / 2 + 1.4, 1.04, 4.1],
        [widthM / 2 + 4.4, depthM / 2 + 1.2, 0.96, 1.1],
        [leftClearX - 4.8, -depthM / 2 - 5.2, 1.28, 0.9],
        [widthM / 2 + 6.4, -depthM / 2 - 4.8, 1.22, 3.3],
        [leftClearX - 6.8, -depthM / 2 - 2.2, 1.32, 1.2],
        [widthM / 2 + 8.6, -depthM / 2 - 2.6, 1.3, 3.9],
        [leftClearX - 4.8, depthM / 2 + 5.2, 1.12, 2.6],
        [widthM / 2 + 7.8, depthM / 2 + 4.2, 1.14, 4.8],
        [leftClearX - 8.5, -depthM / 2 - 9.2, 1.4, 2.2],
        [widthM / 2 + 10.2, -depthM / 2 - 9.5, 1.38, 3.5],
        [leftClearX - 5.8, 4.2, 1.2, 0.6],
        [widthM / 2 + 7.4, 3.6, 1.18, 3.1],
      ];

      // Tapered curving palm trunk via Lathe/Tube along natural coastal breeze curve
      const trunkCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0.26, 2.0, 0.08),
        new THREE.Vector3(0.52, 4.1, 0.16),
        new THREE.Vector3(0.38, 6.2, 0.11),
      ]);
      const palmTrunkGeo = new THREE.TubeGeometry(trunkCurve, 14, 0.135, 8, false);

      // Taper trunk radius gently from base to crownshaft
      const tPos = palmTrunkGeo.attributes.position as THREE.BufferAttribute;
      for (let vi = 0; vi < tPos.count; vi++) {
        const py = tPos.getY(vi);
        const hT = THREE.MathUtils.clamp(py / 6.2, 0, 1);
        const center = trunkCurve.getPoint(hT);
        const taper = 1.22 - hT * 0.44;
        tPos.setX(vi, center.x + (tPos.getX(vi) - center.x) * taper);
        tPos.setZ(vi, center.z + (tPos.getZ(vi) - center.z) * taper);
      }
      palmTrunkGeo.computeVertexNormals();

      // Arching curved plane mapped with 512x512 pinnate alpha-cutout palm frond texture
      const frondGeo = new THREE.PlaneGeometry(1.18, 3.15, 4, 10);
      const fPos = frondGeo.attributes.position as THREE.BufferAttribute;
      for (let vi = 0; vi < fPos.count; vi++) {
        const vx = fPos.getX(vi);
        const vy = fPos.getY(vi); // -1.575 (stem) to +1.575 (tip)
        const t = (vy + 1.575) / 3.15; // 0 at stem, 1 at tip
        const outZ = t * 3.05;
        // Graceful arch upward then natural gravity droop + V-fold across leaflet span
        const archY = Math.sin(t * Math.PI * 0.74) * 0.88 - t * t * 1.18 - Math.abs(vx) * 0.24;
        fPos.setY(vi, archY);
        fPos.setZ(vi, outZ);
      }
      frondGeo.computeVertexNormals();

      const frondsPerPalm = 14;
      const trunkInst = new THREE.InstancedMesh(
        palmTrunkGeo,
        materials.palmBark,
        palmSpots.length,
      );
      trunkInst.castShadow = cast;
      trunkInst.receiveShadow = recv;

      const frondInstA = new THREE.InstancedMesh(
        frondGeo,
        materials.palmFrondDark,
        palmSpots.length * 7,
      );
      const frondInstB = new THREE.InstancedMesh(
        frondGeo,
        materials.palmFrondLight,
        palmSpots.length * 7,
      );
      frondInstA.castShadow = cast;
      frondInstB.castShadow = cast;

      const dummy = new THREE.Object3D();
      const tintColor = new THREE.Color();
      let fIdxA = 0;
      let fIdxB = 0;

      const palmAoGeo = new THREE.PlaneGeometry(2.6, 2.6);
      palmAoGeo.rotateX(-Math.PI / 2);
      const palmAoInst = new THREE.InstancedMesh(
        palmAoGeo,
        materials.contactShadow,
        palmSpots.length,
      );

      palmSpots.forEach(([px, pz, scale, yaw], idx) => {
        const py = sampleHillsideY(px, pz, hillsidePitchDeg, widthM / 2, depthM / 2) - 0.22;
        dummy.position.set(px, py, pz);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(scale, scale, scale);
        dummy.updateMatrix();
        trunkInst.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(px, py + 0.14, pz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(scale * 1.1, 1, scale * 1.1);
        dummy.updateMatrix();
        palmAoInst.setMatrixAt(idx, dummy.matrix);

        const crownLocal = new THREE.Vector3(0.38 * scale, 6.12 * scale, 0.11 * scale);
        crownLocal.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
        const cx = px + crownLocal.x;
        const cy = py + crownLocal.y;
        const cz = pz + crownLocal.z;

        for (let f = 0; f < frondsPerPalm; f++) {
          const az = yaw + (f / frondsPerPalm) * Math.PI * 2 + (idx % 3) * 0.18;
          const isUpper = f % 2 === 1;
          dummy.position.set(cx, cy + (isUpper ? 0.18 : -0.06) * scale, cz);
          dummy.rotation.set(isUpper ? -0.36 : 0.12, az, ((f % 3) - 1) * 0.1);
          const fs = scale * (isUpper ? 0.88 : 1.08);
          dummy.scale.set(fs, fs, fs);
          dummy.updateMatrix();
          if (f % 2 === 0 && fIdxA < palmSpots.length * 7) {
            frondInstA.setMatrixAt(fIdxA++, dummy.matrix);
          } else if (fIdxB < palmSpots.length * 7) {
            frondInstB.setMatrixAt(fIdxB++, dummy.matrix);
          }
        }
      });

      trunkInst.instanceMatrix.needsUpdate = true;
      palmAoInst.instanceMatrix.needsUpdate = true;
      frondInstA.instanceMatrix.needsUpdate = true;
      frondInstB.instanceMatrix.needsUpdate = true;
      terrainGroup.add(palmAoInst);
      terrainGroup.add(trunkInst);
      terrainGroup.add(frondInstA);
      terrainGroup.add(frondInstB);

      // Layered Alpha-Cutout Tropical Broadleaf Rainforest Canopy Trees (zero low-poly blobs!)
      // Each tree combines 3 intersecting curved leafy cluster cards + a tapered woody trunk
      const leafClusterGeo = new THREE.PlaneGeometry(3.4, 3.1);
      const canopySpots: [number, number, number, number][] = [];
      for (let i = 0; i < 84; i++) {
        const ang = (i * 2.39996) % (Math.PI * 2);
        const dist = 10.5 + (i % 14) * 2.4 + Math.floor(i / 14) * 2.8;
        const cx = Math.cos(ang) * dist * 1.28;
        const cz = Math.sin(ang) * dist * 0.88 - 4.2;
        // Keep the house pad, 15-ft lawn gap, garage driveway, and harbour vista clear while densely framing flanks
        if (cx > leftClearX + 1.4 && cx < widthM / 2 + 1.6 && Math.abs(cz - 1.0) < depthM / 2 + 5.8) continue;
        if (cz > depthM * 0.35 && cx > leftClearX - 0.5 && cx < widthM * 0.72) continue;
        if (cz < -depthM * 0.35 && cx > leftClearX - 3.5 && cx < widthM * 0.65 && cz > -depthM / 2 - 24) continue;
        const sc = 0.92 + ((i * 7) % 9) * 0.16;
        canopySpots.push([cx, cz, sc, ang]);
      }
      // Explicit lush rainforest wall framing directly beside left garage curb & right house wall (hero 1:1)
      const flankJungle: [number, number, number, number][] = [
        [leftClearX + 1.1, -1.8, 1.05, 0.4],
        [leftClearX + 0.6, 0.8, 0.96, 1.7],
        [leftClearX + 0.3, 3.2, 0.92, 2.5],
        [leftClearX - 1.2, -3.2, 1.24, 3.1],
        [leftClearX - 1.8, -0.4, 1.18, 0.9],
        [widthM / 2 + 1.9, -2.4, 1.12, 1.2],
        [widthM / 2 + 2.3, 0.2, 1.02, 2.4],
        [widthM / 2 + 2.1, 2.4, 0.92, 3.8],
        [widthM / 2 + 3.6, -1.4, 1.28, 0.6],
        [widthM / 2 + 4.2, 1.2, 1.18, 2.9],
      ];
      canopySpots.push(...flankJungle);

      const canopyTrunkGeo = new THREE.CylinderGeometry(0.11, 0.22, 2.4, 7);
      canopyTrunkGeo.translate(0, 1.2, 0);
      const canopyTrunks = new THREE.InstancedMesh(
        canopyTrunkGeo,
        materials.palmBark,
        canopySpots.length,
      );
      const cardsPerTree = 5;
      const canopyCards = new THREE.InstancedMesh(
        leafClusterGeo,
        materials.canopyLeafMat,
        canopySpots.length * cardsPerTree,
      );
      canopyCards.castShadow = cast;
      canopyCards.receiveShadow = recv;

      const canopyTints = [0xd8ecc4, 0xc4e0b2, 0xe8f4d4, 0xb8d6a6, 0xdfefc8];
      let cardIdx = 0;
      canopySpots.forEach(([cx, cz, sc, ang], idx) => {
        const cy = sampleHillsideY(cx, cz, hillsidePitchDeg, widthM / 2, depthM / 2) - 0.15;
        dummy.position.set(cx, cy, cz);
        dummy.rotation.set(0, ang, (idx % 2 === 0 ? 1 : -1) * 0.05);
        dummy.scale.set(sc, sc * 0.9, sc);
        dummy.updateMatrix();
        canopyTrunks.setMatrixAt(idx, dummy.matrix);

        // 5 overlapping angled leafy planes forming an airy, natural volumetric rainforest crown
        const cardOffsets: [number, number, number, number, number][] = [
          [0, 2.2, 0, 0, 0.08],
          [0.55, 2.4, 0.35, Math.PI * 0.36, -0.14],
          [-0.55, 2.3, -0.3, Math.PI * 0.72, 0.14],
          [0.25, 2.95, -0.25, Math.PI * 1.08, -0.28],
          [-0.3, 1.85, 0.45, Math.PI * 1.44, 0.22],
        ];
        tintColor.setHex(canopyTints[idx % canopyTints.length]);
        for (const [ox, oy, oz, ry, rx] of cardOffsets) {
          dummy.position.set(cx + ox * sc, cy + oy * sc, cz + oz * sc);
          dummy.rotation.set(rx, ang + ry, 0);
          const cs = sc * (0.9 + (cardIdx % 3) * 0.12);
          dummy.scale.set(cs, cs, cs);
          dummy.updateMatrix();
          canopyCards.setMatrixAt(cardIdx, dummy.matrix);
          canopyCards.setColorAt(cardIdx, tintColor);
          cardIdx++;
        }
      });
      canopyTrunks.instanceMatrix.needsUpdate = true;
      canopyCards.instanceMatrix.needsUpdate = true;
      if (canopyCards.instanceColor) canopyCards.instanceColor.needsUpdate = true;
      terrainGroup.add(canopyTrunks);
      terrainGroup.add(canopyCards);

      // Authentic Jamaican Hillside Banana / Wild Ginger Groves framing the terrace edges
      const bananaBladeGeo = new THREE.PlaneGeometry(0.95, 2.35, 2, 8);
      const bBladePos = bananaBladeGeo.attributes.position as THREE.BufferAttribute;
      for (let vi = 0; vi < bBladePos.count; vi++) {
        const vy = bBladePos.getY(vi); // -1.175 .. +1.175
        const t = (vy + 1.175) / 2.35;
        const outZ = t * 1.95;
        const archY = Math.sin(t * Math.PI * 0.78) * 1.35 - t * t * 0.42;
        bBladePos.setY(vi, archY);
        bBladePos.setZ(vi, outZ);
      }
      bananaBladeGeo.computeVertexNormals();

      const garageLeftClearX = includeDetachedGarage
        ? -widthM / 2 - DETACHED_GARAGE_GAP_M - DETACHED_GARAGE_WIDTH_M - 2.2
        : -padW / 2 - 2.6;
      const bananaGroves: [number, number, number][] = [
        [garageLeftClearX, -padD / 2 - 1.2, 1.05],
        [garageLeftClearX - 1.8, -padD / 2 + 2.4, 0.92],
        [garageLeftClearX - 0.6, padD / 2 - 1.2, 0.85],
        [padW / 2 + 2.8, -padD / 2 - 1.4, 1.02],
        [padW / 2 + 4.2, -padD / 2 + 2.8, 0.9],
        [padW / 2 + 3.4, padD / 2 + 0.8, 0.84],
        [garageLeftClearX - 3.2, -padD / 2 - 6.2, 1.1],
        [padW / 2 + 5.8, -padD / 2 - 5.2, 1.08],
      ];
      const bladesPerGrove = 7;
      const bananaInst = new THREE.InstancedMesh(
        bananaBladeGeo,
        materials.bananaLeafMat,
        bananaGroves.length * bladesPerGrove,
      );
      bananaInst.castShadow = cast;
      let bIdx = 0;
      bananaGroves.forEach(([gx, gz, sc], gi) => {
        const gy = sampleHillsideY(gx, gz, hillsidePitchDeg, widthM / 2, depthM / 2) - 0.12;
        for (let b = 0; b < bladesPerGrove; b++) {
          const az = (b / bladesPerGrove) * Math.PI * 2 + gi * 0.7;
          dummy.position.set(gx, gy + 0.35 * sc, gz);
          dummy.rotation.set(-0.22 + (b % 3) * 0.16, az, ((b % 2) - 0.5) * 0.12);
          const bs = sc * (0.82 + (b % 3) * 0.14);
          dummy.scale.set(bs, bs, bs);
          dummy.updateMatrix();
          bananaInst.setMatrixAt(bIdx++, dummy.matrix);
        }
      });
      bananaInst.instanceMatrix.needsUpdate = true;
      terrainGroup.add(bananaInst);

      // Soft low-profile tropical fern clusters tucked cleanly along the gravel curb & rear ridge (keeping front lawn manicured)
      const tuftGeo = new THREE.PlaneGeometry(0.76, 0.56);
      tuftGeo.translate(0, 0.27, 0);
      const tuftSpots: [number, number, number, number][] = [];
      const garagePadMinX = -widthM / 2 - DETACHED_GARAGE_GAP_M - DETACHED_GARAGE_WIDTH_M - 1.4;
      const garagePadMaxX = -widthM / 2 - 0.3;
      const isInGarageClearZone = (x: number, z: number) =>
        includeDetachedGarage && x >= garagePadMinX && x <= garagePadMaxX && z >= -4.2 && z <= 6.0;

      // Scatter tropical hillside ferns strictly along outer flanks & far edges (keeping manicured yard clean)
      for (let i = 0; i < 28; i++) {
        const ang = (i * 2.39996) % (Math.PI * 2);
        const rad = Math.max(padW, padD) * 0.85 + 9.5 + (i % 7) * 1.4;
        const tx = Math.cos(ang) * rad;
        const tz = Math.sin(ang) * rad;
        if (Math.abs(tx) > Math.max(padW * 0.72, 9.0) && !isInGarageClearZone(tx, tz)) {
          tuftSpots.push([tx, tz, 0.58 + (i % 4) * 0.1, ang]);
        }
      }

      const tuftInst = new THREE.InstancedMesh(tuftGeo, materials.tuftMat, tuftSpots.length * 2);
      tuftInst.receiveShadow = recv;
      let tIdx = 0;
      tuftSpots.forEach(([tx, tz, sc, rot], idx) => {
        const ty = sampleHillsideY(tx, tz, hillsidePitchDeg, widthM / 2, depthM / 2) - 0.18;
        tintColor.setHex(idx % 3 === 0 ? 0xd9e8c3 : idx % 3 === 1 ? 0xc2d8a8 : 0xeef5d8);
        for (const cross of [0, Math.PI / 2]) {
          dummy.position.set(tx, ty, tz);
          dummy.rotation.set(0, rot + cross, 0);
          dummy.scale.set(sc, sc, sc);
          dummy.updateMatrix();
          tuftInst.setMatrixAt(tIdx, dummy.matrix);
          tuftInst.setColorAt(tIdx, tintColor);
          tIdx++;
        }
      });
      tuftInst.instanceMatrix.needsUpdate = true;
      if (tuftInst.instanceColor) tuftInst.instanceColor.needsUpdate = true;
      terrainGroup.add(tuftInst);

      // Rounded Weathered Jamaican Limestone Outcrops tucked along rear & side hillside slopes (never blocking front lawn)
      const boulderGeo = new THREE.IcosahedronGeometry(0.42, 2);
      const bPos = boulderGeo.attributes.position as THREE.BufferAttribute;
      for (let vi = 0; vi < bPos.count; vi++) {
        const vx = bPos.getX(vi);
        const vy = bPos.getY(vi);
        const vz = bPos.getZ(vi);
        const s = 1 + 0.12 * Math.sin(vx * 3.5 + vz * 2.8);
        bPos.setXYZ(vi, vx * s * 1.25, vy * s * 0.58, vz * s * 1.08);
      }
      boulderGeo.computeVertexNormals();

      const boulderInst = new THREE.InstancedMesh(boulderGeo, materials.boulderMat, 14);
      boulderInst.castShadow = cast;
      boulderInst.receiveShadow = recv;
      for (let i = 0; i < 14; i++) {
        // Tuck natural limestone outcrops strictly along far left & right jungle flanks (keeping front AND rear manicured lawns clean)
        const isLeft = i < 7;
        const sideIdx = i % 7;
        const bx = isLeft
          ? -widthM / 2 - DETACHED_GARAGE_GAP_M - DETACHED_GARAGE_WIDTH_M - 3.8 - (sideIdx % 3) * 2.2
          : widthM / 2 + 4.4 + (sideIdx % 3) * 2.2;
        const bz = -depthM / 2 - 2.4 + sideIdx * 1.9;
        const by = sampleHillsideY(bx, bz, hillsidePitchDeg, widthM / 2, depthM / 2) - 0.2;
        const bs = 0.52 + (i % 4) * 0.22;
        dummy.position.set(bx, by, bz);
        dummy.rotation.set(0.1 * i, i * 1.1, 0.08 * i);
        dummy.scale.set(bs, bs * 0.72, bs);
        dummy.updateMatrix();
        boulderInst.setMatrixAt(i, dummy.matrix);
      }
      boulderInst.instanceMatrix.needsUpdate = true;
      terrainGroup.add(boulderInst);
    }

    // ==================== 2. STRICTLY SINGLE-STORY CONCRETE CURB + DETACHED 15-FT 2-CAR GARAGE ====================
    const foundationGroup = new THREE.Group();
    const floorTopY = isOnePiece ? 0 : config.floorType === 'ply-cassettes' ? 0.48 : 0.26;

    refs.interiorGlow.position.set(-widthM * 0.34, floorTopY + lowerH + 0.08, 0.05);
    refs.interiorGlow2.position.set(0, floorTopY + lowerH + 0.08, -0.05);
    refs.interiorGlow3.position.set(widthM * 0.34, floorTopY + lowerH + 0.08, 0.05);
    refs.interiorSpill.position.set(0, floorTopY + 1.15, depthM / 2 + 2.4);

    if (isOnePiece) {
      // One Piece has ZERO foundation slab, piers, floor deck, upper row, roof, or building depth.
      const panelShadow = new THREE.Mesh(
        new THREE.PlaneGeometry(BAY_W + 0.55, 0.7),
        materials.rectContactShadow,
      );
      panelShadow.rotation.x = -Math.PI / 2;
      panelShadow.position.set(0, 0.008, 0);
      foundationGroup.add(panelShadow);
    } else {
      // Grounded rounded-rectangle contact ambient occlusion beneath single-story slab curb
      const contactShadow = new THREE.Mesh(
        new THREE.PlaneGeometry(widthM + 1.55, depthM + 1.55),
        materials.rectContactShadow,
      );
      contactShadow.rotation.x = -Math.PI / 2;
      contactShadow.position.y = 0.008;
      foundationGroup.add(contactShadow);

      if (config.floorType === 'ply-cassettes') {
        const cols = Math.max(2, baysX + 1);
        const rows = Math.max(2, (baysZ || 1) + 1);
        // Pier support grid underneath discrete 50-inch floor cassettes
        for (let ix = 0; ix < cols; ix++) {
          for (let iz = 0; iz < rows; iz++) {
            const pier = new THREE.Mesh(
              new THREE.BoxGeometry(0.28, 0.42, 0.28),
              materials.concrete,
            );
            pier.position.set(
              -widthM / 2 + (ix / (cols - 1)) * widthM,
              0.19,
              -depthM / 2 + (iz / (rows - 1)) * depthM,
            );
            pier.castShadow = cast;
            pier.receiveShadow = recv;
            foundationGroup.add(pier);
          }
        }
      } else {
        const slab = new THREE.Mesh(
          new THREE.BoxGeometry(widthM + 0.56, 0.22, depthM + 0.56),
          materials.concrete,
        );
        slab.position.set(0, 0.11, 0);
        slab.castShadow = cast;
        slab.receiveShadow = recv;
        foundationGroup.add(slab);
      }

      // Discrete 50-inch Modular Floor Cassettes synchronized 1:1 with BOM computeRoofRows()
      const floorCassettesGroup = new THREE.Group();
      const normalizedFloorBays = normalizeFloorBays(baysX, config.floorBays);
      const canonicalDepthIn = (baysZ > 0 ? baysZ : 1) * BAY_WIDTH_IN;
      const canonicalLowerIn = config.specSystem === 'locked-timber' ? 90 : 98;
      const floorRows = computeRoofRows(canonicalDepthIn, canonicalLowerIn);
      const floorRowD = depthM / floorRows;
      const floorCassetteH = config.floorType === 'ply-cassettes' ? 0.0889 : 0.055;
      for (let ix = 0; ix < baysX; ix++) {
        const fType: FloorBayType = normalizedFloorBays[ix] ?? 'PL';
        const fx = -widthM / 2 + (ix + 0.5) * BAY_W;
        for (let iz = 0; iz < floorRows; iz++) {
          const fz = -depthM / 2 + (iz + 0.5) * floorRowD;
          const floorCassette = buildPhotorealisticFloorCassette(
            fType,
            BAY_W,
            floorRowD,
            floorCassetteH,
            materials,
            cast,
            recv,
            { kind: 'floor', index: ix },
            refs.clickableMeshes,
          );
          floorCassette.position.set(fx, floorTopY - floorCassetteH / 2, fz);
          floorCassettesGroup.add(floorCassette);
        }
      }
      houseGroup.add(floorCassettesGroup);
      refs.animatedLayers.push({ obj: floorCassettesGroup, targetY: 0, order: 0 });
    }

    // Subtle concrete entry step aligned under any front DR door bay + soft contact AO
    const frontDoorIdx = !isOnePiece ? config.walls.front.indexOf('DR') : -1;
    if (frontDoorIdx >= 0) {
      const stepX = -widthM / 2 + (frontDoorIdx + 0.5) * BAY_W;
      const stepAo = new THREE.Mesh(
        new THREE.PlaneGeometry(BAY_W * 1.45, 0.95),
        materials.rectContactShadow,
      );
      stepAo.rotation.x = -Math.PI / 2;
      stepAo.position.set(stepX, 0.009, depthM / 2 + 0.52);
      foundationGroup.add(stepAo);

      const entryStep = new THREE.Mesh(
        new THREE.BoxGeometry(BAY_W * 1.15, 0.14, 0.65),
        materials.concrete,
      );
      entryStep.position.set(stepX, 0.07, depthM / 2 + 0.52);
      entryStep.castShadow = cast;
      entryStep.receiveShadow = recv;
      foundationGroup.add(entryStep);
    }

    // Detached simple wood-built 2-car steel-post garage strictly 15 feet left of the single-story house
    if (includeDetachedGarage && !foundationOnly) {
      const garageResult = buildDetachedSteelPostGarage(
        widthM,
        depthM,
        {
          cedarFrame: materials.cedarFrame,
          cedarPly: materials.cedarPly,
          zincRoof: materials.zincRoof,
          concrete: materials.concrete,
          gravel: materials.gravel,
          contactShadow: materials.contactShadow,
          pendantLamp: materials.pendantLamp,
        },
        cast,
        recv,
      );
      refs.disposeGarageMaterials = garageResult.disposeMaterials;
      refs.setGarageLightingMode = garageResult.setLightingMode;
      garageResult.setLightingMode(sunPresetRef.current);
      foundationGroup.add(garageResult.group);

      // Subtle architectural bronze path bollards shown ONLY during golden hour / dusk (zero lawn clutter in daytime hero photo)
      if (sunPresetRef.current === 'golden' || sunPresetRef.current === 'dusk') {
        const gLayout = getDetachedGarageLayout(widthM, depthM);
        const bollardCoords: [number, number][] = [
          [gLayout.steppingStoneXs[0] - 0.15, gLayout.steppingStoneZ + 0.62],
          [gLayout.steppingStoneXs[2], gLayout.steppingStoneZ + 0.62],
          [gLayout.steppingStoneXs[4] + 0.15, gLayout.steppingStoneZ + 0.62],
          [-widthM * 0.32, depthM / 2 + 1.48],
          [0, depthM / 2 + 1.48],
          [widthM * 0.32, depthM / 2 + 1.48],
        ];
        for (const [bx, bz] of bollardCoords) {
          const post = new THREE.Mesh(
            new THREE.BoxGeometry(0.085, 0.56, 0.085),
            materials.anodized,
          );
          post.position.set(bx, 0.28, bz);
          post.castShadow = cast;
          post.receiveShadow = recv;
          foundationGroup.add(post);

          const diffuser = new THREE.Mesh(
            new THREE.BoxGeometry(0.072, 0.11, 0.072),
            materials.pendantLamp,
          );
          diffuser.position.set(bx, 0.48, bz);
          foundationGroup.add(diffuser);

          const cap = new THREE.Mesh(
            new THREE.BoxGeometry(0.1, 0.032, 0.1),
            materials.anodized,
          );
          cap.position.set(bx, 0.565, bz);
          foundationGroup.add(cap);
        }
      }
    } else if (foundationOnly && !isSingleLine && baysX >= 4) {
      // Site & Foundation Pad uses exact getDetachedGarageLayout() matching Live 3D garage 1:1
      const gLayout = getDetachedGarageLayout(widthM, depthM);
      const gravelPad = new THREE.Mesh(
        new THREE.BoxGeometry(gLayout.padW, 0.08, gLayout.padD),
        materials.gravel,
      );
      gravelPad.position.set(gLayout.centerX, 0.035, gLayout.centerZ + gLayout.padCenterZ);
      gravelPad.receiveShadow = recv;
      foundationGroup.add(gravelPad);

      // 6 Concrete Pier Footings matching exact 6"x6" HSS steel-post locations (including offset center divider)
      for (const px of gLayout.colPositions) {
        for (const pz of gLayout.rowPositions) {
          const footing = new THREE.Mesh(
            new THREE.BoxGeometry(gLayout.footingSizeM, 0.22, gLayout.footingSizeM),
            materials.concrete,
          );
          footing.position.set(gLayout.centerX + px, 0.1, gLayout.centerZ + pz);
          footing.castShadow = cast;
          footing.receiveShadow = recv;
          foundationGroup.add(footing);
        }
      }

      // 5 Concrete Stepping Stones crossing the exact 15-ft (4.572m) separation gap
      for (const sx of gLayout.steppingStoneXs) {
        const stone = new THREE.Mesh(
          new THREE.BoxGeometry(0.56, 0.06, 0.72),
          materials.concrete,
        );
        stone.position.set(sx, 0.025, gLayout.steppingStoneZ);
        stone.castShadow = cast;
        stone.receiveShadow = recv;
        foundationGroup.add(stone);
      }
    }

    // Site & Foundation Mode: Crisp architectural wireframe envelope + 50" perimeter bay anchor plates
    if (foundationOnly && !isOnePiece) {
      const envH = lowerH + (config.upperRow ? UPPER_H : 0);
      const envBox = new THREE.BoxGeometry(widthM, envH, depthM);
      const envEdges = new THREE.EdgesGeometry(envBox);
      envBox.dispose();
      const envWire = new THREE.LineSegments(envEdges, materials.guideWire);
      envWire.position.set(0, floorTopY + envH / 2, 0);
      foundationGroup.add(envWire);

      // Galvanized 50-inch bay stile base anchor plates along front & rear curbs
      for (let i = 0; i <= baysX; i++) {
        const ax = -widthM / 2 + i * BAY_W;
        for (const az of [-depthM / 2, depthM / 2]) {
          const plate = new THREE.Mesh(
            new THREE.BoxGeometry(0.12, 0.035, 0.12),
            materials.stainless,
          );
          plate.position.set(ax, floorTopY + 0.02, az);
          foundationGroup.add(plate);
        }
      }
    }

    // Optional Deck / Fence Context Modes (never attached to standalone One Piece panel)
    if (!isOnePiece && placementMode === 'deck') {
      const deckVeranda = new THREE.Mesh(
        new THREE.BoxGeometry(widthM + 0.4, 0.12, 2.35),
        materials.cedarFrame,
      );
      deckVeranda.position.set(0, floorTopY - 0.06, depthM / 2 + 1.35);
      deckVeranda.castShadow = cast;
      deckVeranda.receiveShadow = recv;
      foundationGroup.add(deckVeranda);
    } else if (!isOnePiece && placementMode === 'fence') {
      for (let i = 0; i < 4; i++) {
        const fenceBay = buildPhotorealisticCassette(
          'SO',
          BAY_W,
          lowerH * 0.72,
          materials,
          cast,
          recv,
        );
        fenceBay.position.set(widthM / 2 + 1.6 + i * BAY_W, floorTopY, depthM / 2);
        foundationGroup.add(fenceBay);
      }
    }

    houseGroup.add(foundationGroup);

    if (foundationOnly && !isOnePiece) {
      refs.requestRender();
      return;
    }

    // ==================== 3. PHOTOREALISTIC 50-INCH MODULAR CASSETTE ENVELOPE ====================
    const lowerGroup = new THREE.Group();
    const upperGroup = new THREE.Group();
    const normalizedUpperWalls = normalizeUpperWalls(config.walls, config.upperWalls);

    const addWallRun = (
      side: WallSide,
      bays: WallBayType[],
      startX: number,
      startZ: number,
      dirX: number,
      dirZ: number,
      rotY: number,
    ) => {
      const upperRun = normalizedUpperWalls[side];
      bays.forEach((bayType, idx) => {
        if (layers.cutaway && side === 'front' && idx >= 1 && idx < bays.length - 1) {
          return;
        }
        const cx = startX + dirX * (idx + 0.5) * BAY_W;
        const cz = startZ + dirZ * (idx + 0.5) * BAY_W;

        if (layers.lower) {
          const cassette = buildPhotorealisticCassette(
            bayType,
            BAY_W,
            lowerH,
            materials,
            cast,
            recv,
            { kind: 'lower', side, index: idx },
            refs.clickableMeshes,
          );
          cassette.position.set(cx, floorTopY, cz);
          cassette.rotation.y = rotY;
          lowerGroup.add(cassette);
        }

        if (!isOnePiece && config.upperRow && layers.clerestory) {
          const upperType: UpperBayType = upperRun[idx] ?? 'UG';
          const upper = buildPhotorealisticUpperClerestory(
            upperType,
            BAY_W,
            UPPER_H,
            materials,
            cast,
            recv,
            { kind: 'upper', side, index: idx },
            refs.clickableMeshes,
          );
          upper.position.set(cx, floorTopY + lowerH, cz);
          upper.rotation.y = rotY;
          upperGroup.add(upper);
        }
      });
    };

    if (isOnePiece) {
      addWallRun('front', [config.walls.front[0] ?? 'SO'], -widthM / 2, 0, 1, 0, 0);
    } else {
      addWallRun('front', config.walls.front, -widthM / 2, depthM / 2, 1, 0, 0);
      if (!isSingleLine) {
        addWallRun('rear', config.walls.rear, widthM / 2, -depthM / 2, -1, 0, Math.PI);
        addWallRun('left', config.walls.left, -widthM / 2, -depthM / 2, 0, 1, -Math.PI / 2);
        addWallRun('right', config.walls.right, widthM / 2, depthM / 2, 0, -1, Math.PI / 2);
      }
    }

    // 3×3" Dark Galvanized Steel Corner Tubes in Live Spec (50×98" · 3" Tubes); Zero Steel in Locked Timber
    if (config.specSystem === 'jackshill-live' && !isSingleLine && layers.lower) {
      const totalH = lowerH + (config.upperRow ? UPPER_H : 0);
      const corners: [number, number][] = [
        [-widthM / 2, depthM / 2],
        [widthM / 2, depthM / 2],
        [-widthM / 2, -depthM / 2],
        [widthM / 2, -depthM / 2],
      ];
      for (const [cx, cz] of corners) {
        const post = new THREE.Mesh(
          new THREE.BoxGeometry(0.082, totalH, 0.082),
          materials.anodized,
        );
        post.position.set(cx, floorTopY + totalH / 2, cz);
        post.castShadow = cast;
        lowerGroup.add(post);
      }
    }

    houseGroup.add(lowerGroup);
    houseGroup.add(upperGroup);
    refs.animatedLayers.push({ obj: lowerGroup, targetY: 0, order: 1 });
    refs.animatedLayers.push({ obj: upperGroup, targetY: 0, order: 3 });

    // ==================== 4. WARM ARCHITECTURAL INTERIOR & GLOWING PENDANTS ====================
    if (layers.interior && !isSingleLine && widthM >= 3.5 && depthM >= 3.5) {
      const interiorGroup = new THREE.Group();

      // Natural woven rug beneath lounge area
      const rug = new THREE.Mesh(
        new THREE.BoxGeometry(2.8, 0.014, 1.9),
        materials.wovenRug,
      );
      rug.position.set(widthM * 0.16, floorTopY + 0.028, depthM * 0.14);
      rug.receiveShadow = recv;
      interiorGroup.add(rug);

      // Architectural cedar dining table + chairs
      const tableX = -widthM * 0.17;
      const tableZ = -depthM * 0.06;
      const tableTop = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 0.065, 0.96),
        materials.furnitureWood,
      );
      tableTop.position.set(tableX, floorTopY + 0.76, tableZ);
      tableTop.castShadow = cast;
      tableTop.receiveShadow = recv;
      interiorGroup.add(tableTop);

      for (const lx of [-0.92, 0.92]) {
        for (const lz of [-0.36, 0.36]) {
          const leg = new THREE.Mesh(
            new THREE.BoxGeometry(0.055, 0.74, 0.055),
            materials.furnitureWood,
          );
          leg.position.set(tableX + lx, floorTopY + 0.37, tableZ + lz);
          interiorGroup.add(leg);
        }
      }
      for (const cx of [-0.58, 0, 0.58]) {
        const chairA = buildMinimalistTimberChair(materials, cast);
        chairA.position.set(tableX + cx, floorTopY + 0.02, tableZ + 0.64);
        chairA.rotation.y = Math.PI;
        interiorGroup.add(chairA);

        const chairB = buildMinimalistTimberChair(materials, cast);
        chairB.position.set(tableX + cx, floorTopY + 0.02, tableZ - 0.64);
        interiorGroup.add(chairB);
      }

      // Oiled-cedar kitchen island tucked subtly behind left solid bays (never glaring white inside glass bay 6)
      const island = new THREE.Mesh(
        new THREE.BoxGeometry(2.4, 0.88, 0.84),
        materials.cedarFrame,
      );
      island.position.set(-widthM * 0.24, floorTopY + 0.44, -depthM * 0.28);
      island.castShadow = cast;
      island.receiveShadow = recv;
      interiorGroup.add(island);

      const counter = new THREE.Mesh(
        new THREE.BoxGeometry(2.48, 0.045, 0.9),
        materials.interiorWarmFloor,
      );
      counter.position.set(-widthM * 0.24, floorTopY + 0.905, -depthM * 0.28);
      interiorGroup.add(counter);

      // Minimalist warm-linen lounge sofa tucked behind right louver bays (keeps clear glass bay 6 unobstructed)
      const sofaBase = new THREE.Mesh(
        new THREE.BoxGeometry(2.35, 0.34, 0.94),
        materials.fabricSofa,
      );
      sofaBase.position.set(widthM * 0.32, floorTopY + 0.26, -depthM * 0.14);
      sofaBase.castShadow = cast;
      interiorGroup.add(sofaBase);

      const sofaFrame = new THREE.Mesh(
        new THREE.BoxGeometry(2.42, 0.08, 0.98),
        materials.furnitureWood,
      );
      sofaFrame.position.set(widthM * 0.32, floorTopY + 0.08, -depthM * 0.14);
      interiorGroup.add(sofaFrame);

      const sofaBack = new THREE.Mesh(
        new THREE.BoxGeometry(2.35, 0.48, 0.22),
        materials.fabricSofa,
      );
      sofaBack.position.set(widthM * 0.32, floorTopY + 0.56, -depthM * 0.14 + 0.35);
      interiorGroup.add(sofaBack);

      // Sculptural Hanging Pendant Globes seated lower inside the room (out of the upper clerestory sightline)
      const ceilY = floorTopY + lowerH + (config.upperRow ? UPPER_H : 0) + 0.08;
      for (const [px, pz] of [
        [tableX, tableZ],
        [widthM * 0.14, -depthM * 0.16],
        [-widthM * 0.24, -depthM * 0.28],
      ]) {
        const cordH = Math.max(0.55, ceilY - (floorTopY + 2.02));
        const cord = new THREE.Mesh(
          new THREE.CylinderGeometry(0.008, 0.008, cordH, 6),
          materials.anodized,
        );
        cord.position.set(px, floorTopY + 2.02 + cordH / 2, pz);
        interiorGroup.add(cord);

        const globe = new THREE.Mesh(
          new THREE.SphereGeometry(0.115, 16, 12),
          materials.pendantLamp,
        );
        globe.position.set(px, floorTopY + 1.98, pz);
        interiorGroup.add(globe);
      }

      // Grid-locked 50-inch interior partition & wet-core cassettes
      const interiorSegments = getInteriorPartitionSegments(
        config.interiorLayout,
        baysX,
        baysZ,
      );
      for (const seg of interiorSegments) {
        seg.bayTypes.forEach((bayType, idx) => {
          const partCassette = buildPhotorealisticCassette(
            bayType,
            BAY_W - 0.015,
            lowerH - 0.02,
            materials,
            cast,
            recv,
          );
          if (seg.axis === 'x') {
            const px = -widthM / 2 + (seg.startBay + idx + 0.5) * BAY_W;
            const pz = -depthM / 2 + seg.lineIndex * BAY_W;
            partCassette.position.set(px, floorTopY + 0.01, pz);
            partCassette.rotation.y = 0;
          } else {
            const px = -widthM / 2 + seg.lineIndex * BAY_W;
            const pz = -depthM / 2 + (seg.startBay + idx + 0.5) * BAY_W;
            partCassette.position.set(px, floorTopY + 0.01, pz);
            partCassette.rotation.y = Math.PI / 2;
          }
          interiorGroup.add(partCassette);

          if (bayType === 'SV' && idx === 0) {
            const wetCounter = new THREE.Mesh(
              new THREE.BoxGeometry(0.95, 0.86, 0.52),
              materials.concrete,
            );
            if (seg.axis === 'x') {
              wetCounter.position.set(
                -widthM / 2 + (seg.startBay + 0.5) * BAY_W,
                floorTopY + 0.43,
                -depthM / 2 + seg.lineIndex * BAY_W - 0.36,
              );
            } else {
              wetCounter.position.set(
                -widthM / 2 + seg.lineIndex * BAY_W - 0.36,
                floorTopY + 0.43,
                -depthM / 2 + (seg.startBay + 0.5) * BAY_W,
              );
            }
            wetCounter.castShadow = cast;
            wetCounter.receiveShadow = recv;
            interiorGroup.add(wetCounter);
          }
        });
      }

      houseGroup.add(interiorGroup);
      refs.animatedLayers.push({ obj: interiorGroup, targetY: 0, order: 2 });
    }

    // ==================== 5. EXPOSED 2x6 RAFTERS, MONO-SLOPE CORRUGATED ZINC & REAR GUTTER ====================
    if (config.roofOn && layers.roof && config.presetId !== 'one-piece') {
      const roofGroup = new THREE.Group();
      const wallTopY = floorTopY + lowerH + (config.upperRow ? UPPER_H : 0);
      const overhangX = 0.56;
      const overhangZ = 0.68;
      const roofW = widthM + overhangX * 2;
      const roofD = depthM + overhangZ * 2;
      // Exact 2% mono-slope rear drainage fall matching cassetteMath.ts & PE structural calcs
      const pitchRad = Math.atan(ROOF_PITCH_SLOPE);

      // Sleek 4-sided hollow perimeter 2x4 cedar top plate (3.0" tall) sitting flush over level clerestories
      const headerH = 0.076;
      const headerD = CASSETTE_D + 0.012;
      const headerY = wallTopY + headerH / 2;

      if (isSingleLine) {
        const singleHeader = new THREE.Mesh(
          new THREE.BoxGeometry(widthM + 0.04, headerH, headerD),
          materials.cedarFrame,
        );
        singleHeader.position.set(0, headerY, depthM / 2);
        singleHeader.castShadow = cast;
        singleHeader.receiveShadow = recv;
        roofGroup.add(singleHeader);
      } else {
        const rearBeam = new THREE.Mesh(
          new THREE.BoxGeometry(widthM + headerD, headerH, headerD),
          materials.cedarFrame,
        );
        rearBeam.position.set(0, headerY, -depthM / 2);
        rearBeam.castShadow = cast;
        rearBeam.receiveShadow = recv;
        roofGroup.add(rearBeam);

        if (layers.cutaway && baysX > 2) {
          for (const endX of [-widthM / 2 + BAY_W / 2, widthM / 2 - BAY_W / 2]) {
            const frontStub = new THREE.Mesh(
              new THREE.BoxGeometry(BAY_W + headerD * 0.5, headerH, headerD),
              materials.cedarFrame,
            );
            frontStub.position.set(endX, headerY, depthM / 2);
            frontStub.castShadow = cast;
            frontStub.receiveShadow = recv;
            roofGroup.add(frontStub);
          }
        } else {
          const frontBeam = new THREE.Mesh(
            new THREE.BoxGeometry(widthM + headerD, headerH, headerD),
            materials.cedarFrame,
          );
          frontBeam.position.set(0, headerY, depthM / 2);
          frontBeam.castShadow = cast;
          frontBeam.receiveShadow = recv;
          roofGroup.add(frontBeam);
        }

        for (const sx of [-widthM / 2, widthM / 2]) {
          const sideBeam = new THREE.Mesh(
            new THREE.BoxGeometry(headerD, headerH, Math.max(0.1, depthM - headerD)),
            materials.cedarFrame,
          );
          sideBeam.position.set(sx, headerY, 0);
          sideBeam.castShadow = cast;
          sideBeam.receiveShadow = recv;
          roofGroup.add(sideBeam);
        }
      }

      // Seat the rear (-Z) bottom of the deep 2x8 rafters FLUSH on top of the level rear top plate
      const rafterH = 0.215;
      const rafterLocalY = -rafterH / 2;
      const rafterBottomLocalY = rafterLocalY - rafterH / 2;
      const topPlateY = wallTopY + headerH;
      const heelRise = depthM * Math.sin(pitchRad);
      const roofPivotY =
        topPlateY -
        rafterBottomLocalY * Math.cos(pitchRad) +
        (depthM / 2) * Math.sin(pitchRad);

      // Minimal shadow-recessed oiled-cedar rafter-heel blocking closing the 2% pitch seam cleanly
      // (sits recessed behind the exposed 2x6 rafter rhythm — never a tall barn forehead wall!)
      if (!isSingleLine && heelRise > 0.01) {
        const blockingD = CASSETTE_D - 0.016;
        if (layers.cutaway && baysX > 2) {
          for (const endX of [-widthM / 2 + BAY_W / 2, widthM / 2 - BAY_W / 2]) {
            const frontStubBlock = new THREE.Mesh(
              new THREE.BoxGeometry(BAY_W, heelRise, blockingD),
              materials.cedarFrame,
            );
            frontStubBlock.position.set(endX, topPlateY + heelRise / 2, depthM / 2);
            frontStubBlock.castShadow = cast;
            frontStubBlock.receiveShadow = recv;
            roofGroup.add(frontStubBlock);
          }
        } else {
          const frontHeelBlock = new THREE.Mesh(
            new THREE.BoxGeometry(widthM, heelRise, blockingD),
            materials.cedarFrame,
          );
          frontHeelBlock.position.set(0, topPlateY + heelRise / 2, depthM / 2);
          frontHeelBlock.castShadow = cast;
          frontHeelBlock.receiveShadow = recv;
          roofGroup.add(frontHeelBlock);
        }

        // Ultra-slim tapered cedar side heel strips (0 at rear -> heelRise at front) flush with top plate
        const heelShape = new THREE.Shape();
        heelShape.moveTo(0, 0);
        heelShape.lineTo(depthM, 0);
        heelShape.lineTo(depthM, heelRise);
        heelShape.closePath();

        const heelGeom = new THREE.ExtrudeGeometry(heelShape, {
          depth: blockingD,
          bevelEnabled: false,
        });
        heelGeom.rotateY(-Math.PI / 2);
        heelGeom.translate(blockingD / 2, 0, -depthM / 2);

        for (const sx of [-widthM / 2, widthM / 2]) {
          const sideHeel = new THREE.Mesh(heelGeom, materials.cedarFrame);
          sideHeel.position.set(sx, topPlateY, 0);
          sideHeel.castShadow = cast;
          sideHeel.receiveShadow = recv;
          roofGroup.add(sideHeel);
        }
      }

      const roofAssembly = new THREE.Group();
      roofAssembly.position.set(0, roofPivotY, 0);
      roofAssembly.rotation.x = -pitchRad;

      // Dark shadowed recessed underside soffit slab so clerestory windows show rich shaded timber depth (zero hollow sky glare!)
      if (!isSingleLine && !layers.cutaway) {
        const darkSoffit = new THREE.Mesh(
          new THREE.BoxGeometry(roofW - 0.08, 0.035, roofD - 0.08),
          materials.anodized,
        );
        darkSoffit.position.set(0, -0.015, 0);
        roofAssembly.add(darkSoffit);
      }

      // Exposed 2x6 structural oiled-cedar rafters at every 50" bay stile AND half-bay midpoints
      const rafterSteps = baysX * 2 + 1;
      for (let i = 0; i < rafterSteps; i++) {
        const rx = -widthM / 2 + (i / 2) * BAY_W;
        const rafter = new THREE.Mesh(
          new THREE.BoxGeometry(0.052, rafterH, roofD - 0.06),
          materials.cedarFrame,
        );
        rafter.position.set(rx, rafterLocalY, 0);
        rafter.castShadow = cast;
        rafter.receiveShadow = recv;
        roofAssembly.add(rafter);
      }

      // Exposed side overhang outriggers
      for (const sx of [-widthM / 2 - overhangX + 0.08, widthM / 2 + overhangX - 0.08]) {
        const endRafter = new THREE.Mesh(
          new THREE.BoxGeometry(0.052, rafterH, roofD - 0.06),
          materials.cedarFrame,
        );
        endRafter.position.set(sx, rafterLocalY, 0);
        endRafter.castShadow = cast;
        endRafter.receiveShadow = recv;
        roofAssembly.add(endRafter);
      }

      // Discrete 50-inch Modular Roof Cassettes synchronized 1:1 with BOM computeRoofRows()
      const normalizedRoofBays = normalizeRoofBays(baysX, config.roofBays);
      const roofRows = computeRoofRows(
        (baysZ > 0 ? baysZ : 1) * BAY_WIDTH_IN,
        config.specSystem === 'locked-timber' ? 90 : 98,
      );
      const roofPanelD = roofD / roofRows;
      for (let ix = 0; ix < baysX; ix++) {
        const rType: RoofBayType = normalizedRoofBays[ix] ?? 'ZN';
        const rx = -widthM / 2 + (ix + 0.5) * BAY_W;
        for (let iz = 0; iz < roofRows; iz++) {
          // Architectural Cutaway: open the front interior roof row so rooms, partitions & floors are unobstructed
          if (layers.cutaway && iz === roofRows - 1 && ix >= 1 && ix < baysX - 1) {
            continue;
          }
          const rz = -roofD / 2 + (iz + 0.5) * roofPanelD;
          const roofCassette = buildPhotorealisticRoofCassette(
            rType,
            BAY_W,
            roofPanelD,
            materials,
            cast,
            recv,
            { kind: 'roof', index: ix },
            refs.clickableMeshes,
          );
          roofCassette.position.set(rx, 0.036, rz);
          roofAssembly.add(roofCassette);
        }
      }

      // Eave overhang side wing trims matching corrugated zinc edge
      for (const sx of [-widthM / 2 - overhangX / 2, widthM / 2 + overhangX / 2]) {
        const wingZinc = new THREE.Mesh(
          new THREE.BoxGeometry(overhangX, 0.036, roofD),
          materials.zincRoof,
        );
        wingZinc.position.set(sx, 0.044, 0);
        wingZinc.castShadow = cast;
        wingZinc.receiveShadow = recv;
        roofAssembly.add(wingZinc);
      }

      // Crisp thin galvanized aluminum drip-edge flashing along front & side eaves (omitted across cutaway opening)
      if (!layers.cutaway) {
        const frontDrip = new THREE.Mesh(
          new THREE.BoxGeometry(roofW + 0.02, 0.054, 0.022),
          materials.zincTrim,
        );
        frontDrip.position.set(0, 0.038, roofD / 2);
        roofAssembly.add(frontDrip);
      }

      for (const sx of [-roofW / 2, roofW / 2]) {
        const sideDrip = new THREE.Mesh(
          new THREE.BoxGeometry(0.022, 0.054, roofD + 0.02),
          materials.zincTrim,
        );
        sideDrip.position.set(sx, 0.038, 0);
        roofAssembly.add(sideDrip);
      }

      roofGroup.add(roofAssembly);

      // Rear 6" half-round galvanized eaves gutter seated cleanly beneath the rear zinc drip edge
      const rearEaveY =
        roofPivotY + 0.036 * Math.cos(pitchRad) - (roofD / 2) * Math.sin(pitchRad);
      const gutterZ = -roofD / 2 - 0.05;
      const gutterY = rearEaveY - 0.055;
      const gutter = new THREE.Mesh(
        new THREE.CylinderGeometry(0.066, 0.066, roofW, 12, 1, false, 0, Math.PI),
        materials.gutterGalv,
      );
      gutter.rotation.z = Math.PI / 2;
      gutter.rotation.x = Math.PI;
      gutter.position.set(0, gutterY, gutterZ);
      roofGroup.add(gutter);

      // Galvanized downspout connected directly from rear eaves gutter via angled elbow drop
      const downpipeX = widthM / 2 + 0.18;
      const wallDownpipeZ = -depthM / 2 - 0.12;
      const dropStubH = 0.18;
      const dropStub = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.04, dropStubH, 10),
        materials.gutterGalv,
      );
      dropStub.position.set(downpipeX, gutterY - dropStubH / 2, gutterZ);
      roofGroup.add(dropStub);

      const elbowLen = Math.abs(wallDownpipeZ - gutterZ);
      const elbow = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.04, elbowLen, 10),
        materials.gutterGalv,
      );
      elbow.rotation.x = Math.PI / 2;
      elbow.position.set(downpipeX, gutterY - dropStubH, (gutterZ + wallDownpipeZ) / 2);
      roofGroup.add(elbow);

      const downpipeTopY = gutterY - dropStubH;
      const downpipeH = Math.max(0.2, downpipeTopY - (floorTopY - 0.14));
      const downpipe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.04, downpipeH, 10),
        materials.gutterGalv,
      );
      downpipe.position.set(
        downpipeX,
        downpipeTopY - downpipeH / 2,
        wallDownpipeZ,
      );
      roofGroup.add(downpipe);

      houseGroup.add(roofGroup);
      refs.animatedLayers.push({ obj: roofGroup, targetY: 0, order: 4 });
    }

    refs.requestRender();
  }, [config, layers, placementMode, hillsidePitchDeg, foundationOnly, engineReady]);

  // Smooth 4-Stage "Watch Go Up" Sequential Architectural Assembly Simulation
  useEffect(() => {
    if (!assemblyTrigger || !sceneRefs.current || foundationOnly) return;
    const refs = sceneRefs.current;
    const animLayers = refs.animatedLayers;
    if (animLayers.length === 0) return;

    const stages = [
      'Stage 1/4 · 50" Floor Cassettes & Curb',
      'Stage 2/4 · Lower 50" Wall Cassettes',
      'Stage 3/4 · Level 50×26" Clerestories',
      'Stage 4/4 · Exposed Rafters & Zinc Roof',
    ];

    const startTime = performance.now();
    const durationMs = 2400;
    let rafId = 0;
    let cancelled = false;
    let lastStageReported = -1;

    // Immediately seat initial hidden/elevated state so nothing hovers prematurely
    for (const item of animLayers) {
      item.obj.visible = item.order === 0;
      item.obj.position.y = item.targetY + (item.order === 0 ? 1.8 : 2.8);
    }
    setAssemblyHud({
      active: true,
      stageIdx: 0,
      stageLabel: stages[0],
      progressPct: 4,
    });
    refs.requestRender();

    const finish = () => {
      for (const item of animLayers) {
        item.obj.visible = true;
        item.obj.position.y = item.targetY;
      }
      refs.requestRender();
    };

    assemblyCancelRef.current = () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      setAssemblyHud((prev) => (prev.active ? { ...prev, active: false } : prev));
    };

    const step = (now: number) => {
      if (cancelled) return;
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);

      for (const item of animLayers) {
        // Map orders 0..4 smoothly across the 0..1 timeline
        const stageStart = item.order * 0.17;
        const stageSpan = 0.30;
        const localT = THREE.MathUtils.clamp((t - stageStart) / stageSpan, 0, 1);
        item.obj.visible = localT > 0.005;
        const eased = 1 - Math.pow(1 - localT, 3);
        const dropHeight = item.order === 0 ? 1.4 : item.order === 2 ? 1.8 : 2.8;
        item.obj.position.y = item.targetY + (1 - eased) * dropHeight;
      }

      const stageIdx = Math.min(3, Math.floor(t * 4));
      const pct = Math.round(t * 100);
      if (stageIdx !== lastStageReported || pct % 8 === 0 || t >= 1) {
        lastStageReported = stageIdx;
        setAssemblyHud({
          active: true,
          stageIdx,
          stageLabel: t >= 1 ? 'Assembly Complete · 50" Timber Envelope Locked' : stages[stageIdx],
          progressPct: pct,
        });
      }

      refs.requestRender();
      if (t < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        finish();
        window.setTimeout(() => {
          if (!cancelled) {
            setAssemblyHud((prev) => ({ ...prev, active: false }));
          }
        }, 1600);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      finish();
    };
  }, [assemblyTrigger, foundationOnly]);

  // Smooth Damped Exploded Assembly Inspector (0% assembled -> 100% exploded load-path inspection)
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs || foundationOnly) return;
    const animLayers = refs.animatedLayers;
    if (animLayers.length === 0) return;

    const clamped = THREE.MathUtils.clamp(explodedFactor, 0, 1);
    const layerLiftMap: Record<number, number> = {
      0: 0,
      1: 1.05,
      2: 1.05,
      3: 2.35,
      4: 3.65,
    };

    let rafId = 0;
    let cancelled = false;
    let lastTime = performance.now();

    const step = (now: number) => {
      if (cancelled) return;
      const dt = Math.min(0.05, Math.max(0.004, (now - lastTime) / 1000));
      lastTime = now;

      let stillMoving = false;
      for (const item of animLayers) {
        item.obj.visible = true;
        const goalY = item.targetY + (layerLiftMap[item.order] ?? item.order) * clamped;
        const nextY = THREE.MathUtils.damp(item.obj.position.y, goalY, 10, dt);
        if (Math.abs(nextY - goalY) > 0.004) {
          item.obj.position.y = nextY;
          stillMoving = true;
        } else {
          item.obj.position.y = goalY;
        }
      }

      refs.requestRender();
      if (stillMoving) {
        rafId = requestAnimationFrame(step);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [explodedFactor, foundationOnly, config, layers]);

  const hudHintText =
    config.presetId === 'one-piece'
      ? `Module 1×0 · 50 × ${config.specSystem === 'locked-timber' ? 90 : 98} × 3.5" standalone cassette (0 sq ft footprint) · Click to cycle infill`
      : foundationOnly
        ? 'Site & Foundation · Drag to orbit · Click any 50" Floor Cassette to swap'
        : explodedFactor > 0.02
          ? `Exploded Assembly (${Math.round(explodedFactor * 100)}%) · Inspect 50" load paths & M12 joinery · Click any cassette to swap`
          : layers.cutaway
            ? 'Architectural Cutaway · Front walls & front roof opened · Click any cassette to swap'
            : 'Drag to orbit · Scroll to zoom · Click any Roof, Upper, Lower, or Floor cassette to swap';

  return (
    <div className="relative w-full h-full select-none">
      <div
        ref={mountRef}
        tabIndex={0}
        aria-label="Interactive 3D architectural viewport. Drag or use arrow keys to orbit, scroll or pinch to zoom, click any cassette to swap."
        data-testid="house-3d-canvas"
        data-orbit-locked="false"
        data-render-backend={renderMeta.backend}
        data-fallback-reason={renderMeta.reason}
        data-quality-tier={renderMeta.qualityTier}
        data-camera-fov={String(renderMeta.liveFov)}
        data-load-pct={String(renderMeta.loadPct)}
        className="w-full h-full cursor-grab active:cursor-grabbing outline-none"
        style={{ touchAction: 'none' }}
      />
      {renderMeta.contextLost && (
        <div
          role="status"
          className="absolute inset-0 z-30 flex items-center justify-center bg-[#0B0C0D]/90 px-4 text-center"
        >
          <div className="max-w-xs rounded-2xl border border-white/15 bg-[#131314] px-5 py-4 text-xs text-[#F2F3F1] space-y-1.5 shadow-xl">
            <p className="font-semibold text-[#D9A77A]">Recovering 3D Graphics Context…</p>
            <p className="text-[#C4C7C5]">
              Your browser paused GPU access. Rendering will resume automatically once restored.
            </p>
          </div>
        </div>
      )}
      {renderMeta.loadPct > 0 && renderMeta.loadPct < 100 && (
        <div
          className="pointer-events-none absolute top-0 left-0 right-0 h-0.5 bg-white/10"
          aria-label="Loading high-resolution textures"
        >
          <div
            className="h-full bg-[#C8A464] transition-all duration-300"
            style={{ width: `${renderMeta.loadPct}%` }}
          />
        </div>
      )}
      {/* Soft Pill Google Carbon Floating HUD (Zero blue, zero backdrop-filter over WebGL!) */}
      {!hideOverlayHud && (
        <div className="pointer-events-none absolute top-3.5 left-3.5 right-3.5 flex flex-wrap items-center gap-2">
          <span className="px-3.5 py-1.5 rounded-full bg-[#131314]/92 border border-white/15 font-mono text-[11px] text-[#F2F3F1] shadow-md">
            {hudHintText}
          </span>
          {selectedBayLabel && (
            <span className="px-3.5 py-1.5 rounded-full bg-[#F2F3F1] text-[#131314] font-mono text-[11px] font-semibold shadow-md">
              {selectedBayLabel}
            </span>
          )}
        </div>
      )}

      {/* Live Watch Go Up Sequential Assembly Progress HUD (Google Carbon Rounded, Zero Blue) */}
      {assemblyHud.active && (
        <div
          data-testid="assembly-progress-hud"
          className="pointer-events-none absolute bottom-3.5 left-3.5 right-3.5 sm:right-auto sm:min-w-[330px] rounded-2xl bg-[#131314]/94 text-[#F2F3F1] border border-white/15 px-4 py-3 space-y-2 shadow-xl"
        >
          <div className="flex items-center justify-between gap-3 font-mono text-[11px]">
            <span className="text-[#D9A77A] font-semibold">{assemblyHud.stageLabel}</span>
            <span className="tabular-nums text-white">{assemblyHud.progressPct}%</span>
          </div>
          <div className="w-full h-2 rounded-full bg-[#282A2C] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#F2F3F1] transition-[width] duration-75"
              style={{ width: `${assemblyHud.progressPct}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Minimalist oiled-cedar architectural dining/veranda chair.
 */
function buildMinimalistTimberChair(materials: HouseMaterialBank, cast: boolean): THREE.Group {
  const grp = new THREE.Group();
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.036, 0.44), materials.furnitureWood);
  seat.position.set(0, 0.44, 0);
  seat.castShadow = cast;
  grp.add(seat);

  const back = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.032), materials.furnitureWood);
  back.position.set(0, 0.64, -0.2);
  back.rotation.x = -0.08;
  back.castShadow = cast;
  grp.add(back);

  for (const lx of [-0.19, 0.19]) {
    for (const lz of [-0.18, 0.18]) {
      const leg = new THREE.Mesh(
        new THREE.BoxGeometry(0.034, 0.44, 0.034),
        materials.furnitureWood,
      );
      leg.position.set(lx, 0.22, lz);
      grp.add(leg);
    }
  }
  return grp;
}

/**
 * Constructs a production-accurate 50-inch recessed 2x4 timber cassette with visible 0.502" dado recess,
 * crisp stile shadow joints, and type-specific architectural infill (SO, GL, LV, DR, SV).
 */
function buildPhotorealisticCassette(
  type: WallBayType,
  bayW: number,
  bayH: number,
  materials: HouseMaterialBank,
  cast: boolean,
  recv: boolean,
  clickMeta?: { kind?: 'lower'; side: WallSide; index: number },
  clickables?: THREE.Object3D[],
): THREE.Group {
  const grp = new THREE.Group();
  const stileW = 2.45 * INCH_TO_M; // Bold architectural oiled-cedar frame profile matching hero photo 1:1
  const gap = 0.008; // Crisp dark recessed shadow-line joint between edge-bolted 50" bays
  const w = bayW - gap;
  const d = CASSETTE_D;

  // Perimeter 2x4 Timber Chassis (Left Stile, Right Stile, Top Rail, Bottom Sill)
  const leftStile = new THREE.Mesh(new THREE.BoxGeometry(stileW, bayH, d), materials.cedarFrame);
  leftStile.position.set(-w / 2 + stileW / 2, bayH / 2, 0);
  leftStile.castShadow = cast;
  leftStile.receiveShadow = recv;
  grp.add(leftStile);

  const rightStile = new THREE.Mesh(new THREE.BoxGeometry(stileW, bayH, d), materials.cedarFrame);
  rightStile.position.set(w / 2 - stileW / 2, bayH / 2, 0);
  rightStile.castShadow = cast;
  rightStile.receiveShadow = recv;
  grp.add(rightStile);

  const innerW = w - stileW * 2;
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(innerW, stileW, d), materials.cedarFrame);
  topRail.position.set(0, bayH - stileW / 2, 0);
  topRail.castShadow = cast;
  topRail.receiveShadow = recv;
  grp.add(topRail);

  const botRail = new THREE.Mesh(new THREE.BoxGeometry(innerW, stileW, d), materials.cedarFrame);
  botRail.position.set(0, stileW / 2, 0);
  botRail.castShadow = cast;
  botRail.receiveShadow = recv;
  grp.add(botRail);

  const innerH = bayH - stileW * 2;

  if (type === 'SO' || type === 'SV') {
    // Subtle deterministic per-bay oiled cedar plywood tone variation across adjacent bays
    const plyVariants = materials.cedarPlyVariants;
    const baySalt = clickMeta ? getBayWoodTint(clickMeta.side, clickMeta.index) : 1;
    const vIdx = plyVariants.length > 0
      ? Math.min(plyVariants.length - 1, Math.max(0, Math.floor(((baySalt - 0.9) / 0.18) * plyVariants.length)))
      : 0;
    const plyMat = plyVariants[vIdx] ?? materials.cedarPly;

    // Recessed 1/2" oiled cedar plywood web seated cleanly inside the 0.502" dado groove
    const ply = new THREE.Mesh(
      new THREE.BoxGeometry(innerW + 0.012, innerH + 0.012, 0.022),
      plyMat,
    );
    ply.position.set(0, bayH / 2, 0.008);
    ply.castShadow = cast;
    ply.receiveShadow = recv;
    grp.add(ply);

    // Deep crisp dark architectural dado-groove ambient occlusion reveal strips around inner perimeter
    const aoThick = 0.028;
    for (const side of [-1, 1]) {
      const vAo = new THREE.Mesh(
        new THREE.PlaneGeometry(aoThick * 1.45, innerH),
        materials.dadoShadow,
      );
      vAo.position.set(side * (innerW / 2 - aoThick * 0.5), bayH / 2, 0.022);
      grp.add(vAo);

      const hAo = new THREE.Mesh(
        new THREE.PlaneGeometry(innerW, aoThick * 1.45),
        materials.dadoShadow,
      );
      hAo.position.set(0, bayH / 2 + side * (innerH / 2 - aoThick * 0.5), 0.022);
      grp.add(hAo);
    }

    if (type === 'SV') {
      // Exterior top & bottom horizontal louver vents matching rear elevation architecture
      const ventBackMat = materials.anodized;
      for (const ventCenterY of [bayH * 0.80, bayH * 0.22]) {
        const ventH = 0.28;
        const ventW = innerW * 0.78;
        const ventRecess = new THREE.Mesh(
          new THREE.BoxGeometry(ventW, ventH, 0.014),
          ventBackMat,
        );
        ventRecess.position.set(0, ventCenterY, 0.020);
        grp.add(ventRecess);

        const slatCount = 5;
        for (let s = 0; s < slatCount; s++) {
          const sy = ventCenterY - ventH / 2 + 0.032 + (s / (slatCount - 1)) * (ventH - 0.064);
          const slat = new THREE.Mesh(
            new THREE.BoxGeometry(ventW - 0.02, 0.026, 0.026),
            materials.cedarFrame,
          );
          slat.position.set(0, sy, 0.026);
          slat.rotation.x = 0.28;
          slat.castShadow = cast;
          grp.add(slat);
        }
      }

      // Refined interior oiled-cedar utility access panel with brushed stainless latch & slim shadow frame
      const accessDoor = new THREE.Mesh(
        new THREE.BoxGeometry(innerW * 0.62, innerH * 0.48, 0.016),
        materials.cedarFrame,
      );
      accessDoor.position.set(0, bayH * 0.46, -0.018);
      grp.add(accessDoor);

      const trimLine = new THREE.Mesh(
        new THREE.BoxGeometry(innerW * 0.64, 0.016, 0.018),
        materials.stainless,
      );
      trimLine.position.set(0, bayH * 0.46 + innerH * 0.24, -0.019);
      grp.add(trimLine);

      const latch = new THREE.Mesh(
        new THREE.BoxGeometry(0.032, 0.11, 0.014),
        materials.stainless,
      );
      latch.position.set(innerW * 0.24, bayH * 0.46, -0.028);
      grp.add(latch);
    }
  } else if (type === 'GL') {
    // Slim dark-bronze U-channel glazing rebate + unobstructed full-height clear tempered glass
    const rebate = 0.018;
    const mTop = new THREE.Mesh(
      new THREE.BoxGeometry(innerW, rebate, 0.042),
      materials.anodized,
    );
    mTop.position.set(0, bayH - stileW - rebate / 2, 0.004);
    grp.add(mTop);

    const mBot = new THREE.Mesh(
      new THREE.BoxGeometry(innerW, rebate, 0.042),
      materials.anodized,
    );
    mBot.position.set(0, stileW + rebate / 2, 0.004);
    grp.add(mBot);

    const mLeft = new THREE.Mesh(
      new THREE.BoxGeometry(rebate, innerH, 0.042),
      materials.anodized,
    );
    mLeft.position.set(-innerW / 2 + rebate / 2, bayH / 2, 0.004);
    grp.add(mLeft);

    const mRight = new THREE.Mesh(
      new THREE.BoxGeometry(rebate, innerH, 0.042),
      materials.anodized,
    );
    mRight.position.set(innerW / 2 - rebate / 2, bayH / 2, 0.004);
    grp.add(mRight);

    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(innerW - rebate * 2, innerH - rebate * 2, 0.012),
      materials.glass,
    );
    glass.position.set(0, bayH / 2, 0.004);
    grp.add(glass);
  } else if (type === 'LV') {
    // Rich dark interior backing + 24 dense tight horizontal oiled-cedar louver blades matching hero photo 1:1
    const meshBack = new THREE.Mesh(
      new THREE.BoxGeometry(innerW, innerH, 0.014),
      materials.louverScreen,
    );
    meshBack.position.set(0, bayH / 2, -0.026);
    grp.add(meshBack);

    const slatCount = 24;
    const step = innerH / slatCount;
    for (let s = 0; s < slatCount; s++) {
      const slat = new THREE.Mesh(
        new THREE.BoxGeometry(innerW - 0.004, 0.028, 0.072),
        materials.cedarLouver,
      );
      slat.position.set(0, stileW + step * (s + 0.5), 0.014);
      slat.rotation.x = 0.24;
      slat.castShadow = cast;
      slat.receiveShadow = recv;
      grp.add(slat);
    }
  } else if (type === 'DR') {
    // Pre-hung flush lighter honey-amber oiled-cedar solid wood door leaf matching hero photo
    const doorW = innerW - 0.024;
    const doorH = innerH - 0.016;

    const doorLeaf = new THREE.Mesh(
      new THREE.BoxGeometry(doorW, doorH, 0.046),
      materials.cedarDoorLeaf,
    );
    doorLeaf.position.set(0, stileW + doorH / 2 + 0.008, 0.008);
    doorLeaf.castShadow = cast;
    doorLeaf.receiveShadow = recv;
    grp.add(doorLeaf);

    // 3 Brushed Stainless Architectural Butt Hinges on left stile
    for (const hFrac of [0.16, 0.5, 0.84]) {
      const hinge = new THREE.Mesh(
        new THREE.CylinderGeometry(0.009, 0.009, 0.085, 8),
        materials.stainless,
      );
      hinge.position.set(-doorW / 2 - 0.004, stileW + doorH * hFrac, 0.032);
      grp.add(hinge);
    }

    // Minimalist Brushed Stainless Mortise Lever + Rosette
    const rosette = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.026, 0.012, 12),
      materials.stainless,
    );
    rosette.rotation.x = Math.PI / 2;
    rosette.position.set(doorW * 0.38, stileW + 0.96, 0.034);
    grp.add(rosette);

    const lever = new THREE.Mesh(
      new THREE.BoxGeometry(0.115, 0.018, 0.018),
      materials.stainless,
    );
    lever.position.set(doorW * 0.38 - 0.045, stileW + 0.96, 0.056);
    grp.add(lever);
  }

  // Shared invisible raycast proxy (zero per-rebuild material allocation!)
  if (clickMeta && clickables) {
    const proxy = new THREE.Mesh(
      new THREE.BoxGeometry(w, bayH, d + 0.03),
      materials.rayProxy,
    );
    proxy.position.set(0, bayH / 2, 0);
    proxy.userData = clickMeta;
    grp.add(proxy);
    clickables.push(proxy);
  }

  return grp;
}

/**
 * Strictly level 50x26x3.5 in upper clerestory timber cassette stacked flush over lower stiles.
 * Supports hot-swappable UG (Clear Glass), UL (Cedar Louvers), and US (Solid Cedar Ply) infill
 * with invariant outer dimensions.
 */
function buildPhotorealisticUpperClerestory(
  type: UpperBayType,
  bayW: number,
  upperH: number,
  materials: HouseMaterialBank,
  cast: boolean,
  recv: boolean,
  clickMeta?: { kind: 'upper'; side: WallSide; index: number },
  clickables?: THREE.Object3D[],
): THREE.Group {
  const grp = new THREE.Group();
  const stileW = 2.45 * INCH_TO_M; // Bold architectural stile width matching lower bays 1-to-1
  const gap = 0.008;
  const w = bayW - gap;
  const d = CASSETTE_D;

  // Perimeter 2x4 oiled-cedar compression chassis (all 4 members cast & receive shadow)
  const left = new THREE.Mesh(new THREE.BoxGeometry(stileW, upperH, d), materials.cedarFrame);
  left.position.set(-w / 2 + stileW / 2, upperH / 2, 0);
  left.castShadow = cast;
  left.receiveShadow = recv;
  grp.add(left);

  const right = new THREE.Mesh(new THREE.BoxGeometry(stileW, upperH, d), materials.cedarFrame);
  right.position.set(w / 2 - stileW / 2, upperH / 2, 0);
  right.castShadow = cast;
  right.receiveShadow = recv;
  grp.add(right);

  const innerW = w - stileW * 2;
  const top = new THREE.Mesh(new THREE.BoxGeometry(innerW, stileW, d), materials.cedarFrame);
  top.position.set(0, upperH - stileW / 2, 0);
  top.castShadow = cast;
  top.receiveShadow = recv;
  grp.add(top);

  const bot = new THREE.Mesh(new THREE.BoxGeometry(innerW, stileW, d), materials.cedarFrame);
  bot.position.set(0, stileW / 2, 0);
  bot.castShadow = cast;
  bot.receiveShadow = recv;
  grp.add(bot);

  const innerH = upperH - stileW * 2;
  if (type === 'US') {
    // Recessed 1/2" oiled-cedar plywood web seated inside the 0.502" dado groove (matching lower SO)
    const solidPly = new THREE.Mesh(
      new THREE.BoxGeometry(innerW + 0.012, innerH + 0.012, 0.022),
      materials.cedarPly,
    );
    solidPly.position.set(0, upperH / 2, 0.008);
    solidPly.castShadow = cast;
    solidPly.receiveShadow = recv;
    grp.add(solidPly);
  } else if (type === 'UL') {
    // Insect screen backing + 8 angled oiled-cedar weather-shedding louver blades matching lower LV density
    const screen = new THREE.Mesh(
      new THREE.BoxGeometry(innerW, innerH, 0.006),
      materials.louverScreen,
    );
    screen.position.set(0, upperH / 2, -0.022);
    grp.add(screen);
    const slatCount = 8;
    const step = innerH / slatCount;
    for (let s = 0; s < slatCount; s++) {
      const slat = new THREE.Mesh(
        new THREE.BoxGeometry(innerW - 0.006, 0.016, 0.062),
        materials.cedarLouver,
      );
      slat.position.set(0, stileW + step * (s + 0.5), 0.012);
      slat.rotation.x = 0.36;
      slat.castShadow = cast;
      slat.receiveShadow = recv;
      grp.add(slat);
    }
  } else {
    // Slim dark-bronze anodized 6063-T5 glazing U-channel + clear tempered glass (zero perimeter gap, matching lower GL)
    const rebate = 0.018;
    const mTop = new THREE.Mesh(
      new THREE.BoxGeometry(innerW, rebate, 0.042),
      materials.anodized,
    );
    mTop.position.set(0, upperH - stileW - rebate / 2, 0.004);
    grp.add(mTop);

    const mBot = new THREE.Mesh(
      new THREE.BoxGeometry(innerW, rebate, 0.042),
      materials.anodized,
    );
    mBot.position.set(0, stileW + rebate / 2, 0.004);
    grp.add(mBot);

    const mLeft = new THREE.Mesh(
      new THREE.BoxGeometry(rebate, innerH, 0.042),
      materials.anodized,
    );
    mLeft.position.set(-innerW / 2 + rebate / 2, upperH / 2, 0.004);
    grp.add(mLeft);

    const mRight = new THREE.Mesh(
      new THREE.BoxGeometry(rebate, innerH, 0.042),
      materials.anodized,
    );
    mRight.position.set(innerW / 2 - rebate / 2, upperH / 2, 0.004);
    grp.add(mRight);

    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(innerW - rebate * 2, innerH - rebate * 2, 0.012),
      materials.glass,
    );
    glass.position.set(0, upperH / 2, 0.004);
    grp.add(glass);
  }

  if (clickMeta && clickables) {
    const proxy = new THREE.Mesh(
      new THREE.BoxGeometry(w, upperH, d + 0.03),
      materials.rayProxy,
    );
    proxy.position.set(0, upperH / 2, 0);
    proxy.userData = clickMeta;
    grp.add(proxy);
    clickables.push(proxy);
  }

  return grp;
}

/**
 * Discrete 50-inch Modular Roof Cassette (RF: ZN Corrugated Zinc, SK Skylight, IN Insulated Cedar).
 * Strictly invariant 50-inch bay module width with crisp shadow seams and swappable infill.
 */
function buildPhotorealisticRoofCassette(
  type: RoofBayType,
  bayW: number,
  panelD: number,
  materials: HouseMaterialBank,
  cast: boolean,
  recv: boolean,
  clickMeta?: { kind: 'roof'; index: number },
  clickables?: THREE.Object3D[],
): THREE.Group {
  const grp = new THREE.Group();
  const gap = 0.012;
  const w = bayW - gap;
  const d = panelD - gap;
  const railW = 0.045;
  const h = 0.068;

  // Perimeter 2x4 cedar roof cassette chassis
  const leftRail = new THREE.Mesh(new THREE.BoxGeometry(railW, h, d), materials.cedarFrame);
  leftRail.position.set(-w / 2 + railW / 2, 0, 0);
  leftRail.castShadow = cast;
  grp.add(leftRail);

  const rightRail = new THREE.Mesh(new THREE.BoxGeometry(railW, h, d), materials.cedarFrame);
  rightRail.position.set(w / 2 - railW / 2, 0, 0);
  rightRail.castShadow = cast;
  grp.add(rightRail);

  const innerW = w - railW * 2;
  const frontRail = new THREE.Mesh(new THREE.BoxGeometry(innerW, h, railW), materials.cedarFrame);
  frontRail.position.set(0, 0, d / 2 - railW / 2);
  grp.add(frontRail);

  const backRail = new THREE.Mesh(new THREE.BoxGeometry(innerW, h, railW), materials.cedarFrame);
  backRail.position.set(0, 0, -d / 2 + railW / 2);
  grp.add(backRail);

  const innerD = d - railW * 2;
  if (type === 'SK') {
    // Structural Skylight Cassette: anodized glazing curb + clear tempered glass
    const skylightFrame = new THREE.Mesh(
      new THREE.BoxGeometry(innerW, 0.025, innerD),
      materials.glass,
    );
    skylightFrame.position.set(0, 0.018, 0);
    grp.add(skylightFrame);

    const mullion = new THREE.Mesh(
      new THREE.BoxGeometry(innerW, 0.032, 0.03),
      materials.anodized,
    );
    mullion.position.set(0, 0.022, 0);
    grp.add(mullion);
  } else if (type === 'IN') {
    // Insulated Oiled-Cedar Acoustic Roof Panel
    const cedarDeck = new THREE.Mesh(
      new THREE.BoxGeometry(w - 0.004, 0.044, d - 0.004),
      materials.cedarPly,
    );
    cedarDeck.position.set(0, 0.012, 0);
    cedarDeck.castShadow = cast;
    cedarDeck.receiveShadow = recv;
    grp.add(cedarDeck);
  } else {
    // Standard 26-ga Corrugated Galvanized Zinc Roof Cassette over cedar soffit ply
    const soffit = new THREE.Mesh(
      new THREE.BoxGeometry(innerW, 0.02, innerD),
      materials.cedarPly,
    );
    soffit.position.set(0, -0.016, 0);
    grp.add(soffit);

    const zincCap = new THREE.Mesh(
      new THREE.BoxGeometry(w, 0.028, d),
      materials.zincRoof,
    );
    zincCap.position.set(0, 0.022, 0);
    zincCap.castShadow = cast;
    zincCap.receiveShadow = recv;
    grp.add(zincCap);
  }

  if (clickMeta && clickables) {
    const proxy = new THREE.Mesh(
      new THREE.BoxGeometry(w, h + 0.04, d),
      materials.rayProxy,
    );
    proxy.userData = clickMeta;
    grp.add(proxy);
    clickables.push(proxy);
  }

  return grp;
}

/**
 * Discrete 50-inch Modular Floor Cassette (FL: PL Structural Ply, CD Cedar Deck, CN Honed Concrete Inlay).
 * Strictly invariant 50-inch bay module width with crisp perimeter framing and swappable deck surface.
 */
function buildPhotorealisticFloorCassette(
  type: FloorBayType,
  bayW: number,
  rowD: number,
  cassetteH: number,
  materials: HouseMaterialBank,
  cast: boolean,
  recv: boolean,
  clickMeta?: { kind: 'floor'; index: number },
  clickables?: THREE.Object3D[],
): THREE.Group {
  const grp = new THREE.Group();
  const gap = 0.008;
  const w = bayW - gap;
  const d = rowD - gap;
  const frameW = 0.042;

  const rim = new THREE.Mesh(
    new THREE.BoxGeometry(w, cassetteH * 0.72, d),
    materials.cedarFrame,
  );
  rim.position.set(0, -cassetteH * 0.14, 0);
  rim.castShadow = cast;
  rim.receiveShadow = recv;
  grp.add(rim);

  const deckMat =
    type === 'CD'
      ? materials.cedarLouver
      : type === 'CN'
        ? materials.interiorWarmFloor
        : materials.cedarPly;

  const topDeck = new THREE.Mesh(
    new THREE.BoxGeometry(w - frameW, cassetteH * 0.34, d - frameW),
    deckMat,
  );
  topDeck.position.set(0, cassetteH * 0.34, 0);
  topDeck.receiveShadow = recv;
  grp.add(topDeck);

  if (clickMeta && clickables) {
    const proxy = new THREE.Mesh(
      new THREE.BoxGeometry(w, cassetteH + 0.02, d),
      materials.rayProxy,
    );
    proxy.userData = clickMeta;
    grp.add(proxy);
    clickables.push(proxy);
  }

  return grp;
}
