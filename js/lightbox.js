import * as THREE from "three";
import { RoomEnvironment } from "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/environments/RoomEnvironment.js";

const $ = s => document.querySelector(s);
const story = $("#story"), stage = $(".stage"), canvas = $("#scene");
const beats = [...document.querySelectorAll(".beat")];
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = v => Math.min(1, Math.max(0, v));
const ease = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

function texture(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d"));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const radial = stops => texture(512, 512, g => {
  const r = g.createRadialGradient(256, 256, 0, 256, 256, 256);
  stops.forEach(([at, color]) => r.addColorStop(at, color));
  g.fillStyle = r; g.fillRect(0, 0, 512, 512);
});

function rounded(w, h, r, depth, material) {
  const x = -w / 2, y = -h / 2, s = new THREE.Shape();
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth, bevelThickness: 0.1, bevelSize: 0.08, bevelSegments: 4 }), material);
}

async function start(renderer) {
  await Promise.all([
    document.fonts.load('700 110px "Courier Prime"'),
    document.fonts.load('40px "DM Sans"')
  ]).catch(() => {});

  const gl = renderer.getContext();
  const maxDim = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), gl.getParameter(gl.MAX_RENDERBUFFER_SIZE));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  const key = new THREE.DirectionalLight(0xffffff, 1.5);
  key.position.set(-3, 4, 6);
  scene.add(key);
  const stack = new THREE.Group();
  scene.add(stack);

  const metal = new THREE.MeshStandardMaterial({ color: 0x9aa3c7, metalness: 0.9, roughness: 0.28 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1b1f45, metalness: 0.6, roughness: 0.4 });
  const red = new THREE.MeshStandardMaterial({ color: 0xe8392e, emissive: 0xe8392e, emissiveIntensity: 0.35, roughness: 0.3 });

  // The lightbox
  const box = new THREE.Group();
  stack.add(box);
  const body = rounded(7.5, 5.1, 0.35, 0.4, dark);
  body.position.z = -0.58;
  const rim = rounded(7.25, 4.85, 0.28, 0.02, metal);
  rim.position.z = -0.18;
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(6.85, 4.45), new THREE.MeshBasicMaterial({
    map: radial([[0, "#ffffff"], [0.6, "#fff6df"], [1, "#cfdcff"]]), toneMapped: false
  }));
  glass.position.z = -0.045;
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(14, 11), new THREE.MeshBasicMaterial({
    map: radial([[0, "rgba(255,236,190,.85)"], [0.45, "rgba(150,170,255,.35)"], [1, "rgba(0,0,0,0)"]]),
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
  }));
  halo.position.z = -0.9;
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 16), red);
  led.position.set(3.1, -2.39, -0.04);
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.14, 32), metal);
  knob.rotation.x = Math.PI / 2;
  knob.position.set(2.65, -2.39, -0.04);
  box.add(halo, body, rim, glass, led, knob);

  // Specimen documents
  let charW = 66;
  function sheet(title, name, titleY) {
    const map = texture(1024, 640, g => {
      g.fillStyle = "#F8FAFF"; g.fillRect(0, 0, 1024, 640);
      g.fillStyle = "#3B4595"; g.fillRect(0, 0, 26, 640);
      g.strokeStyle = "rgba(59,69,149,.13)"; g.lineWidth = 2;
      for (let r = 30; r <= 110; r += 10) { g.beginPath(); g.arc(880, 120, r, 0, 7); g.stroke(); }
      g.save(); g.translate(620, 500); g.rotate(-0.3);
      g.fillStyle = "rgba(232,57,46,.13)"; g.font = '700 100px "Courier Prime"'; g.fillText("SPECIMEN", -250, 0); g.restore();
      g.fillStyle = "#5A6085"; g.font = '40px "DM Sans"'; g.fillText(title, 80, titleY);
      g.font = '30px "DM Sans"'; g.fillText("Name", 80, 262);
      g.fillText("Date of birth", 80, 440); g.fillText("Father's name", 420, 440);
      g.fillStyle = "#14184A"; g.font = '700 110px "Courier Prime"'; g.fillText(name, 80, 360);
      charW = g.measureText("M").width;
      g.font = '700 38px "Courier Prime"'; g.fillText("04/07/2009", 80, 490); g.fillText("RAKESH PRASAD", 420, 490);
      for (let x = 80, i = 0; x < 480; x += 8 + (i % 3) * 5, i++) g.fillRect(x, 540, 3 + (i % 4), 55);
    });
    const geo = new THREE.PlaneGeometry(6.4, 4);
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }));
    mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: 0x8c97c9 })));
    stack.add(mesh);
    return mesh;
  }

  const sheets = [
    sheet("Bank passbook", "PRIYA KUMARI", 200),
    sheet("Class 10 marksheet", "PRIYA KUMARI", 145),
    sheet("Aadhaar", "PRIYA KUMAR", 90)
  ];
  const front = sheets[2];
  const gx = (80 + 11.5 * charW - 512) / 160, gy = -0.04;

  const letter = new THREE.Group();
  [[0.09, 0.42, 0], [0.3, 0.08, 0.17], [0.3, 0.08, -0.17]].forEach(([w, h, y]) => {
    const part = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.22), red);
    part.position.y = y;
    letter.add(part);
  });
  const outline = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.37, 48),
    new THREE.MeshBasicMaterial({ color: 0xe8392e, transparent: true, depthWrite: false }));
  outline.position.set(gx, gy, 0.02);
  front.add(letter, outline);

  // Loupe that follows the mouse or finger
  const loupe = new THREE.Group();
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.55, 48),
    new THREE.MeshBasicMaterial({ color: 0xbfd0ff, transparent: true, opacity: 0.12, depthWrite: false }));
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 1, 24), dark);
  handle.position.set(0.76, -0.76, 0);
  handle.rotation.z = Math.PI / 4;
  loupe.add(new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.06, 20, 64), metal), lens, handle);
  loupe.visible = false;
  scene.add(loupe);

  // Dust in the light
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.Float32BufferAttribute(
    Array.from({ length: 160 }, () => [(Math.random() - 0.5) * 10, (Math.random() - 0.5) * 7, Math.random() * 2.5]).flat(), 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
    map: radial([[0, "#fff"], [1, "rgba(255,255,255,0)"]]), size: 0.09, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
  }));
  stack.add(dust);

  const ptr = new THREE.Vector2(9, 9);
  const point = e => {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    ptr.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2);
  };
  stage.addEventListener("pointermove", point);
  stage.addEventListener("pointerdown", point);

  const resize = () => {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth < 800 ? 1.5 : 2, maxDim / Math.max(w, h)));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(stage);
  resize();

  const ray = new THREE.Raycaster();
  let visible = true, p = 0, lift = 0;
  new IntersectionObserver(([e]) => visible = e.isIntersecting).observe(stage);

  renderer.setAnimationLoop(t => {
    if (!visible) return;
    const r = story.getBoundingClientRect();
    const goal = clamp(-r.top / (r.height - stage.clientHeight));
    p += (goal - p) * (still ? 1 : 0.09);
    const s = ease(0.08, 0.5, p), z = ease(0.58, 0.9, p), on = ease(0.15, 0.55, p), u = 1 - s;

    const a = camera.aspect, wide = a > 1.15;
    const spreadD = wide ? Math.max(17.5, 16 / (0.728 * a)) : Math.max(22.5, 9.6 / (0.728 * a));
    const stackD = wide ? Math.max(14, 14.6 / (0.728 * a)) : Math.max(16, 8.3 / (0.728 * a));
    const d = (spreadD * u + stackD * s) * (1 - (wide ? 0.1 : 0.02) * z);
    const halfH = d * 0.364, halfW = halfH * a;
    camera.position.z = d;
    stack.position.set(wide ? halfW * 0.42 : 0, wide ? -halfH * 0.14 * u : -halfH * (0.34 - 0.14 * s), 0);
    const active = Math.abs(ptr.x) <= 1 && Math.abs(ptr.y) <= 1;
    const px = active && !still ? ptr.x : 0, py = active && !still ? ptr.y : 0;
    stack.rotation.set(-0.12 - py * 0.07, px * 0.14 - 0.08 * u, 0);

    box.position.set(0, -0.5 * u, -2.6 * u);
    box.rotation.x = -0.45 * u;
    glass.material.color.setScalar(0.16 + 0.84 * on);
    halo.material.opacity = 0.12 + 0.88 * on;
    dust.material.opacity = 0.2 + 0.6 * on;
    dust.rotation.z = still ? 0 : Math.sin(t / 5000) * 0.08;

    const idle = still ? 0 : Math.sin(t / 1200) * 0.1;
    sheets.forEach((m, i) => {
      const k = i - 1;
      m.position.set(k * 0.7 * u, -k * 2.5 * u + k * idle * u, k * (1.2 * u + 0.05) + 0.06 * s);
      m.rotation.set(-0.5 * u, 0.45 * u, 0.12 * u);
      m.material.opacity = 1 - 0.45 * s;
    });

    stack.updateMatrixWorld();
    camera.updateMatrixWorld();
    const v = front.localToWorld(new THREE.Vector3(gx, gy, 0)).project(camera);
    const near = clamp(1.6 - Math.hypot((ptr.x - v.x) * a, ptr.y - v.y) * 4);
    lift += (Math.max(z, near) - lift) * (still ? 1 : 0.1);
    letter.position.set(gx, gy, 0.15 + lift * 1.5);
    letter.scale.setScalar(0.001 + lift * 1.3);
    letter.rotation.y = lift * (0.6 + (still ? 0 : Math.sin(t / 900) * 0.25));
    outline.material.opacity = Math.max(s, near);
    outline.scale.setScalar(1 + (still ? 0 : Math.sin(t / 400) * 0.06));

    loupe.visible = active;
    if (active) {
      ray.setFromCamera(ptr, camera);
      ray.ray.at((2 - ray.ray.origin.z) / ray.ray.direction.z, loupe.position);
    }
    renderer.render(scene, camera);

    const now = p < 0.28 ? 0 : p < 0.68 ? 1 : 2;
    beats.forEach((b, i) => b.classList.toggle("on", i === now));
  });
}

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); }
catch { document.documentElement.classList.add("flat"); }
if (renderer) start(renderer);
