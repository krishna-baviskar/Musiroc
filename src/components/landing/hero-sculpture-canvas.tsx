"use client";

import * as React from "react";
import * as THREE from "three";
import { clamp } from "./scroll-engine";

interface HeroSculptureCanvasProps {
  /** Normalized 0..1 progress as user scrolls past the hero */
  scrollProgress: number;
  /** Ambient pulse active when visitor enables sound wave mode */
  audioActive: boolean;
  /** Reduced motion flag */
  reducedMotion: boolean;
  /** Optional subtle ambient video loop layered underneath */
  videoSrc?: string;
  posterSrc?: string;
  /** Visual density: full 34-object hero stage or sparse transparent outer-frame portal accents */
  variant?: "hero" | "portal";
}

type ToneKey = "cobalt" | "white" | "obsidian";
type ShapeKind = "jack" | "vinyl" | "speaker" | "capsule";

interface PhysicsBody {
  mesh: THREE.Group;
  pos: THREE.Vector3;
  homePos: THREE.Vector3;
  homeFracX: number;
  homeFracY: number;
  homeZ: number;
  vel: THREE.Vector3;
  angVel: THREE.Vector3;
  radius: number;
  mass: number;
  tone: ToneKey;
  kind: ShapeKind;
  phase: number;
}

function createStudioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x0c0e14);

  // Crisp studio softbox panels — produces Lusion-style glossy black & cobalt specular streaks!
  const makePanel = (
    w: number,
    h: number,
    color: number,
    intensity: number,
    pos: [number, number, number],
    lookAt: [number, number, number] = [0, 0, 0]
  ) => {
    const geo = new THREE.PlaneGeometry(w, h);
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(...pos);
    m.lookAt(...lookAt);
    envScene.add(m);
  };

  // Large overhead key softbox
  makePanel(18, 10, 0xffffff, 2.2, [0, 14, 6]);
  // Crisp narrow right specular strip (gives sharp white edge highlights on black jacks)
  makePanel(3.5, 16, 0xf5f8ff, 3.4, [13, 3, 7]);
  // Soft left cool-white fill panel
  makePanel(10, 12, 0xdbe6ff, 1.5, [-13, 4, 8]);
  // Electric cobalt rim strip low-left
  makePanel(12, 6, 0x2646ff, 2.4, [-9, -8, -8]);
  // Soft cool back highlight
  makePanel(16, 6, 0xffffff, 1.6, [6, 9, -12]);
  // Ground bounce
  makePanel(24, 24, 0x1a1f2e, 0.7, [0, -14, 0]);

  const rt = pmrem.fromScene(envScene, 0.03);
  envScene.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
  });
  pmrem.dispose();
  return rt.texture;
}

function buildHollowArmGeometry(outerR: number, innerR: number, length: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outerR, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, innerR, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: length,
    bevelEnabled: true,
    bevelThickness: outerR * 0.14,
    bevelSize: outerR * 0.1,
    bevelSegments: 4,
    curveSegments: 28,
  });
  geo.center();
  return geo;
}

function createMaterials() {
  const cobalt = new THREE.MeshPhysicalMaterial({
    color: 0x162bff,
    roughness: 0.2,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    reflectivity: 1.0,
  });

  const white = new THREE.MeshPhysicalMaterial({
    color: 0xe6e9f0,
    roughness: 0.42,
    metalness: 0.02,
    clearcoat: 0.28,
    clearcoatRoughness: 0.25,
  });

  const obsidian = new THREE.MeshPhysicalMaterial({
    color: 0x0f1116,
    roughness: 0.13,
    metalness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    reflectivity: 1.0,
  });

  const innerDark = new THREE.MeshStandardMaterial({
    color: 0x050609,
    roughness: 0.9,
    metalness: 0.1,
  });

  const chrome = new THREE.MeshStandardMaterial({
    color: 0xd0d6e4,
    roughness: 0.18,
    metalness: 0.92,
  });

  return { cobalt, white, obsidian, innerDark, chrome };
}

function buildSculptureMesh(
  kind: ShapeKind,
  tone: ToneKey,
  mats: ReturnType<typeof createMaterials>,
  sharedArmGeo: THREE.BufferGeometry,
  sharedCoreGeo: THREE.BufferGeometry
): { group: THREE.Group; radius: number } {
  const group = new THREE.Group();
  const mainMat = mats[tone];

  if (kind === "jack") {
    // Iconic Lusion 6-arm hollow sculptural equalizer jack
    const armZ = new THREE.Mesh(sharedArmGeo, mainMat);
    const armX = new THREE.Mesh(sharedArmGeo, mainMat);
    armX.rotation.y = Math.PI / 2;
    const armY = new THREE.Mesh(sharedArmGeo, mainMat);
    armY.rotation.x = Math.PI / 2;
    const core = new THREE.Mesh(sharedCoreGeo, mainMat);
    const innerPlug = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 16, 16),
      mats.innerDark
    );
    group.add(armZ, armX, armY, core, innerPlug);
    return { group, radius: 1.38 };
  }

  if (kind === "vinyl") {
    // Precision 3D grooved vinyl disc with recessed center label
    const discGeo = new THREE.CylinderGeometry(1.32, 1.32, 0.14, 48);
    const disc = new THREE.Mesh(discGeo, mats.obsidian);
    group.add(disc);

    // Subtle concentric glossy groove rings
    for (const rr of [0.68, 0.86, 1.04, 1.2]) {
      const groove = new THREE.Mesh(
        new THREE.TorusGeometry(rr, 0.014, 8, 48),
        mats.chrome
      );
      groove.rotation.x = Math.PI / 2;
      groove.position.y = 0.072;
      const gBack = groove.clone();
      gBack.position.y = -0.072;
      group.add(groove, gBack);
    }

    const labelMat = tone === "cobalt" ? mats.cobalt : mats.white;
    const labelTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.45, 0.165, 36),
      labelMat
    );
    const spindle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.2, 16),
      mats.innerDark
    );
    group.add(labelTop, spindle);
    return { group, radius: 1.32 };
  }

  if (kind === "speaker") {
    // Chunky sculpted studio monitor woofer cone (dual-faced detail so back angles look great too)
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.02, 0.72, 42),
      mainMat
    );
    const surround = new THREE.Mesh(
      new THREE.TorusGeometry(0.92, 0.12, 16, 42),
      tone === "cobalt" ? mats.white : mats.obsidian
    );
    surround.rotation.x = Math.PI / 2;
    surround.position.y = 0.34;
    const cone = new THREE.Mesh(
      new THREE.CylinderGeometry(0.84, 0.24, 0.28, 36),
      mats.innerDark
    );
    cone.position.y = 0.26;
    const dustCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2),
      tone === "obsidian" ? mats.cobalt : mats.chrome
    );
    dustCap.position.y = 0.24;
    // Back magnet & bass port ring so tumbling reveals crisp hardware detail
    const magnet = new THREE.Mesh(
      new THREE.CylinderGeometry(0.54, 0.54, 0.16, 32),
      mats.chrome
    );
    magnet.position.y = -0.34;
    const rearPort = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 0.2, 20),
      mats.innerDark
    );
    rearPort.position.y = -0.36;
    group.add(body, surround, cone, dustCap, magnet, rearPort);
    return { group, radius: 1.24 };
  }

  // Sleek studio condenser microphone capsule
  const shell = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.56, 1.02, 12, 28),
    mainMat
  );
  const ringMat = tone === "white" ? mats.cobalt : mats.chrome;
  for (const yy of [-0.36, -0.12, 0.12, 0.36]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.565, 0.024, 10, 32), ringMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = yy;
    group.add(band);
  }
  const baseCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.38, 0.42, 0.34, 24),
    mats.obsidian
  );
  baseCap.position.y = -0.92;
  group.add(shell, baseCap);
  return { group, radius: 1.18 };
}

export function HeroSculptureCanvas({
  scrollProgress,
  audioActive,
  reducedMotion,
  videoSrc,
  posterSrc,
  variant = "hero",
}: HeroSculptureCanvasProps) {
  const isPortal = variant === "portal";
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const scrollRef = React.useRef(scrollProgress);
  const audioRef = React.useRef(audioActive);
  const reducedRef = React.useRef(reducedMotion);
  const [webglReady, setWebglReady] = React.useState(true);

  scrollRef.current = scrollProgress;
  audioRef.current = audioActive;
  reducedRef.current = reducedMotion;

  React.useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglReady(false);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const envMap = createStudioEnvironment(renderer);
    scene.environment = envMap;

    const camera = new THREE.PerspectiveCamera(38, 2, 0.1, 100);
    camera.position.set(0, 0, 14.5);

    // Rich directional studio lighting complementing the environment map
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
    keyLight.position.set(6, 9, 10);
    scene.add(keyLight);

    const rimBlue = new THREE.DirectionalLight(0x3a5aff, 1.8);
    rimBlue.position.set(-8, -4, 6);
    scene.add(rimBlue);

    const fillSoft = new THREE.DirectionalLight(0xeef2ff, 0.85);
    fillSoft.position.set(-6, 6, 8);
    scene.add(fillSoft);

    const ambientLight = new THREE.AmbientLight(0x282d3d, 0.55);
    scene.add(ambientLight);

    // Shared geometries for fast GPU rendering
    const sharedArmGeo = buildHollowArmGeometry(0.45, 0.15, 2.15);
    const sharedCoreGeo = new THREE.SphereGeometry(0.56, 22, 22);
    const mats = createMaterials();

    // Dense 34-piece full-width Lusion cluster for hero, or sparse 10-piece outer-frame ring for portal
    const heroSpecs: { kind: ShapeKind; tone: ToneKey; scale: number }[] = [
      { kind: "jack", tone: "cobalt", scale: 1.18 },
      { kind: "jack", tone: "white", scale: 1.14 },
      { kind: "jack", tone: "obsidian", scale: 1.2 },
      { kind: "jack", tone: "cobalt", scale: 1.1 },
      { kind: "jack", tone: "white", scale: 1.08 },
      { kind: "jack", tone: "obsidian", scale: 1.12 },
      { kind: "jack", tone: "cobalt", scale: 1.05 },
      { kind: "jack", tone: "white", scale: 1.06 },
      { kind: "jack", tone: "obsidian", scale: 1.1 },
      { kind: "jack", tone: "cobalt", scale: 1.0 },
      { kind: "jack", tone: "white", scale: 1.02 },
      { kind: "jack", tone: "obsidian", scale: 1.04 },
      { kind: "jack", tone: "cobalt", scale: 1.12 },
      { kind: "jack", tone: "white", scale: 1.1 },
      { kind: "jack", tone: "obsidian", scale: 1.08 },
      { kind: "jack", tone: "cobalt", scale: 0.98 },
      { kind: "jack", tone: "white", scale: 1.0 },
      { kind: "jack", tone: "obsidian", scale: 1.02 },
      { kind: "jack", tone: "cobalt", scale: 1.06 },
      { kind: "jack", tone: "white", scale: 1.04 },
      { kind: "vinyl", tone: "cobalt", scale: 1.08 },
      { kind: "vinyl", tone: "white", scale: 1.02 },
      { kind: "vinyl", tone: "cobalt", scale: 0.96 },
      { kind: "vinyl", tone: "white", scale: 0.94 },
      { kind: "speaker", tone: "obsidian", scale: 1.08 },
      { kind: "speaker", tone: "cobalt", scale: 1.04 },
      { kind: "speaker", tone: "white", scale: 1.02 },
      { kind: "speaker", tone: "obsidian", scale: 0.98 },
      { kind: "speaker", tone: "cobalt", scale: 0.96 },
      { kind: "capsule", tone: "white", scale: 1.05 },
      { kind: "capsule", tone: "obsidian", scale: 1.04 },
      { kind: "capsule", tone: "cobalt", scale: 1.0 },
      { kind: "capsule", tone: "white", scale: 0.96 },
      { kind: "jack", tone: "cobalt", scale: 1.06 },
    ];

    const portalSpecs: { kind: ShapeKind; tone: ToneKey; scale: number }[] = [
      { kind: "jack", tone: "cobalt", scale: 0.92 },
      { kind: "vinyl", tone: "white", scale: 0.88 },
      { kind: "speaker", tone: "obsidian", scale: 0.94 },
      { kind: "capsule", tone: "cobalt", scale: 0.86 },
      { kind: "jack", tone: "white", scale: 0.88 },
      { kind: "vinyl", tone: "cobalt", scale: 0.82 },
      { kind: "jack", tone: "obsidian", scale: 0.92 },
      { kind: "speaker", tone: "white", scale: 0.84 },
      { kind: "capsule", tone: "obsidian", scale: 0.86 },
      { kind: "vinyl", tone: "white", scale: 0.78 },
    ];

    const specs = isPortal ? portalSpecs : heroSpecs;

    // Stratified jittered grid spans 100% of hero; portal uses a sparse outer ring keeping center orb clear!
    const gridCols = 8;
    const gridRows = 5;
    const heroSlots: { fx: number; fy: number; z: number }[] = [];
    for (let r = 0; r < gridRows; r++) {
      for (let c = 0; c < gridCols; c++) {
        // Stagger odd rows for organic honeycomb packing
        const stagger = r % 2 === 1 ? 0.5 / gridCols : -0.15 / gridCols;
        const fx = -0.96 + ((c + 0.5) / gridCols + stagger) * 1.92;
        const fy = -0.88 + ((r + 0.5) / gridRows) * 1.76;
        const jx = (Math.sin(r * 7.3 + c * 3.1) * 0.08);
        const jy = (Math.cos(r * 4.7 + c * 5.9) * 0.09);
        const z = Math.sin(r * 2.9 + c * 4.3) * 2.2;
        heroSlots.push({ fx: clamp(fx + jx, -0.98, 0.98), fy: clamp(fy + jy, -0.92, 0.92), z });
      }
    }
    // Deterministic shuffle so shapes & colors distribute evenly edge-to-edge
    heroSlots.sort((a, b) => Math.sin(a.fx * 19.3 + a.fy * 37.7) - Math.sin(b.fx * 19.3 + b.fy * 37.7));

    const portalSlots: { fx: number; fy: number; z: number }[] = [
      { fx: -0.78, fy: 0.66, z: -0.6 },
      { fx: -0.34, fy: 0.74, z: -1.4 },
      { fx: 0.28, fy: 0.72, z: -1.2 },
      { fx: 0.74, fy: 0.64, z: -0.4 },
      { fx: -0.84, fy: 0.36, z: -1.0 },
      { fx: 0.84, fy: 0.38, z: -0.8 },
      { fx: -0.76, fy: -0.5, z: -0.3 },
      { fx: 0.76, fy: -0.48, z: -0.5 },
      { fx: -0.4, fy: 0.54, z: 0.5 },
      { fx: 0.44, fy: 0.5, z: 0.4 },
    ];

    const slots = isPortal ? portalSlots : heroSlots;

    let boundsX = 9.2;
    let boundsY = 3.6;

    const bodies: PhysicsBody[] = specs.map((spec, i) => {
      const { group, radius } = buildSculptureMesh(
        spec.kind,
        spec.tone,
        mats,
        sharedArmGeo,
        sharedCoreGeo
      );
      group.scale.setScalar(spec.scale);

      const slot = slots[i % slots.length];
      const homePos = new THREE.Vector3(slot.fx * boundsX, slot.fy * boundsY, slot.z);

      group.position.copy(homePos);
      group.rotation.set(i * 0.72, i * 1.13, i * 0.41);
      scene.add(group);

      return {
        mesh: group,
        pos: homePos.clone(),
        homePos,
        homeFracX: slot.fx,
        homeFracY: slot.fy,
        homeZ: slot.z,
        vel: new THREE.Vector3(0, 0, 0),
        angVel: new THREE.Vector3(
          (i % 2 === 0 ? 1 : -1) * (0.2 + (i % 4) * 0.07),
          (i % 3 === 0 ? -1 : 1) * (0.24 + (i % 5) * 0.06),
          (i % 2 === 0 ? -1 : 1) * 0.14
        ),
        radius: radius * spec.scale,
        mass: spec.scale * spec.scale * spec.scale,
        tone: spec.tone,
        kind: spec.kind,
        phase: i * 0.65,
      };
    });

    const resize = () => {
      if (!renderer) return;
      const rect = container.getBoundingClientRect();
      const w = Math.max(240, Math.round(rect.width));
      const h = Math.max(200, Math.round(rect.height));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.position.z = w < 640 ? 17.5 : 13.8;
      camera.updateProjectionMatrix();

      const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)) * camera.position.z;
      const halfW = halfH * camera.aspect;
      boundsX = Math.max(3.6, halfW * 1.02);
      boundsY = Math.max(2.6, halfH * 0.98);

      // Re-project home positions across full viewport width/height (prevents center clumping!)
      for (const b of bodies) {
        b.homePos.set(b.homeFracX * boundsX, b.homeFracY * boundsY, b.homeZ);
        if (Math.hypot(b.vel.x, b.vel.y) < 0.05) {
          b.pos.copy(b.homePos);
          b.mesh.position.copy(b.pos);
        }
      }
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    // Real pointer 3D collider state (tracks velocity so sweeping throws objects!)
    const pointer = {
      active: false,
      x: 0,
      y: 0,
      prevX: 0,
      prevY: 0,
      vx: 0,
      vy: 0,
      worldPos: new THREE.Vector3(999, 999, 0),
    };

    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const planeZ0 = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    const hitPoint = new THREE.Vector3();

    const updatePointer = (clientX: number, clientY: number) => {
      const rect = container.getBoundingClientRect();
      if (
        clientX < rect.left - 30 ||
        clientX > rect.right + 30 ||
        clientY < rect.top - 30 ||
        clientY > rect.bottom + 30
      ) {
        pointer.active = false;
        return;
      }
      ndc.x = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      ndc.y = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      if (raycaster.ray.intersectPlane(planeZ0, hitPoint)) {
        if (!pointer.active) {
          pointer.prevX = hitPoint.x;
          pointer.prevY = hitPoint.y;
        } else {
          pointer.prevX = pointer.x;
          pointer.prevY = pointer.y;
        }
        pointer.x = hitPoint.x;
        pointer.y = hitPoint.y;
        pointer.vx = clamp((pointer.x - pointer.prevX) * 28, -22, 22);
        pointer.vy = clamp((pointer.y - pointer.prevY) * 28, -22, 22);
        pointer.worldPos.copy(hitPoint);
        pointer.active = true;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      updatePointer(e.clientX, e.clientY);
    };

    const onPointerDown = (e: PointerEvent) => {
      updatePointer(e.clientX, e.clientY);
      if (!pointer.active) return;
      // Tactile radial bass-shockwave push when clicking inside the hero stage
      const tmp = new THREE.Vector3();
      for (const b of bodies) {
        tmp.subVectors(b.pos, pointer.worldPos);
        const dist = tmp.length();
        if (dist < 6.0 && dist > 0.001) {
          const strength = ((6.0 - dist) / 6.0) * 11.5;
          tmp.normalize();
          b.vel.addScaledVector(tmp, strength / b.mass);
          b.angVel.x += (Math.random() - 0.5) * 4.5;
          b.angVel.y += (Math.random() - 0.5) * 4.5;
        }
      }
    };

    const onPointerLeave = () => {
      pointer.active = false;
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    container.addEventListener("pointerdown", onPointerDown, { passive: true });
    container.addEventListener("pointerleave", onPointerLeave, { passive: true });

    // Pre-allocated scratch vectors for zero GC churn at 60fps
    const diff = new THREE.Vector3();
    const relVel = new THREE.Vector3();
    const axis = new THREE.Vector3();
    const deltaQ = new THREE.Quaternion();
    const cursorColliderRadius = 2.05;

    let rafId = 0;
    let lastTime = performance.now();
    const t0 = lastTime;

    const animate = (now: number) => {
      if (!renderer) return;
      const dt = Math.min(0.032, Math.max(0.004, (now - lastTime) * 0.001));
      lastTime = now;
      const elapsed = (now - t0) * 0.001;
      const sp = scrollRef.current;
      const audioBoost = audioRef.current ? 1 + Math.sin(elapsed * 5.2) * 0.35 : 1;

      if (!reducedRef.current) {
        // 1. Apply forces: zero-gravity central magnetic cluster + mouse collider + scroll drift
        for (const b of bodies) {
          // Soft spring back to EACH piece's own full-width slot (fills the entire dark stage!)
          const pullX = (b.homePos.x - b.pos.x) * 1.45 * audioBoost;
          const pullY = (b.homePos.y + sp * 2.2 - b.pos.y) * 1.55 * audioBoost;
          const pullZ = (b.homePos.z - b.pos.z) * 1.65;
          b.vel.x += pullX * dt;
          b.vel.y += pullY * dt;
          b.vel.z += pullZ * dt;

          // Subtle organic micro-float breathing
          b.vel.x += Math.sin(elapsed * 0.85 + b.phase) * 0.28 * dt;
          b.vel.y += Math.cos(elapsed * 0.78 + b.phase * 1.3) * 0.26 * dt;

          // Real moving 3D mouse sphere collider — parts cluster around cursor cleanly
          if (pointer.active) {
            diff.subVectors(b.pos, pointer.worldPos);
            diff.z *= 0.45;
            const dist = diff.length();
            const minD = b.radius + cursorColliderRadius;
            if (dist < minD) {
              const nx = dist > 0.001 ? diff.x / dist : 1;
              const ny = dist > 0.001 ? diff.y / dist : 0;
              const pen = (minD - dist) / minD;

              const push = pen * 22.0 * dt;
              b.vel.x += nx * push + clamp(pointer.vx, -12, 12) * pen * 0.14;
              b.vel.y += ny * push + clamp(pointer.vy, -12, 12) * pen * 0.14;
              b.vel.z += (b.pos.z >= 0 ? 1 : -1) * pen * 1.6 * dt;

              // Playful spin torque from mouse sweep
              b.angVel.y += (pointer.vx * 0.09 - ny * pen * 1.4) * dt * 6;
              b.angVel.x += (-pointer.vy * 0.09 + nx * pen * 1.4) * dt * 6;
            }
          }

          // Smooth air damping
          const damp = Math.pow(0.28, dt);
          b.vel.multiplyScalar(damp);
          b.angVel.multiplyScalar(Math.pow(0.62, dt));

          // Keep slight playful idle tumble alive
          if (b.angVel.length() < 0.22) {
            b.angVel.x += Math.sin(elapsed * 0.4 + b.phase) * 0.04 * dt;
            b.angVel.y += Math.cos(elapsed * 0.35 + b.phase) * 0.04 * dt;
          }

          // Integrate position
          b.pos.addScaledVector(b.vel, dt);
        }

        // Decay pointer velocity smoothly when cursor stops moving
        pointer.vx *= Math.pow(0.05, dt);
        pointer.vy *= Math.pow(0.05, dt);

        // 2. Real body-body 3D collisions + momentum transfer + tumble spin
        for (let i = 0; i < bodies.length; i++) {
          const a = bodies[i];
          for (let j = i + 1; j < bodies.length; j++) {
            const b = bodies[j];
            diff.subVectors(b.pos, a.pos);
            const distSq = diff.lengthSq();
            const minDist = (a.radius + b.radius) * 0.88;
            if (distSq < minDist * minDist && distSq > 1e-6) {
              const dist = Math.sqrt(distSq);
              diff.divideScalar(dist); // unit normal a -> b

              // Positional separation weighted by inverse mass
              const totalMass = a.mass + b.mass;
              const overlap = minDist - dist;
              a.pos.addScaledVector(diff, -overlap * (b.mass / totalMass) * 0.72);
              b.pos.addScaledVector(diff, overlap * (a.mass / totalMass) * 0.72);

              // Elastic impulse along contact normal
              relVel.subVectors(b.vel, a.vel);
              const velAlongNormal = relVel.dot(diff);
              if (velAlongNormal < 0) {
                const restitution = 0.56;
                const jImp =
                  (-(1 + restitution) * velAlongNormal) /
                  (1 / a.mass + 1 / b.mass);
                a.vel.addScaledVector(diff, -jImp / a.mass);
                b.vel.addScaledVector(diff, jImp / b.mass);

                // Subtle tumbling spin on impact
                const spinKick = Math.min(1.4, Math.abs(velAlongNormal) * 0.22);
                a.angVel.x += diff.y * spinKick;
                a.angVel.y -= diff.x * spinKick;
                b.angVel.x -= diff.y * spinKick;
                b.angVel.y += diff.x * spinKick;
              }
            }
          }
        }

        // 3. Soft elastic wall bounds so the dense cluster stays fully inside the stage
        for (const b of bodies) {
          const wx = boundsX - b.radius * 0.45;
          const wy = boundsY - b.radius * 0.45;
          const wz = 2.6;
          if (b.pos.x > wx) {
            b.pos.x = wx;
            b.vel.x = -Math.abs(b.vel.x) * 0.6;
          } else if (b.pos.x < -wx) {
            b.pos.x = -wx;
            b.vel.x = Math.abs(b.vel.x) * 0.6;
          }
          if (b.pos.y > wy) {
            b.pos.y = wy;
            b.vel.y = -Math.abs(b.vel.y) * 0.6;
          } else if (b.pos.y < -wy) {
            b.pos.y = -wy;
            b.vel.y = Math.abs(b.vel.y) * 0.6;
          }
          if (b.pos.z > wz) {
            b.pos.z = wz;
            b.vel.z = -Math.abs(b.vel.z) * 0.5;
          } else if (b.pos.z < -wz) {
            b.pos.z = -wz;
            b.vel.z = Math.abs(b.vel.z) * 0.5;
          }

          // Commit transform to GPU mesh
          b.mesh.position.copy(b.pos);
          const angSpeed = b.angVel.length();
          if (angSpeed > 1e-4) {
            axis.copy(b.angVel).divideScalar(angSpeed);
            deltaQ.setFromAxisAngle(axis, angSpeed * dt);
            b.mesh.quaternion.premultiply(deltaQ);
          }
        }
      }

      // Subtle cobalt rim pulse when user activates audio toggle
      rimBlue.intensity = audioRef.current ? 2.4 + Math.sin(elapsed * 5.2) * 0.9 : 1.7;

      renderer.render(scene, camera);
      if (!reducedRef.current) {
        rafId = window.requestAnimationFrame(animate);
      }
    };

    // Draw initial crisp frame immediately before looping
    animate(performance.now());

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener("pointermove", onPointerMove);
      container.removeEventListener("pointerdown", onPointerDown);
      container.removeEventListener("pointerleave", onPointerLeave);
      envMap.dispose();
      sharedArmGeo.dispose();
      sharedCoreGeo.dispose();
      Object.values(mats).forEach((m) => m.dispose());
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          if (m.geometry !== sharedArmGeo && m.geometry !== sharedCoreGeo) {
            m.geometry.dispose();
          }
        }
      });
      renderer?.dispose();
      if (renderer?.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [isPortal]);

  if (isPortal) {
    return (
      <div className="absolute inset-0 w-full h-full overflow-hidden pointer-events-none select-none">
        {webglReady && (
          <div
            ref={containerRef}
            className="w-full h-full"
            aria-hidden="true"
          />
        )}
      </div>
    );
  }

  return (
    <div className="absolute inset-0 w-full h-full overflow-hidden bg-[#0E1014] select-none cursor-grab active:cursor-grabbing">
      {/* Subtle dark graphite studio backdrop video behind the dense 3D WebGL cluster */}
      {videoSrc && !reducedMotion ? (
        <video
          src={videoSrc}
          poster={posterSrc}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          className="absolute inset-0 w-full h-full object-cover opacity-22"
          aria-hidden="true"
        />
      ) : posterSrc ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={posterSrc}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover opacity-22"
        />
      ) : null}

      {/* Deep charcoal Lusion vignette so glossy cobalt/black/white sculptures pop */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "radial-gradient(ellipse 85% 78% at 50% 48%, rgba(16,18,24,0.18) 0%, rgba(10,11,15,0.84) 100%)",
        }}
      />

      {/* True GPU-accelerated Three.js 3D rigid-body physics cluster */}
      {webglReady ? (
        <div
          ref={containerRef}
          className="relative z-10 w-full h-full"
          aria-label="Interactive dense 3D music sculpture cluster — sweep mouse to scatter"
        />
      ) : (
        <div className="relative z-10 w-full h-full bg-[#0E1014]" />
      )}
    </div>
  );
}
