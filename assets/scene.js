// Orbital Academy hero: a small 3D scene (planet, orbital station, engine satellites, stars).
import * as THREE from "./three.module.min.js";

const host = document.getElementById("scene");
const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function supportsWebGL() {
  try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch (e) { return false; }
}

if (host && supportsWebGL()) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  host.appendChild(renderer.domElement);
  host.classList.add("ready");

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200);
  camera.position.set(0, 0.6, 8.2);

  // light
  scene.add(new THREE.AmbientLight(0x8a7aa8, 0.55));
  const sun = new THREE.DirectionalLight(0xfff1e6, 2.4);
  sun.position.set(-5, 3, 4);
  scene.add(sun);
  const rim = new THREE.DirectionalLight(0x66b1ce, 1.4);
  rim.position.set(5, -1, -4);
  scene.add(rim);

  // procedural planet texture (plum / navy bands with soft noise)
  function planetTexture() {
    const w = 1024, h = 512, c = document.createElement("canvas");
    c.width = w; c.height = h;
    const g = c.getContext("2d");
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, "#2a1440"); grad.addColorStop(0.25, "#6b1f49"); grad.addColorStop(0.45, "#903163");
    grad.addColorStop(0.55, "#b2324b"); grad.addColorStop(0.7, "#4d1434"); grad.addColorStop(1, "#1b2550");
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 70; i++) {               // soft bands
      const y = rnd() * h, bh = 4 + rnd() * 26;
      g.fillStyle = `rgba(${200 + rnd() * 55 | 0},${150 + rnd() * 80 | 0},${190 + rnd() * 60 | 0},${0.04 + rnd() * 0.08})`;
      g.beginPath();
      g.moveTo(0, y);
      for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x / 90 + i) * 6);
      g.lineTo(w, y + bh); g.lineTo(0, y + bh); g.fill();
    }
    for (let i = 0; i < 9; i++) {                // storms
      const x = rnd() * w, y = h * 0.25 + rnd() * h * 0.5, r = 8 + rnd() * 22;
      const sg = g.createRadialGradient(x, y, 0, x, y, r * 2);
      sg.addColorStop(0, "rgba(255,220,235,0.35)"); sg.addColorStop(1, "rgba(255,220,235,0)");
      g.fillStyle = sg; g.beginPath(); g.ellipse(x, y, r * 2.2, r, 0, 0, Math.PI * 2); g.fill();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }

  const world = new THREE.Group();
  world.rotation.z = -0.32;
  scene.add(world);

  const planet = new THREE.Mesh(new THREE.SphereGeometry(1.45, 96, 64),
    new THREE.MeshStandardMaterial({ map: planetTexture(), roughness: 0.85, metalness: 0.05 }));
  world.add(planet);

  // atmosphere (fresnel glow)
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(1.62, 64, 48), new THREE.ShaderMaterial({
    transparent: true, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false,
    uniforms: { c: { value: new THREE.Color(0xd77bb0) } },
    vertexShader: "varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }",
    fragmentShader: "uniform vec3 c; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 2.2); gl_FragColor = vec4(c, f*0.9); }",
  }));
  world.add(atmo);

  // particle ring
  const ringN = 2600, rp = new Float32Array(ringN * 3), rc = new Float32Array(ringN * 3);
  const ca = new THREE.Color(0xf3c6dc), cb = new THREE.Color(0x66b1ce);
  for (let i = 0; i < ringN; i++) {
    const a = Math.random() * Math.PI * 2, r = 2.05 + Math.pow(Math.random(), 0.7) * 0.95;
    rp[i * 3] = Math.cos(a) * r; rp[i * 3 + 1] = (Math.random() - 0.5) * 0.05; rp[i * 3 + 2] = Math.sin(a) * r;
    const col = ca.clone().lerp(cb, Math.random()); rc.set([col.r, col.g, col.b], i * 3);
  }
  const ringGeo = new THREE.BufferGeometry();
  ringGeo.setAttribute("position", new THREE.BufferAttribute(rp, 3));
  ringGeo.setAttribute("color", new THREE.BufferAttribute(rc, 3));
  const ring = new THREE.Points(ringGeo, new THREE.PointsMaterial({ size: 0.022, vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false }));
  ring.rotation.x = 0.42;
  world.add(ring);

  // orbital station (built from primitives)
  function station() {
    const g = new THREE.Group();
    const white = new THREE.MeshStandardMaterial({ color: 0xf2eef5, roughness: 0.4, metalness: 0.6 });
    const panel = new THREE.MeshStandardMaterial({ color: 0x2c4a9a, roughness: 0.3, metalness: 0.8, emissive: 0x0b1840, emissiveIntensity: 0.6 });
    const accent = new THREE.MeshStandardMaterial({ color: 0xb2324b, roughness: 0.5, metalness: 0.3, emissive: 0x4d1434, emissiveIntensity: 0.5 });
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.42, 16), white); core.rotation.z = Math.PI / 2; g.add(core);
    const hub = new THREE.Mesh(new THREE.SphereGeometry(0.1, 20, 16), accent); g.add(hub);
    const torus = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 12, 40), white); torus.rotation.y = Math.PI / 2; g.add(torus);
    for (const s of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.26), white); arm.position.set(s * 0.21, 0, 0); arm.rotation.y = Math.PI / 2; g.add(arm);
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.008, 0.16), panel); p.position.set(s * 0.45, 0, 0); g.add(p);
    }
    const light = new THREE.PointLight(0xff6fa8, 1.2, 1.5); g.add(light);
    return g;
  }
  const st = station();
  const stOrbit = new THREE.Group(); stOrbit.rotation.set(0.5, 0, 0.25); world.add(stOrbit);
  st.scale.setScalar(1.15); stOrbit.add(st);
  // dashed orbit path for the station
  const pathPts = []; for (let i = 0; i <= 128; i++) { const a = i / 128 * Math.PI * 2; pathPts.push(new THREE.Vector3(Math.cos(a) * 3.25, 0, Math.sin(a) * 3.25)); }
  const path = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pathPts), new THREE.LineDashedMaterial({ color: 0xe9b7d1, dashSize: 0.08, gapSize: 0.08, transparent: true, opacity: 0.45 }));
  path.computeLineDistances(); stOrbit.add(path);

  // six "engine" satellites, one per algorithm, on their own orbit
  const satOrbit = new THREE.Group(); satOrbit.rotation.set(-0.35, 0, -0.5); world.add(satOrbit);
  const satCols = [0xffffff, 0x66b1ce, 0xf3c6dc, 0xffd27a, 0x9fb4ff, 0xff8fb3];
  const sats = satCols.map((c, i) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 12), new THREE.MeshBasicMaterial({ color: c }));
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: c, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    glow.scale.setScalar(0.45); m.add(glow);
    m.userData.a = i / 6 * Math.PI * 2; satOrbit.add(m); return m;
  });
  function glowTex() {
    if (glowTex.t) return glowTex.t;
    const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d");
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.3, "rgba(255,255,255,.35)"); r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r; g.fillRect(0, 0, 64, 64); return (glowTex.t = new THREE.CanvasTexture(c));
  }

  // stars
  const sn = 1400, sp = new Float32Array(sn * 3);
  for (let i = 0; i < sn; i++) {
    const v = new THREE.Vector3().randomDirection().multiplyScalar(30 + Math.random() * 40);
    sp.set([v.x, v.y, v.z], i * 3);
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.BufferAttribute(sp, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ size: 0.12, color: 0xffffff, transparent: true, opacity: 0.75, depthWrite: false }));
  scene.add(stars);

  // sizing
  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.z = w / h < 0.9 ? 10.2 : 8.2;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(host);
  resize();

  // pointer parallax
  const target = { x: 0, y: 0 };
  window.addEventListener("pointermove", (e) => {
    target.x = (e.clientX / window.innerWidth - 0.5) * 0.6;
    target.y = (e.clientY / window.innerHeight - 0.5) * 0.4;
  }, { passive: true });

  let visible = true;
  new IntersectionObserver((es) => { visible = es[0].isIntersecting; }).observe(host);

  const clock = new THREE.Clock();
  let t = 0;
  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05);
    if (visible) {
      t += reduce ? 0 : dt;
      planet.rotation.y = t * 0.12;
      ring.rotation.y = t * 0.05;
      st.position.set(Math.cos(t * 0.35) * 3.25, 0, Math.sin(t * 0.35) * 3.25);
      st.rotation.y = t * 0.8; st.rotation.x = t * 0.3;
      sats.forEach((m) => { const a = m.userData.a + t * 0.55; m.position.set(Math.cos(a) * 2.55, 0, Math.sin(a) * 2.55); });
      stars.rotation.y = t * 0.006;
      camera.position.x += (target.x - camera.position.x) * 0.04;
      camera.position.y += (0.6 - target.y - camera.position.y) * 0.04;
      camera.lookAt(0, 0, 0);
      renderer.render(scene, camera);
    }
    requestAnimationFrame(frame);
  }
  frame();
}
