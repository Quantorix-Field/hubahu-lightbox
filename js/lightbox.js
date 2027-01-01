import * as THREE from "three";

const $ = s => document.querySelector(s);
const story = $("#story"), stage = $(".stage"), canvas = $("#scene"), lamp = $("#lamp");
const beats = [...document.querySelectorAll(".beat")];
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = v => Math.min(1, Math.max(0, v));
const ease = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); }
catch { document.documentElement.classList.add("flat"); }
if (renderer) start();

async function start() {
  await Promise.all([
    document.fonts.load('700 110px "Courier Prime"'),
    document.fonts.load('40px "DM Sans"')
  ]).catch(() => {});

  const gl = renderer.getContext();
  const maxDim = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), gl.getParameter(gl.MAX_RENDERBUFFER_SIZE));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  const key = new THREE.DirectionalLight(0xffffff, 2);
  key.position.set(-3, 4, 6);
  scene.add(key, new THREE.AmbientLight(0xffffff, 1.2));
  const stack = new THREE.Group();
  scene.add(stack);

  let charW = 66;
  function sheet(title, name, titleY) {
    const c = document.createElement("canvas");
    c.width = 1024; c.height = 640;
    const g = c.getContext("2d");
    g.fillStyle = "#F8FAFF"; g.fillRect(0, 0, 1024, 640);
    g.fillStyle = "#5A6085"; g.font = '40px "DM Sans"'; g.fillText(title, 80, titleY);
    g.fillStyle = "#14184A"; g.font = '700 110px "Courier Prime"'; g.fillText(name, 80, 360);
    charW = g.measureText("M").width;
    g.fillStyle = "#C9D0EA";
    [760, 620, 700].forEach((w, i) => g.fillRect(80, 440 + i * 60, w, 14));
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    const geo = new THREE.PlaneGeometry(6.4, 4);
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
    mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: 0x8c97c9 })));
    stack.add(mesh);
    return mesh;
  }

  const sheets = [
    sheet("Bank passbook, specimen", "PRIYA KUMARI", 210),
    sheet("Class 10 marksheet, specimen", "PRIYA KUMARI", 150),
    sheet("Aadhaar, specimen", "PRIYA KUMAR", 90)
  ];
  const front = sheets[2];
  const gx = (80 + 11.5 * charW - 512) / 160, gy = -0.04;

  const red = new THREE.MeshStandardMaterial({ color: 0xe8392e, emissive: 0xe8392e, emissiveIntensity: 0.15 });
  const letter = new THREE.Group();
  [[0.09, 0.42, 0], [0.3, 0.08, 0.17], [0.3, 0.08, -0.17]].forEach(([w, h, y]) => {
    const part = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.22), red);
    part.position.y = y;
    letter.add(part);
  });
  const corners = [[-0.23, -0.3], [0.23, -0.3], [0.23, 0.3], [-0.23, 0.3]]
    .map(([x, y]) => new THREE.Vector3(gx + x, gy + y, 0.02));
  const outline = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(corners),
    new THREE.LineBasicMaterial({ color: 0xe8392e, transparent: true })
  );
  front.add(letter, outline);

  const ptr = new THREE.Vector2(9, 9);
  const point = e => {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const x = e.clientX - r.left, y = e.clientY - r.top;
    ptr.set(x / r.width * 2 - 1, 1 - y / r.height * 2);
    lamp.style.transform = `translate(${x}px, ${y}px)`;
    lamp.style.opacity = 1;
  };
  stage.addEventListener("pointermove", point);
  stage.addEventListener("pointerdown", point);

  const resize = () => {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(devicePixelRatio, innerWidth < 800 ? 1.5 : 2, maxDim / Math.max(w, h));
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(stage);
  resize();

  let visible = true, p = 0, lift = 0;
  new IntersectionObserver(([e]) => visible = e.isIntersecting).observe(stage);

  renderer.setAnimationLoop(t => {
    if (!visible) return;
    const r = story.getBoundingClientRect();
    const goal = clamp(-r.top / (r.height - stage.clientHeight));
    p += (goal - p) * (still ? 1 : 0.09);
    const s = ease(0.08, 0.5, p), z = ease(0.58, 0.9, p);

    const a = camera.aspect, wide = a > 1.15;
    const spreadD = wide ? Math.max(17.5, 16 / (0.728 * a)) : Math.max(22.5, 9.2 / (0.728 * a));
    const stackD = wide ? Math.max(14, 14.4 / (0.728 * a)) : Math.max(16, 7.2 / (0.728 * a));
    const d = (spreadD * (1 - s) + stackD * s) * (1 - (wide ? 0.14 : 0.05) * z);
    const halfH = d * 0.364, halfW = halfH * a;
    camera.position.z = d;
    stack.position.set(wide ? halfW * (0.43 - 0.015 * z) : 0, wide ? -halfH * (0.14 * (1 - s)) : -halfH * (0.34 - 0.14 * s), 0);
    const active = Math.abs(ptr.x) <= 1 && !still;
    stack.rotation.y = active ? ptr.x * 0.1 : 0;
    stack.rotation.x = active ? -ptr.y * 0.06 : 0;

    const u = 1 - s, idle = still ? 0 : Math.sin(t / 1200) * 0.1;
    sheets.forEach((m, i) => {
      const k = i - 1;
      m.position.set(k * 0.7 * u, -k * (2.5 * u) + k * idle * u, k * (1.2 * u + 0.12));
      m.rotation.set(-0.5 * u, 0.45 * u, 0.12 * u);
      m.material.opacity = 1 - 0.45 * s;
    });

    stack.updateMatrixWorld();
    camera.updateMatrixWorld();
    const v = front.localToWorld(new THREE.Vector3(gx, gy, 0)).project(camera);
    const near = clamp(1.6 - Math.hypot((ptr.x - v.x) * a, ptr.y - v.y) * 4);
    lift += (Math.max(z, near) - lift) * (still ? 1 : 0.1);
    letter.position.set(gx, gy, 0.15 + lift * 1.6);
    letter.scale.setScalar(0.001 + lift * 1.25);
    letter.rotation.y = lift * (0.6 + (still ? 0 : Math.sin(t / 900) * 0.25));
    outline.material.opacity = Math.max(s, near);
    renderer.render(scene, camera);

    const now = p < 0.28 ? 0 : p < 0.68 ? 1 : 2;
    beats.forEach((b, i) => b.classList.toggle("on", i === now));
  });
}
