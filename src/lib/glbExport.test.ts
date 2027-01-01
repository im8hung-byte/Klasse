import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { exportObjectToGlbArrayBuffer, isValidGlbBinary } from './glbExport.ts';

class NodeFileReaderShim {
  result: ArrayBuffer | null = null;
  onloadend: (() => void) | null = null;
  onerror: ((err: unknown) => void) | null = null;

  readAsArrayBuffer(blob: Blob): void {
    blob
      .arrayBuffer()
      .then((buf) => {
        this.result = buf;
        this.onloadend?.();
      })
      .catch((err) => {
        this.onerror?.(err);
      });
  }
}

test('exportObjectToGlbArrayBuffer produces valid binary glTF 2.0 header for modular cassette group', async () => {
  const prevFileReader = (globalThis as { FileReader?: unknown }).FileReader;
  if (typeof prevFileReader === 'undefined') {
    (globalThis as { FileReader?: unknown }).FileReader = NodeFileReaderShim;
  }

  const group = new THREE.Group();
  group.name = 'Klasse_Mini_4x3';
  const mat = new THREE.MeshStandardMaterial({
    color: 0x8b4a26,
    roughness: 0.45,
    metalness: 0.02,
  });
  const cassette = new THREE.Mesh(new THREE.BoxGeometry(1.27, 2.286, 0.0889), mat);
  cassette.name = 'Lower_front_0_SO';
  group.add(cassette);

  try {
    const glb = await exportObjectToGlbArrayBuffer(group);
    assert.equal(isValidGlbBinary(glb), true);
    assert.ok(glb.byteLength > 200);

    // Verify corrupted/empty buffers are rejected
    assert.equal(isValidGlbBinary(new ArrayBuffer(0)), false);
    assert.equal(isValidGlbBinary(new ArrayBuffer(32)), false);
  } finally {
    cassette.geometry.dispose();
    mat.dispose();
    if (typeof prevFileReader === 'undefined') {
      delete (globalThis as { FileReader?: unknown }).FileReader;
    }
  }
});

