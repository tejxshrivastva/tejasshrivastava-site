/* Hero 3D piece: sits behind the headline, near the "B", always in gentle motion.
   Drag it anywhere in the hero (mouse / pen) and it springs back home on release.
   three.js is self-hosted in /vendor and only loads after the page has finished loading. */
const hero = document.getElementById('top');
const layer = hero && hero.querySelector('.r-3d');

const lean = navigator.connection && (navigator.connection.saveData || /(^|-)2g$/.test(navigator.connection.effectiveType || ''));
if (hero && layer && !lean && 'noModule' in HTMLScriptElement.prototype) {   // skip the 3 MB model on data-saver / 2G
  const go = () => setTimeout(() => boot().catch(() => {}), 400);
  if (document.readyState === 'complete') go(); else addEventListener('load', go);
}

async function boot() {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const THREE = await import('three');
  const { GLTFLoader } = await import('./vendor/three/examples/jsm/loaders/GLTFLoader.js');
  const { RoomEnvironment } = await import('./vendor/three/examples/jsm/environments/RoomEnvironment.js');

  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;
  layer.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const key = new THREE.DirectionalLight(0xfff4e6, 1.8); key.position.set(-300, 400, 600); scene.add(key);
  const rim = new THREE.DirectionalLight(0xffd2c0, 1.0); rim.position.set(500, -100, -200); scene.add(rim);

  const FOV = 24;
  const camera = new THREE.PerspectiveCamera(FOV, 1, 10, 6000);

  const gltf = await new GLTFLoader().loadAsync('hero-model.glb');
  const pivot = new THREE.Group();
  const model = gltf.scene;
  const box = new THREE.Box3().setFromObject(model);
  const ctr = box.getCenter(new THREE.Vector3());
  const dim = box.getSize(new THREE.Vector3());
  model.position.sub(ctr);
  model.traverse((o) => { if (o.isMesh && o.material) { o.material.envMapIntensity = 1.95; o.material.metalness = 1.0; o.material.roughness = Math.min(o.material.roughness, 0.6); } });
  pivot.add(model);
  scene.add(pivot);

  // ---- layout: home position next to the "B" of the headline -------------------------------
  const phoneMQ = matchMedia('(max-width:640px), (max-height:560px) and (orientation:landscape)');   // phones: centred, low
  let W = 1, H = 1, size = 180;
  const home = { x: 0, y: 0 };
  const pos = { x: 0, y: 0 }, vel = { x: 0, y: 0 };
  let placed = false;
  const h1 = hero.querySelector('.r-hero-h1') || hero.querySelector('h1');
  const probe = document.createElement('div');
  probe.style.cssText = 'position:absolute;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;padding-left:env(safe-area-inset-left,0px);padding-right:env(safe-area-inset-right,0px)';
  hero.appendChild(probe);

  function firstCharRect() {
    if (!h1) return null;
    let n = h1; while (n && n.nodeType !== 3) n = n.firstChild;
    if (!n) return null;
    const r = document.createRange(); r.setStart(n, 0); r.setEnd(n, 1);
    return r.getBoundingClientRect();
  }
  function measure() {
    const hr = hero.getBoundingClientRect();
    const fs = h1 ? parseFloat(getComputedStyle(h1).fontSize) || 40 : 40;
    const cap = 250 * Math.max(1, W / 1800);                       // bigger screens, bigger piece
    size = Math.min(Math.max(fs * 4.3, 120), cap, Math.max(110, W * 0.44), Math.max(110, H * 0.5));
    const b = firstCharRect();
    const cta = hero.querySelector('.r-cta');
    const pr = getComputedStyle(probe);                      // notch / rounded-corner insets (0 on most screens)
    const padL = parseFloat(pr.paddingLeft) || 0, padR = parseFloat(pr.paddingRight) || 0;
    const phone = phoneMQ.matches && !!cta;
    if (phone) {
      const c = cta.getBoundingClientRect();     // phones: centred above the call-to-action, sitting low (its tips just touch the link)
      home.x = W / 2 + (padL - padR) / 2;
      home.y = (c.top - hr.top) + 24 - size * 0.5;
    } else if (b && b.width) {
      home.x = b.left - hr.left;                 // centred on the left edge of the "B"
      home.y = b.top - hr.top - size * 0.44;     // floating just above the headline
    } else { home.x = W * 0.2; home.y = H * 0.6; }
    const half = size * 0.5 + 6;
    home.x = Math.min(Math.max(home.x, half + padL), W - half - padR);   // keep the whole piece on screen
    home.y = Math.min(Math.max(home.y, half), H - half);
    // on narrow screens the headline fills the width: lift the piece clear of the call-to-action link
    if (cta && !phone) {
      const c = cta.getBoundingClientRect();
      const cl = c.left - hr.left, cr = c.right - hr.left, ct = c.top - hr.top + 10, cb = c.bottom - hr.top - 10;
      if (home.x + size * 0.3 > cl - 8 && home.x - size * 0.3 < cr + 8 && home.y + size * 0.5 > ct - 8 && home.y - size * 0.5 < cb + 8) {
        home.y = Math.max(half, ct - 8 - size * 0.5);
      }
    }
    const s = size / dim.y;
    pivot.scale.setScalar(s);
    if (!placed) { pos.x = home.x; pos.y = home.y; placed = true; }
  }
  function resize() {
    W = hero.clientWidth; H = hero.clientHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, W < 700 ? 1.5 : 1.75));
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.position.z = (H / 2) / Math.tan((FOV * Math.PI / 180) / 2);
    camera.updateProjectionMatrix();
    measure();
  }
  resize();
  new ResizeObserver(resize).observe(hero);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);

  // ---- interaction ----------------------------------------------------------------------
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function hits(cx, cy) {
    const hr = hero.getBoundingClientRect();
    if (cx < hr.left || cx > hr.right || cy < hr.top || cy > hr.bottom) return false;
    if (Math.hypot(cx - hr.left - pos.x, cy - hr.top - pos.y) < size * 0.44) return true;   // forgiving: the hollow middle counts too
    if (Math.hypot(cx - hr.left - pos.x, cy - hr.top - pos.y) > size * 0.8) return false;
    ndc.set(((cx - hr.left) / W) * 2 - 1, -(((cy - hr.top) / H) * 2 - 1));
    pivot.updateMatrixWorld(true);
    ray.setFromCamera(ndc, camera);
    return ray.intersectObject(pivot, true).length > 0;
  }
  let drag = null, dragging = false, lastHover = 0;

  hero.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' || dragging || drag) return;
    const now = performance.now();
    if (now - lastHover < 30) return; lastHover = now;
    hero.style.cursor = hits(e.clientX, e.clientY) ? 'grab' : '';
  });
  hero.addEventListener('pointerleave', () => { if (!dragging) hero.style.cursor = ''; });

  hero.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.pointerType === 'touch') return;
    const hr = hero.getBoundingClientRect();
    if (!hits(e.clientX, e.clientY)) return;
    drag = { sx: e.clientX, sy: e.clientY, ox: pos.x - (e.clientX - hr.left), oy: pos.y - (e.clientY - hr.top) };
    addEventListener('pointermove', onMove);
    addEventListener('pointerup', onUp);
    addEventListener('pointercancel', onUp);
  });
  function onMove(e) {
    if (!drag) return;
    if (!dragging) {
      if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 5) return;
      dragging = true;
      document.documentElement.classList.add('r3d-drag');
      const sel = getSelection && getSelection(); if (sel) sel.removeAllRanges();
    }
    const hr = hero.getBoundingClientRect();
    drag.tx = Math.min(Math.max(e.clientX - hr.left + drag.ox, 0), W);
    drag.ty = Math.min(Math.max(e.clientY - hr.top + drag.oy, 0), H);
  }
  function onUp() {
    removeEventListener('pointermove', onMove);
    removeEventListener('pointerup', onUp);
    removeEventListener('pointercancel', onUp);
    if (dragging) {
      const stop = (ev) => { ev.stopPropagation(); ev.preventDefault(); };
      addEventListener('click', stop, { capture: true, once: true });
      setTimeout(() => removeEventListener('click', stop, { capture: true }), 80);
    }
    dragging = false; drag = null;
    document.documentElement.classList.remove('r3d-drag');
    hero.style.cursor = '';
  }

  // ---- animation loop ------------------------------------------------------------------------
  let active = true, running = false, last = performance.now(), lift = 0;
  const A = reduce ? 0 : 1;
  function tick(now) {
    if (!active) { running = false; return; }
    running = true;
    const dt = Math.min((now - last) / 1000, 1 / 30); last = now;
    const t = now / 1000;
    if (Math.floor(t * 4) !== Math.floor((t - dt) * 4)) measure();   // follow the headline if it moves

    if (dragging && drag && drag.tx !== undefined) {
      const nx = pos.x + (drag.tx - pos.x) * Math.min(1, dt * 24);
      const ny = pos.y + (drag.ty - pos.y) * Math.min(1, dt * 24);
      vel.x = (nx - pos.x) / Math.max(dt, 1e-3); vel.y = (ny - pos.y) / Math.max(dt, 1e-3);
      pos.x = nx; pos.y = ny;
    } else {
      const K = 62, C = 8.5;                                          // soft spring, slight overshoot
      vel.x += ((home.x - pos.x) * K - vel.x * C) * dt;
      vel.y += ((home.y - pos.y) * K - vel.y * C) * dt;
      pos.x += vel.x * dt; pos.y += vel.y * dt;
    }
    lift += ((dragging ? 1 : 0) - lift) * Math.min(1, dt * 8);

    const bobY = A * 5 * Math.sin(t * 0.8), bobX = A * 2.5 * Math.sin(t * 0.55 + 1);
    pivot.position.set(pos.x + bobX - W / 2, -(pos.y + bobY - H / 2), lift * 40);
    const clamp = (v, m) => Math.max(-m, Math.min(m, v));
    const yaw = A * (0.5 * Math.sin(t * 0.55) + 0.1 * Math.sin(t * 1.3)) + clamp(vel.x * 0.0012, 0.6);
    const pitch = A * 0.12 * Math.sin(t * 0.85 + 1) + clamp(vel.y * 0.0009, 0.4);
    const roll = A * 0.1 * Math.sin(t * 0.7 + 2) - clamp(vel.x * 0.0007, 0.4);
    pivot.rotation.set(pitch, yaw, roll, 'YXZ');
    pivot.scale.setScalar((size / dim.y) * (1 + lift * 0.06));

    renderer.render(scene, camera);
    requestAnimationFrame(tick);
  }
  new IntersectionObserver((en) => {
    active = en[0].isIntersecting;
    if (active && !running) { last = performance.now(); requestAnimationFrame(tick); }
  }, { threshold: 0 }).observe(hero);

  requestAnimationFrame((n) => { last = n; tick(n); layer.classList.add('is-on'); });
}
