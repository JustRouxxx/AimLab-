import * as THREE from 'three';
import type { Lighting } from './types';

/** Voûte céleste procédurale : dégradé, halo solaire et nuages. */
export function createSky(l: Lighting) {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      zenith: { value: new THREE.Color(l.zenith) },
      horizon: { value: new THREE.Color(l.horizon) },
      glow: { value: new THREE.Color(l.glow) },
      sun: { value: new THREE.Vector3(...l.sunDir).normalize() },
      clouds: { value: l.clouds },
    },
    vertexShader: `varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position,1.0); gl_Position = p.xyww; }`,
    fragmentShader: `
      varying vec3 d; uniform vec3 zenith, horizon, glow, sun; uniform float clouds;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      float fbm(vec2 p){ float s=0.0,a=0.5; for(int i=0;i<4;i++){ s+=a*n(p); p=p*2.03+7.1; a*=0.5; } return s; }
      void main(){
        vec3 v = normalize(d); float y = max(v.y, 0.0);
        vec3 c = mix(horizon, zenith, pow(y, 0.55));
        float s = max(dot(v, sun), 0.0);
        c += glow * (pow(s, 6.0)*0.18 + pow(s, 90.0)*0.5);
        if (v.y > 0.02 && clouds > 0.0) {
          vec2 p = v.xz / (v.y + 0.18) * 1.4;
          float k = smoothstep(0.42, 0.85, fbm(p)) * clouds * smoothstep(0.02, 0.3, v.y);
          c = mix(c, mix(horizon, glow, 0.35 + 0.4*pow(s,3.0)), k * 0.75);
        }
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return mesh;
}

/** Carte de reflets, calculée une fois à partir du ciel (ou d'un plafonnier en intérieur). */
export function createReflections(renderer: THREE.WebGLRenderer, l: Lighting) {
  const scene = new THREE.Scene();
  const sky = createSky(l);
  sky.scale.setScalar(50);
  scene.add(sky);
  const add = (w: number, h: number, x: number, y: number, z: number, i: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(i, i, i), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    scene.add(m);
  };
  const floor = new THREE.Mesh(new THREE.CircleGeometry(40, 24), new THREE.MeshBasicMaterial({ color: l.groundColor }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -4;
  scene.add(floor);
  if (l.indoor || l.sun < 1) {
    add(5, 1.2, -4, 6, -2, 9);
    add(5, 1.2, 4, 6, 2, 9);
    add(1.5, 5, 9, 2, 0, 3);
  } else add(4, 4, l.sunDir[0] * 12, l.sunDir[1] * 12, l.sunDir[2] * 12, 14);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(scene, 0.03, 0.1, 100);
  pmrem.dispose();
  scene.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    }
  });
  return target;
}
