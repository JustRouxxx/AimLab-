import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

let sphere: THREE.BufferGeometry | null = null;
let ring: THREE.BufferGeometry | null = null;
let human: { body: THREE.BufferGeometry; gear: THREE.BufferGeometry } | null = null;

const at = (g: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, rz = 0) =>
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz)), new THREE.Vector3(1, 1, 1)));

/** Mannequin d'entraînement : corps en polymère et équipement sombre. */
function humanGeometry() {
  if (human) return human;
  const cap = (r: number, l: number) => new THREE.CapsuleGeometry(r, l, 4, 12);
  const body = mergeGeometries([
    at(new THREE.SphereGeometry(0.115, 18, 14).scale(0.92, 1.16, 1), 0, 1.625, 0),
    at(cap(0.055, 0.06), 0, 1.47, 0),
    at(cap(0.155, 0.26).scale(1.18, 1, 0.72), 0, 1.22, 0),
    at(cap(0.135, 0.1).scale(1.12, 1, 0.8), 0, 0.96, 0),
    at(cap(0.055, 0.24), -0.245, 1.24, 0.02, 0, -0.16),
    at(cap(0.055, 0.24), 0.245, 1.24, 0.02, 0, 0.16),
    at(cap(0.047, 0.24), -0.2, 1.05, 0.14, -1.15, 0.45),
    at(cap(0.047, 0.24), 0.2, 1.05, 0.14, -1.15, -0.45),
    at(cap(0.08, 0.3), -0.1, 0.66, 0.01, 0, -0.03),
    at(cap(0.08, 0.3), 0.1, 0.66, 0.01, 0, 0.03),
    at(cap(0.058, 0.32), -0.115, 0.26, 0, 0, 0),
    at(cap(0.058, 0.32), 0.115, 0.26, 0, 0, 0),
  ].map((g) => g.toNonIndexed()))!;
  const gear = mergeGeometries([
    at(new THREE.BoxGeometry(0.36, 0.36, 0.27), 0, 1.24, 0),
    at(new THREE.BoxGeometry(0.09, 0.13, 0.06), -0.1, 1.13, 0.155),
    at(new THREE.BoxGeometry(0.09, 0.13, 0.06), 0.0, 1.13, 0.155),
    at(new THREE.BoxGeometry(0.09, 0.13, 0.06), 0.1, 1.13, 0.155),
    at(new THREE.SphereGeometry(0.135, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.52).scale(0.95, 1.08, 1.05), 0, 1.65, -0.01),
    at(new THREE.BoxGeometry(0.34, 0.06, 0.24), 0, 0.95, 0),
    at(new THREE.BoxGeometry(0.1, 0.09, 0.24), -0.115, 0.045, 0.04),
    at(new THREE.BoxGeometry(0.1, 0.09, 0.24), 0.115, 0.045, 0.04),
  ].map((g) => g.toNonIndexed()))!;
  human = { body, gear };
  return human;
}

const gearMaterial = new THREE.MeshStandardMaterial({ color: '#23272a', roughness: 0.85 });
const ringMaterial = new THREE.MeshStandardMaterial({ color: '#f2f3f4', roughness: 0.4, emissive: '#ffffff', emissiveIntensity: 0.25 });

export function buildTargetMesh(shape: 'sphere' | 'human', material: THREE.Material) {
  const g = new THREE.Group();
  if (shape === 'sphere') {
    sphere ??= new THREE.SphereGeometry(1, 28, 20);
    ring ??= new THREE.TorusGeometry(1.0, 0.045, 8, 40);
    g.add(new THREE.Mesh(sphere, material), new THREE.Mesh(ring, ringMaterial));
  } else {
    const h = humanGeometry();
    const body = new THREE.Mesh(h.body, material);
    const gear = new THREE.Mesh(h.gear, gearMaterial);
    g.add(body, gear);
  }
  return g;
}
