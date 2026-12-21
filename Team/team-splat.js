// Meet the Team header: a gaussian-splat portrait that morphs from one member to the next.
// Built in the browser from the same cutouts the posters use; three.js loads only when the header is on screen.
(function () {
  const THREE_URL = "https://cdn.jsdelivr.net/npm/three@0.165.0/build/three.module.js";
  const HOLD_MS = 3800, MORPH_MS = 1700, REVEAL_MS = 700, CONCEAL_MS = 450;
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const stage = document.querySelector(".team-hero");
  const canvas = stage?.querySelector("#team-splat-canvas");
  if (!canvas) return;
  const spot = stage.querySelector(".team-splat-spot"); // the box the person stands in, placed by the CSS
  const nameEl = stage.querySelector(".team-splat-name");
  const leadEl = stage.querySelector(".team-splat-lead");
  const rolesEl = stage.querySelector(".team-splat-roles");

  // Everyone with a photo, in page order: the team, then the coaches, then the alumni.
  const list = [...document.querySelectorAll(".banner[data-photo]")].map((m) => {
    const lead = m.querySelector(".banner-lead:not([aria-hidden])");
    const group = m.closest(".team-section").querySelector(".team-section-title").textContent.trim();
    return {
      src: m.querySelector(".banner-cut").src,
      name: m.querySelector(".banner-name").textContent.trim(),
      lead: lead ? lead.lastChild.textContent.trim() : group === "Alumni" ? "Alumni" : "",
      roles: [...m.querySelectorAll(".banner-roles li")].map((li) => li.textContent.trim()).join(" · "),
      color: m.style.getPropertyValue("--c"),
      width: m.style.getPropertyValue("--w"),
    };
  });
  if (list.length < 2) return;

  // The cutouts are 1024 x 700 with see-through space around the person. Every person gets the same number of
  // splats, dealt out from head to waist, so one person's splats can turn into the next person's.
  const small = innerWidth < 700;
  const W = small ? 176 : 240, H = Math.round(W * 700 / 1024), COUNT = small ? 9000 : 17000;
  const AX = 1024 / 700; // half-width in world units; height runs -1..1
  let rng = 12345;
  const rand = () => ((rng = (rng * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  // A few splats are loose flecks of white ink around the person instead of part of them.
  const cells = Array.from({ length: COUNT }, () => ({
    jx: rand() - 0.5, jy: rand() - 0.5, seed: rand(), ang: rand() * Math.PI * 2, size: 0.95 + rand() * 0.25, fleck: rand() < 0.012,
  }));

  function sampleImage(img) {
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.drawImage(img, 0, 0, W, H);
    const px = g.getImageData(0, 0, W, H).data;
    const photo = document.createElement("canvas"); // the full-detail cutout, shown once the splats have assembled
    photo.width = 1024; photo.height = 700;
    photo.getContext("2d").drawImage(img, 0, 0, 1024, 700);
    const lum = (x, y) => {
      x = Math.max(0, Math.min(W - 1, x)); y = Math.max(0, Math.min(H - 1, y));
      const k = (y * W + x) * 4;
      return (0.3 * px[k] + 0.59 * px[k + 1] + 0.11 * px[k + 2]) / 255 * (px[k + 3] / 255);
    };
    const body = []; // grid spots that are on the person (the soft shadow around them is under 0.45)
    for (let k = 0; k < W * H; k++) if (px[k * 4 + 3] > 150) body.push(k);

    const pos = new Float32Array(COUNT * 3), col = new Float32Array(COUNT * 3), shape = new Float32Array(COUNT * 3);
    cells.forEach((cell, i) => {
      const spotK = body[Math.floor(i * body.length / COUNT)];
      const x = spotK % W, y = Math.floor(spotK / W), k = spotK * 4;
      pos[i * 3] = ((x + 0.5 + cell.jx * 0.9) / W * 2 - 1) * AX;
      pos[i * 3 + 1] = 1 - (y + 0.5 + cell.jy * 0.9) / H * 2;
      if (cell.fleck) {
        const d = 0.12 + cell.seed * cell.seed * 0.5;
        pos[i * 3] += Math.cos(cell.ang) * d; pos[i * 3 + 1] += Math.sin(cell.ang) * d;
        col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = 1;
        shape[i * 3] = cell.ang; shape[i * 3 + 1] = 1.2; shape[i * 3 + 2] = 0.4 + cell.seed * 0.5;
        return;
      }
      col[i * 3] = px[k] / 255; col[i * 3 + 1] = px[k + 1] / 255; col[i * 3 + 2] = px[k + 2] / 255;
      // Sobel gradient: splats run along edges (thin across them) and shrink where there's detail.
      const gx = (lum(x + 1, y - 1) + 2 * lum(x + 1, y) + lum(x + 1, y + 1)) - (lum(x - 1, y - 1) + 2 * lum(x - 1, y) + lum(x - 1, y + 1));
      const gy = (lum(x - 1, y + 1) + 2 * lum(x, y + 1) + lum(x + 1, y + 1)) - (lum(x - 1, y - 1) + 2 * lum(x, y - 1) + lum(x + 1, y - 1));
      const mag = Math.min(1, Math.hypot(gx, gy) * 1.6);
      shape[i * 3] = Math.atan2(gy, gx) + Math.PI / 2; // angle
      shape[i * 3 + 1] = 1 + mag * 1.2;                 // stretch
      shape[i * 3 + 2] = 1 - mag * 0.2;                 // size
    });
    return { pos, col, shape, photo };
  }

  function scatterCloud(colors) { // the first person's splats, flung across the header
    const pos = new Float32Array(COUNT * 3), col = colors.slice(), shape = new Float32Array(COUNT * 3);
    cells.forEach((c, i) => {
      const d = 1.8 + c.seed * 2.2;
      pos[i * 3] = Math.cos(c.ang) * d; pos[i * 3 + 1] = Math.sin(c.ang) * d; pos[i * 3 + 2] = (c.seed - 0.5) * 3;
      shape[i * 3] = c.ang; shape[i * 3 + 1] = 1; shape[i * 3 + 2] = 1;
    });
    return { pos, col, shape };
  }

  const imgCache = new Map();
  function loadMember(i) {
    const src = list[i].src;
    if (imgCache.has(src)) return imgCache.get(src);
    const p = new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => res(sampleImage(img));
      img.onerror = rej;
      img.src = src;
    });
    imgCache.set(src, p);
    return p;
  }

  let THREE, renderer, scene, camera, points, geo, mat, photoMat, photoTex;
  let current = 0, phase = "loading", phaseStart = 0, raf = 0, visible = false, started = false;
  let tilt = { x: 0, y: 0 }, target = { x: 0, y: 0 }, drag = null, advanceNow = false, captionPending = -1;

  function setPhoto(canvasEl) {
    if (photoTex) photoTex.dispose();
    photoTex = new THREE.CanvasTexture(canvasEl);
    photoMat.uniforms.uMap.value = photoTex;
    photoMat.uniforms.uFade.value = 0;
  }

  function setCaption(i) {
    nameEl.textContent = list[i].name;
    leadEl.textContent = list[i].lead;
    rolesEl.textContent = list[i].roles;
    stage.style.setProperty("--c", list[i].color);
    stage.style.setProperty("--w", list[i].width);
    stage.classList.remove("caption-in", "caption-out");
    void stage.offsetWidth;
    stage.classList.add("caption-in");
  }

  async function start() {
    started = true;
    THREE = await import(THREE_URL);
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, premultipliedAlpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
    camera.position.set(0, 0, 3.9);

    const first = await loadMember(0);
    const cloud = scatterCloud(first.col);
    geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(cloud.pos, 3));
    geo.setAttribute("colA", new THREE.BufferAttribute(cloud.col, 3));
    // Copied, because queueNext() writes into these buffers and the cached photo data must stay intact.
    geo.setAttribute("posB", new THREE.BufferAttribute(first.pos.slice(), 3));
    geo.setAttribute("colB", new THREE.BufferAttribute(first.col.slice(), 3));
    geo.setAttribute("shA", new THREE.BufferAttribute(cloud.shape, 3));
    geo.setAttribute("shB", new THREE.BufferAttribute(first.shape.slice(), 3));
    geo.setAttribute("seed", new THREE.Float32BufferAttribute(cells.map((c) => c.seed), 1));
    geo.setAttribute("psize", new THREE.Float32BufferAttribute(cells.map((c) => c.size), 1));
    mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uMix: { value: 0 }, uCell: { value: 2 / H }, uScale: { value: 1 }, uTime: { value: 0 } },
      vertexShader: `
        attribute vec3 colA; attribute vec3 posB; attribute vec3 colB; attribute vec3 shA; attribute vec3 shB;
        attribute float seed; attribute float psize;
        uniform float uMix, uCell, uScale, uTime;
        varying vec3 vCol; varying float vAng; varying float vAn;
        void main() {
          float k = clamp(uMix * 1.5 - seed * 0.5, 0.0, 1.0);
          k = k * k * (3.0 - 2.0 * k);
          vec3 p = mix(position, posB, k);
          float lift = sin(3.14159 * k);
          float a = seed * 6.2831 + uTime * 0.6;
          p += vec3(cos(a), sin(a), 0.6) * lift * (0.15 + seed * 0.35);
          vec3 sh = mix(shA, shB, k);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = psize * sh.z * uCell * 7.8 * uScale / -mv.z;
          vCol = mix(colA, colB, k);
          vAng = sh.x; vAn = sh.y;
        }`,
      fragmentShader: `
        varying vec3 vCol; varying float vAng; varying float vAn;
        void main() {
          vec2 d = gl_PointCoord - 0.5;
          float c = cos(vAng), s = sin(vAng);
          vec2 q = vec2(c * d.x + s * d.y, -s * d.x + c * d.y) * 2.0;   // rotate into the splat's own axes
          float r2 = q.x * q.x + (q.y * vAn) * (q.y * vAn);            // ellipse: long along x
          float a = exp(-4.5 * r2);
          if (a < 0.02) discard;
          gl_FragColor = vec4(vCol * a, a);
        }`,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    scene.add(points);

    // The real cutout, on a plane the same size as the splat layout, faded in once the splats have assembled.
    photoMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false,
      uniforms: { uMap: { value: null }, uFade: { value: 0 } },
      vertexShader: `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform sampler2D uMap; uniform float uFade;
        varying vec2 vUv;
        void main() {
          vec4 p = texture2D(uMap, vUv);
          float a = p.a * uFade;
          if (a < 0.01) discard;
          gl_FragColor = vec4(p.rgb * a, a);
        }`,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(AX * 2, 2), photoMat);
    plane.renderOrder = 1;
    points.add(plane); // tilts with the splats
    setPhoto(first.photo);
    resize();
    phase = "morph"; phaseStart = performance.now();
    loadMember(1);
    cancelAnimationFrame(raf);
    if (visible) raf = requestAnimationFrame(frame);
  }

  // When a morph finishes, the target becomes the new start and the next member becomes the target.
  async function queueNext() {
    const next = (current + 1) % list.length;
    let data;
    try { data = await loadMember(next); } catch { list.splice(next, 1); if (current >= list.length) current = 0; phase = "reveal"; phaseStart = performance.now(); return; }
    const A = geo.getAttribute("position"), CA = geo.getAttribute("colA");
    const B = geo.getAttribute("posB"), CB = geo.getAttribute("colB");
    const SA = geo.getAttribute("shA"), SB = geo.getAttribute("shB");
    A.array.set(B.array); CA.array.set(CB.array); SA.array.set(SB.array);
    B.array.set(data.pos); CB.array.set(data.col); SB.array.set(data.shape);
    A.needsUpdate = CA.needsUpdate = B.needsUpdate = CB.needsUpdate = SA.needsUpdate = SB.needsUpdate = true;
    mat.uniforms.uMix.value = 0;
    setPhoto(data.photo);
    current = next;
    stage.classList.remove("caption-in");
    stage.classList.add("caption-out");
    captionPending = current; // shown halfway through the morph, once the new face is visible
    loadMember((next + 1) % list.length);
    phase = "morph"; phaseStart = performance.now();
  }

  function resize() {
    if (!renderer) return;
    const r = canvas.getBoundingClientRect(), s = spot.getBoundingClientRect();
    if (!r.width || !r.height) return;
    renderer.setSize(r.width, r.height, false);
    // Aim the camera at the spot, then widen the view to the rest of the header.
    camera.aspect = s.width / s.height;
    camera.setViewOffset(s.width, s.height, r.left - s.left, r.top - s.top, r.width, r.height);
    mat.uniforms.uScale.value = s.height * renderer.getPixelRatio();
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const t = now - phaseStart;
    mat.uniforms.uTime.value = now / 1000;
    if (phase === "morph") {
      mat.uniforms.uMix.value = reduceMotion ? 1 : Math.min(1, t / MORPH_MS);
      if (captionPending >= 0 && mat.uniforms.uMix.value >= 0.55) { setCaption(captionPending); captionPending = -1; }
      if (mat.uniforms.uMix.value >= 1) { phase = "reveal"; phaseStart = now; }
    } else if (phase === "reveal") {
      const f = reduceMotion ? 1 : Math.min(1, t / REVEAL_MS);
      photoMat.uniforms.uFade.value = f * f * (3 - 2 * f);
      if (f >= 1) { phase = "hold"; phaseStart = now; }
    } else if (phase === "hold" && !drag && (advanceNow || t > HOLD_MS * (reduceMotion ? 1.6 : 1))) {
      phase = "conceal"; phaseStart = now; advanceNow = false;
    } else if (phase === "conceal") {
      const f = reduceMotion ? 1 : Math.min(1, t / CONCEAL_MS);
      photoMat.uniforms.uFade.value = 1 - f;
      if (f >= 1) { phase = "loading"; queueNext(); }
    }
    const idleX = drag || reduceMotion ? 0 : Math.sin(now / 1600) * 0.22;
    const idleY = drag || reduceMotion ? 0 : Math.sin(now / 2300) * 0.06;
    tilt.x += (target.x + idleX - tilt.x) * 0.07;
    tilt.y += (target.y + idleY - tilt.y) * 0.07;
    points.rotation.set(tilt.y, tilt.x, 0);
    renderer.render(scene, camera);
  }

  canvas.addEventListener("pointerdown", (e) => {
    drag = { x: e.clientX, y: e.clientY, moved: false };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    const r = canvas.getBoundingClientRect();
    const nx = ((e.clientX - r.left) / r.width) * 2 - 1, ny = ((e.clientY - r.top) / r.height) * 2 - 1;
    if (drag) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6) drag.moved = true;
      target = { x: nx * 0.9, y: ny * 0.5 };
    } else if (e.pointerType === "mouse") {
      target = { x: nx * 0.4, y: ny * 0.2 };
    }
  });
  canvas.addEventListener("pointerup", () => {
    if (drag && !drag.moved && phase === "hold") advanceNow = true; // tap = next member
    drag = null;
    target = { x: 0, y: 0 };
  });
  canvas.addEventListener("pointercancel", () => { drag = null; target = { x: 0, y: 0 }; });
  canvas.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse" && !drag) target = { x: 0, y: 0 }; });

  // The name shows right away; the person follows once three.js is here. If it can't load, use the plain cutout.
  setCaption(0);
  function fallback(err) {
    console.error("Team splat:", err);
    canvas.hidden = true;
    const img = new Image();
    img.src = list[0].src; img.alt = list[0].name;
    spot.append(img);
  }

  new ResizeObserver(resize).observe(stage);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && !started) start().catch(fallback);
    cancelAnimationFrame(raf);
    if (visible && points) raf = requestAnimationFrame(frame);
  }).observe(stage);
})();
