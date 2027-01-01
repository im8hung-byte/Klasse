import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';

export const GLB_MAGIC_UINT32 = 0x46546c67; // ASCII "glTF" little-endian

/**
 * Validates that an ArrayBuffer is a structurally sound binary glTF 2.0 (`.glb`) asset
 * by checking its magic bytes, version integer (2), and declared byte length.
 */
export function isValidGlbBinary(buffer: ArrayBuffer): boolean {
  if (!(buffer instanceof ArrayBuffer) || buffer.byteLength < 12) return false;
  const view = new DataView(buffer);
  const magic = view.getUint32(0, true);
  const version = view.getUint32(4, true);
  const declaredLen = view.getUint32(8, true);
  return magic === GLB_MAGIC_UINT32 && version === 2 && declaredLen === buffer.byteLength;
}

/**
 * Exports any live Three.js Object3D subtree (house cassettes + 15-ft detached garage +
 * anchors + PBR materials) into a standardized binary glTF 2.0 (`.glb`) ArrayBuffer
 * for standardized Web/AR/CAD delivery (`GLTFLoader`, AR Quick Look, and glTF 2.0 viewers).
 */
export function exportObjectToGlbArrayBuffer(
  root: THREE.Object3D,
  options?: { onlyVisible?: boolean; includeCustomExtensions?: boolean },
): Promise<ArrayBuffer> {
  const exporter = new GLTFExporter();
  return new Promise((resolve, reject) => {
    exporter.parse(
      root,
      (result) => {
        if (result instanceof ArrayBuffer) {
          resolve(result);
        } else {
          reject(new Error('Expected binary GLB ArrayBuffer from GLTFExporter.'));
        }
      },
      (err) => {
        reject(err instanceof Error ? err : new Error(String(err)));
      },
      {
        binary: true,
        onlyVisible: options?.onlyVisible ?? true,
        includeCustomExtensions: options?.includeCustomExtensions ?? false,
      },
    );
  });
}

/**
 * Triggers a browser file download of a binary `.glb` 3D scene exported directly from
 * the active studio configuration.
 */
export async function downloadGlbFromObject(
  root: THREE.Object3D,
  filename: string,
): Promise<{ byteLength: number; filename: string }> {
  const buffer = await exportObjectToGlbArrayBuffer(root);
  if (!isValidGlbBinary(buffer)) {
    throw new Error('Generated GLB binary failed glTF 2.0 header validation.');
  }
  const safeName = filename.toLowerCase().endsWith('.glb') ? filename : `${filename}.glb`;
  const blob = new Blob([buffer], { type: 'model/gltf-binary' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = safeName;
  a.click();
  URL.revokeObjectURL(url);
  return { byteLength: buffer.byteLength, filename: safeName };
}

type ActiveGlbExporter = ((filename: string) => Promise<{ byteLength: number; filename: string }>) | null;
let activeExporter: ActiveGlbExporter = null;

export function registerActiveGlbExporter(fn: ActiveGlbExporter): void {
  activeExporter = fn;
}

export function exportActiveHouseGlb(
  filename: string,
): Promise<{ byteLength: number; filename: string }> | null {
  return activeExporter ? activeExporter(filename) : null;
}

