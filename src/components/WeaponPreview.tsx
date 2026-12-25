import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { readPad } from '@/controls/InputManager';
import { createReflections } from '@/environments/sky';
import type { Lighting } from '@/environments/types';
import { buildWeapon } from '@/weapons/buildWeapon';
import type { WeaponId } from '@/weapons/catalog';

const STUDIO: Lighting = {
  sunDir: [0.4, 0.8, 0.6], sunColor: '#fff', sun: 0, skyColor: '#fff', groundColor: '#1a1c1e', hemi: 1, zenith: '#3b4248', horizon: '#6b747b', glow: '#fff', clouds: 0, fog: ['#000', 1, 2], exposure: 1, indoor: true,
};

/** Présentoir 3D : tourne seul, se manipule à la souris, au doigt ou au stick droit. */
export function WeaponPreview({ id }: { id: WeaponId }) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = host.current!;
    const canvas = document.createElement('canvas');
    canvas.className = 'absolute inset-0 h-full w-full cursor-grab touch-none active:cursor-grabbing';
    el.append(canvas);
    const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.9;
    const scene = new THREE.Scene();
    const env = createReflections(r, STUDIO);
    scene.environment = env.texture;
    const key = new THREE.DirectionalLight('#fff4e6', 2.6);
    key.position.set(1, 2, 1.5);
    const rim = new THREE.DirectionalLight('#bcd4ff', 2.2);
    rim.position.set(-1.5, 0.8, -1.5);
    scene.add(key, rim);
    const model = buildWeapon(id, false);
    const box = new THREE.Box3().setFromObject(model.root);
    const size = box.getSize(new THREE.Vector3());
    model.root.position.copy(box.getCenter(new THREE.Vector3())).negate();
    const pivot = new THREE.Group();
    pivot.add(model.root);
    scene.add(pivot);
    const cam = new THREE.PerspectiveCamera(26, 1, 0.01, 10);
    let yaw = Math.PI / 2 + 0.35;
    let pitch = 0.12;
    let idle = 0;
    const down = (e: PointerEvent) => canvas.setPointerCapture(e.pointerId);
    const move = (e: PointerEvent) => {
      if (!canvas.hasPointerCapture(e.pointerId)) return;
      yaw += e.movementX * 0.008;
      pitch = Math.max(-0.9, Math.min(0.9, pitch + e.movementY * 0.006));
      idle = 0;
    };
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    const resize = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (!w || !h) return;
      r.setPixelRatio(Math.min(devicePixelRatio, 2));
      r.setSize(w, h, false);
      cam.aspect = w / h;
      const need = Math.max(size.z / 2 / cam.aspect, size.y * 0.75) + 0.02;
      cam.position.z = need / Math.tan((13 * Math.PI) / 180) + 0.1;
      cam.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    let raf = 0;
    let last = performance.now();
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.1, (t - last) / 1000);
      last = t;
      const x = readPad()?.axes[2] ?? 0;
      if (Math.abs(x) > 0.15) {
        yaw += x * dt * 3;
        idle = 0;
      }
      idle += dt;
      if (idle > 1.5) yaw += dt * 0.22;
      pivot.rotation.set(pitch, yaw, 0);
      r.render(scene, cam);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      model.dispose();
      env.dispose();
      r.dispose();
      canvas.remove();
    };
  }, [id]);
  return <div ref={host} className="absolute inset-0" />;
}
