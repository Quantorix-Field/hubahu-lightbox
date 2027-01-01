import * as THREE from "three";

const stage = document.querySelector(".stage");
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = v => Math.min(1, Math.max(0, v));
if (stage && !still) start().catch(() => document.querySelector("#intro")?.remove());

async function start() {
  await document.fonts.load('360px "Tiro Devanagari Hindi"', "हूबहू").catch(() => {});
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });

  // Read the word's pixels and turn them into 3D points
  const c = document.createElement("canvas");
  c.width = 1200; c.height = 600;
  const g = c.getContext("2d", { willReadFrequently: true });
  g.font = '360px "Tiro Devanagari Hindi", serif';
  g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText("हूबहू", 600, 300);
  const data = g.getImageData(0, 0, 1200, 600).data;
  const pos = [], seed = [];
  for (let y = 0; y < 600; y += 5)
    for (let x = 0; x < 1200; x += 5)
      if (data[(y * 1200 + x) * 4 + 3] > 128) {
        pos.push((x - 600) / 100, (300 - y) / 100, (Math.random() - 0.5) * 0.5);
        seed.push(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5);
      }
  let half = 1;
  for (let i = 0; i < pos.length; i += 3) half = Math.max(half, Math.abs(pos[i]));

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("seed", new THREE.Float32BufferAttribute(seed, 3));
  const uniforms = {
    uT: { value: 0 }, uA: { value: 0 }, uK: { value: 0 }, uS: { value: 100 },
    uCut: { value: half * 0.4 }, uP: { value: new THREE.Vector2(99, 99) }
  };
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute vec3 seed;
      uniform float uT, uA, uK, uS, uCut;
      uniform vec2 uP;
      varying vec3 vC;
      void main() {
        vec3 p = mix(seed * 18.0, position, uA);
        p.z += sin(uT * 1.5 + position.x * 1.6) * 0.18;
        vec2 d = p.xy - uP;
        float f = 1.0 - smoothstep(0.0, 1.3, length(d));
        p.xy += normalize(d + 0.001) * f * 0.7;
        p.z += f * 1.5;
        p += seed * uK * uK * 22.0;
        p.z += uK * uK * 10.0 * fract(seed.x * 7.0);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uS * (1.0 + f) / -mv.z;
        vC = position.x > uCut ? vec3(1.0, 0.25, 0.2) : vec3(1.0, 0.93, 0.8);
      }`,
    fragmentShader: `
      uniform float uK;
      varying vec3 vC;
      void main() {
        float r = length(gl_PointCoord - 0.5);
        if (r > 0.5) discard;
        gl_FragColor = vec4(vC, (1.0 - smoothstep(0.1, 0.5, r)) * (1.0 - uK));
      }`
  });
  const scene = new THREE.Scene();
  scene.add(new THREE.Points(geo, material));
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);

  const box = document.createElement("div");
  box.id = "intro";
  box.style.cssText = "position:absolute;inset:0;z-index:3;pointer-events:none;background:radial-gradient(circle at 50% 45%,#2a327f,#14184A 70%)";
  renderer.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%";
  const hint = document.createElement("p");
  hint.textContent = "Exactly the same. Scroll.";
  hint.style.cssText = "position:absolute;bottom:12%;width:100%;text-align:center;font:700 clamp(20px,3vw,34px) Besley,serif";
  box.append(renderer.domElement, hint);
  stage.append(box);
  document.querySelector("#story").style.height = "560svh";
  document.querySelector(".skip").style.zIndex = 4;

  let dist = 14;
  const resize = () => {
    const w = stage.clientWidth, h = stage.clientHeight;
    const dpr = Math.min(devicePixelRatio, 1.5);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    dist = Math.max(14, half * 2 / (0.728 * camera.aspect * 0.86));
    uniforms.uS.value = 0.08 * h * dpr * 1.374;
  };
  addEventListener("resize", resize);
  resize();

  const point = e => {
    const r = stage.getBoundingClientRect(), hh = dist * 0.364;
    uniforms.uP.value.set(
      ((e.clientX - r.left) / r.width * 2 - 1) * hh * camera.aspect,
      (1 - (e.clientY - r.top) / r.height * 2) * hh);
  };
  stage.addEventListener("pointermove", point);
  stage.addEventListener("pointerdown", point);

  let t0;
  renderer.setAnimationLoop(t => {
    t0 ??= t;
    const k = clamp(scrollY / (innerHeight * 0.6));
    box.style.opacity = 1 - clamp((k - 0.45) / 0.55);
    box.style.visibility = k >= 1 ? "hidden" : "visible";
    if (k >= 1) return;
    const a = clamp((t - t0) / 2400);
    uniforms.uA.value = 1 - Math.pow(1 - a, 3);
    uniforms.uK.value = k;
    uniforms.uT.value = t / 1000;
    camera.position.z = dist * (1 - 0.35 * k);
    renderer.render(scene, camera);
  });
}
