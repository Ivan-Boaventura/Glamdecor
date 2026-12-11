// Cena 3D do hero: o símbolo Glam Decor em ouro escovado, pó dourado e uma moldura hexagonal.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

// Contorno do símbolo, traçado sobre o logótipo (px da imagem original, centro 675,366).
// A peça direita é a esquerda rodada 180°, como no logótipo.
const LEFT_C = [[668, 137], [505, 245], [505, 490], [668, 595], [668, 495], [580, 440], [580, 290], [668, 236]];
const LEFT_BAR = [[617, 345], [668, 312], [668, 470], [617, 440]];
const CX = 675, CY = 366, S = 229;
const norm = ([x, y]) => [(x - CX) / S, -(y - CY) / S];
const rot180 = ([x, y]) => [-x, -y];

function shapeOf(points) {
  const s = new THREE.Shape();
  points.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  return s;
}

function buildMark(material, bevelSegments = 4) {
  const left = [LEFT_C, LEFT_BAR].map(p => p.map(norm));
  const right = left.map(p => p.map(rot180));
  const geo = new THREE.ExtrudeGeometry([...left, ...right].map(shapeOf), {
    depth: 0.16, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.018, bevelSegments, curveSegments: 1
  });
  geo.center();
  return new THREE.Mesh(geo, material);
}

function hexOutline(radius, color, opacity) {
  const pts = [];
  for (let i = 0; i <= 6; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 3;
    pts.push(new THREE.Vector3(Math.cos(a) * radius, Math.sin(a) * radius, 0));
  }
  const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity });
  return new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat);
}

function dust(count) {
  const pos = new Float32Array(count * 3);
  const speed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 12;
    pos[i * 3 + 1] = (Math.random() - 0.5) * 8;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 6 - 1;
    speed[i] = 0.04 + Math.random() * 0.1;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  // Ponto redondo e suave desenhado num canvas.
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,236,190,1)');
  grad.addColorStop(0.35, 'rgba(230,190,110,0.55)');
  grad.addColorStop(1, 'rgba(230,190,110,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const mat = new THREE.PointsMaterial({
    size: 0.05, map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, opacity: 0.85
  });
  const points = new THREE.Points(geo, mat);
  points.userData.speed = speed;
  return points;
}

// lite: telemóveis e aparelhos modestos — sem antialiasing, resolução e partículas reduzidas,
// material mais simples e no máximo 30 fotogramas por segundo.
export function mountScene(host, { reduced = false, lite = false } = {}) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: !lite, alpha: true, powerPreference: lite ? 'low-power' : 'high-performance' });
  } catch {
    host.classList.add('is-fallback');
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, lite ? 1.25 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  camera.position.set(0, 0, 7);

  // Luz quente principal e um contraluz para desenhar o bisel.
  const key = new THREE.DirectionalLight(0xffe2b0, 2.2);
  key.position.set(3, 4, 5);
  const rim = new THREE.DirectionalLight(0xb38f51, 3);
  rim.position.set(-4, -2, -3);
  scene.add(key, rim, new THREE.AmbientLight(0x2a2218, 0.6));

  const gold = lite
    ? new THREE.MeshStandardMaterial({ color: 0xe2b867, metalness: 1, roughness: 0.27, envMapIntensity: 1.25 })
    : new THREE.MeshPhysicalMaterial({
      color: 0xe2b867, metalness: 1, roughness: 0.27, clearcoat: 0.35, clearcoatRoughness: 0.25, envMapIntensity: 1.25
    });

  const rig = new THREE.Group();        // posição no ecrã (direita no desktop)
  const tilt = new THREE.Group();       // rotação pelo rato e pelo scroll
  const mark = buildMark(gold, lite ? 2 : 4);
  mark.scale.setScalar(1.35);
  tilt.add(mark);

  const frameA = hexOutline(2.25, 0xcfad66, 0.35);
  const frameB = hexOutline(2.75, 0xcfad66, 0.14);
  frameA.position.z = -0.6;
  frameB.position.z = -1.3;
  tilt.add(frameA, frameB);
  rig.add(tilt);
  scene.add(rig);

  const particles = dust(reduced ? 160 : lite ? 180 : 520);
  scene.add(particles);

  // ---------- Estado ----------
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  let scrollP = 0;          // 0 no topo, 1 quando o hero saiu do ecrã
  let visible = true;
  let running = false;
  const clock = new THREE.Clock();

  function layout() {
    const w = host.clientWidth, h = host.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const wide = w > 900;
    rig.position.x = wide ? Math.min(2.4, camera.aspect * 1.05) : 0;
    // Ecrã ao alto (telemóvel): o símbolo sobe e encolhe para deixar o título livre.
    const tall = camera.aspect < 0.75;
    rig.position.y = wide ? 0 : tall ? 1.3 : 0.55;
    rig.scale.setScalar(wide ? 1 : tall ? 0.58 : 0.78);
  }

  let last = 0;
  function frame(now = 0) {
    if (lite && running && now - last < 32) { requestAnimationFrame(frame); return; }
    last = now;
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;

    pointer.x += (pointer.tx - pointer.x) * 0.06;
    pointer.y += (pointer.ty - pointer.y) * 0.06;

    const idle = reduced ? 0 : Math.sin(t * 0.5) * 0.18;
    tilt.rotation.y = -0.35 + idle + pointer.x * 0.5 + scrollP * Math.PI * 0.9;
    tilt.rotation.x = 0.1 + pointer.y * 0.35 - scrollP * 0.4;
    tilt.position.y = (reduced ? 0 : Math.sin(t * 0.8) * 0.06) + scrollP * 0.9;
    tilt.position.z = -scrollP * 1.5;
    frameA.rotation.z = t * 0.06;
    frameB.rotation.z = -t * 0.04;

    if (!reduced) {
      const p = particles.geometry.attributes.position;
      const sp = particles.userData.speed;
      for (let i = 0; i < sp.length; i++) {
        let y = p.array[i * 3 + 1] + sp[i] * dt;
        if (y > 4) y = -4;
        p.array[i * 3 + 1] = y;
      }
      p.needsUpdate = true;
      particles.rotation.y = pointer.x * 0.08;
    }

    camera.position.x = pointer.x * 0.25;
    camera.position.y = pointer.y * 0.15;
    camera.lookAt(0, 0, 0);

    renderer.render(scene, camera);
    if (running) requestAnimationFrame(frame);
  }

  function start() {
    if (running || reduced || !visible || document.hidden) return;
    running = true;
    clock.getDelta();
    requestAnimationFrame(frame);
  }
  const stop = () => { running = false; };

  layout();
  frame();                      // primeiro quadro já pintado
  host.classList.add('is-ready');
  start();

  new ResizeObserver(() => { layout(); if (!running) frame(); }).observe(host);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible ? start() : stop(); }).observe(host);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));

  if (!reduced) {
    window.addEventListener('pointermove', e => {
      pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.ty = (e.clientY / window.innerHeight) * 2 - 1;
    }, { passive: true });
    // Telemóvel: a inclinação do aparelho faz o papel do rato.
    window.addEventListener('deviceorientation', e => {
      if (e.gamma == null) return;
      pointer.tx = Math.max(-1, Math.min(1, e.gamma / 30));
      pointer.ty = Math.max(-1, Math.min(1, (e.beta - 45) / 30));
    }, { passive: true });
  }

  return {
    setScroll(p) {
      scrollP = p;
      if (reduced) frame();
    }
  };
}
