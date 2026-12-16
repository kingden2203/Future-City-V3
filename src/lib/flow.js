import * as THREE from 'three'

/** Additive shader with pulses travelling along uv.x (works for tubes and line segments). */
export function flowMaterial(color = '#ffd24a', speed = 0.35, freq = 2) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uCol: { value: new THREE.Color(color) }, uInt: { value: 1 }, uSpeed: { value: speed }, uFreq: { value: freq } },
    vertexShader: /* glsl */ `
      attribute float aSeed; varying vec2 vUv; varying float vSeed;
      void main() { vUv = uv; vSeed = aSeed; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform vec3 uCol; uniform float uInt; uniform float uSpeed; uniform float uFreq;
      varying vec2 vUv; varying float vSeed;
      void main() {
        float p = fract(vUv.x * uFreq - uTime * uSpeed + vSeed);
        float pulse = pow(1.0 - abs(p - 0.5) * 2.0, 6.0);
        float a = (0.10 + pulse * 0.9) * uInt;
        gl_FragColor = vec4(uCol * (0.6 + pulse * 2.2), a);
      }`,
  })
}
