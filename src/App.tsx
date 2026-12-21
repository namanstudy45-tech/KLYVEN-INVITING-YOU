import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { VideoExportModal } from './components/VideoExportModal';
import type { ExportController } from './utils/videoExporter';

const ORIGINAL_AMBIENT_BG =
  'https://lh3.googleusercontent.com/aida/ALJJyrBKGsi5IpvYZEuid0eHQYuAPhJkvXoEdADgJlOV-w0KdgQOrvIu2AYRwFhHUp_PovRRy6sYUkgMw6vyEyhGo9zVb4F47YD35srI5GwOIrLEwgCo74OrUi-9m6lRWCEJHlzZxNxQl2dHT7AzxgQAAM7wIjAmMitBW3HnQKvGenlKK-TSTx2A-P937qHAL97a6T31hQXF7nXCpsY4Ohh4_2j2-oFJg8kiP9eC7iEtMkkixbxJUkhZ0ToRG_5A0ERJ3A';

const INTRO_DURATION = 9.8;
const TOTAL_SLIDES = 6;

export default function App() {
  const deckRef = useRef<HTMLElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const introHudRef = useRef<HTMLDivElement | null>(null);
  const introCaptionRef = useRef<HTMLDivElement | null>(null);
  const introTimelineFillRef = useRef<HTMLDivElement | null>(null);
  const deckShellRef = useRef<HTMLDivElement | null>(null);
  const slidesViewportRef = useRef<HTMLDivElement | null>(null);
  const slideRefs = useRef<Array<HTMLElement | null>>([]);
  const progressFillRef = useRef<HTMLDivElement | null>(null);
  const counterRef = useRef<HTMLSpanElement | null>(null);
  const autoBtnRef = useRef<HTMLButtonElement | null>(null);
  const dotRefs = useRef<Array<HTMLSpanElement | null>>([]);

  const [scale, setScale] = useState(1);
  const [videoModalOpen, setVideoModalOpen] = useState(false);
  const exportControllerRef = useRef<ExportController | null>(null);

  useEffect(() => {
    const updateScale = () => {
      const s = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
      setScale(s);
    };
    updateScale();
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, []);

  useEffect(() => {
    const deck = deckRef.current;
    const canvas = canvasRef.current;
    const introHud = introHudRef.current;
    const introCaption = introCaptionRef.current;
    const introTimelineFill = introTimelineFillRef.current;
    const deckShell = deckShellRef.current;
    const slidesViewport = slidesViewportRef.current;
    const progressFill = progressFillRef.current;
    const counter = counterRef.current;
    const autoBtn = autoBtnRef.current;

    if (
      !deck ||
      !canvas ||
      !introHud ||
      !introCaption ||
      !introTimelineFill ||
      !deckShell ||
      !slidesViewport ||
      !progressFill ||
      !counter ||
      !autoBtn
    ) {
      return;
    }

    const slides = slideRefs.current.filter((el): el is HTMLElement => el !== null);
    const dots = dotRefs.current.filter((el): el is HTMLSpanElement => el !== null);
    const interactiveCards = deck.querySelectorAll<HTMLElement>(
      '.glass-card, .leader-card, .team-card, .pillar-card'
    );

    let current = 0;
    let autoTimer: number | null = null;
    let introElapsed = 0;
    let introFinished = false;
    let mouseNX = 0;
    let mouseNY = 0;
    let slideTargetYaw = 0;
    let animId = 0;
    let disposed = false;

    function goTo(index: number) {
      current = ((index % slides.length) + slides.length) % slides.length;
      slides.forEach((s, idx) => {
        s.classList.toggle('is-active', idx === current);
        s.classList.toggle('is-prev', idx < current);
      });
      dots.forEach((d, idx) => d.classList.toggle('is-active', idx === current));
      counter!.textContent = `${String(current + 1).padStart(2, '0')} / ${String(
        slides.length
      ).padStart(2, '0')}`;
      progressFill!.style.width = `${((current + 1) / slides.length) * 100}%`;
      slideTargetYaw = (current - 2.5) * 0.14;
    }

    function stopAuto() {
      if (autoTimer !== null) {
        window.clearInterval(autoTimer);
        autoTimer = null;
      }
      autoBtn!.classList.remove('is-playing');
      autoBtn!.textContent = 'Auto';
    }

    function toggleAuto() {
      if (autoTimer !== null) {
        stopAuto();
      } else {
        autoBtn!.classList.add('is-playing');
        autoBtn!.textContent = 'Pause';
        autoTimer = window.setInterval(() => {
          goTo(current + 1);
        }, 4200);
      }
    }

    function openDeckShell() {
      const wasOpen = deckShell!.classList.contains('is-open');
      introFinished = true;
      introHud!.classList.add('is-hidden');
      deckShell!.classList.add('is-open');
      if (!wasOpen) {
        const activeSlide = slides[current];
        if (activeSlide) {
          activeSlide.classList.remove('is-active');
          void activeSlide.offsetWidth;
          activeSlide.classList.add('is-active');
        }
      }
    }

    function replayIntro() {
      stopAuto();
      introElapsed = 0;
      introFinished = false;
      deckShell!.classList.remove('is-open');
      introHud!.classList.remove('is-hidden');
      introCaption!.textContent = 'ENTERING KLYVEN ORBIT';
    }



    const skipIntroBtn = deck.querySelector<HTMLButtonElement>('#skipIntroBtn');
    const replayIntroBtn = deck.querySelector<HTMLButtonElement>('#replayIntroBtn');
    const closingReplayBtn = deck.querySelector<HTMLButtonElement>('#closingReplayBtn');
    const prevBtn = deck.querySelector<HTMLButtonElement>('#prevBtn');
    const nextBtn = deck.querySelector<HTMLButtonElement>('#nextBtn');

    const onAutoClick = () => toggleAuto();
    const onPrevClick = () => {
      stopAuto();
      goTo(current - 1);
    };
    const onNextClick = () => {
      stopAuto();
      goTo(current + 1);
    };
    const onSkipClick = () => {
      introElapsed = INTRO_DURATION;
      openDeckShell();
    };
    const onReplayClick = () => replayIntro();

    autoBtn.addEventListener('click', onAutoClick);
    prevBtn?.addEventListener('click', onPrevClick);
    nextBtn?.addEventListener('click', onNextClick);
    skipIntroBtn?.addEventListener('click', onSkipClick);
    replayIntroBtn?.addEventListener('click', onReplayClick);
    closingReplayBtn?.addEventListener('click', onReplayClick);

    const dotCleanups = dots.map((dot, idx) => {
      const handler = () => {
        stopAuto();
        goTo(idx);
      };
      dot.addEventListener('click', handler);
      return () => dot.removeEventListener('click', handler);
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        stopAuto();
        goTo(current + 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stopAuto();
        goTo(current - 1);
      }
    };
    document.addEventListener('keydown', onKeyDown);

    const cardCleanups: Array<() => void> = [];
    interactiveCards.forEach((card) => {
      const onCardMove = (e: MouseEvent) => {
        const rect = card.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width) * 100;
        const y = ((e.clientY - rect.top) / rect.height) * 100;
        card.style.setProperty('--mx', `${x}%`);
        card.style.setProperty('--my', `${y}%`);
      };
      card.addEventListener('mousemove', onCardMove);
      cardCleanups.push(() => card.removeEventListener('mousemove', onCardMove));
    });

    const onDeckMove = (e: MouseEvent) => {
      const rect = deck.getBoundingClientRect();
      mouseNX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      mouseNY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    };
    deck.addEventListener('mousemove', onDeckMove);

    /* =========================================================================
       HIGH-FI THREE.JS 3D CINEMATIC ENGINE (Exact Original Design)
    ========================================================================= */
    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
      });
    } catch {
      openDeckShell();
    }

    if (renderer) {
      const initialW = window.innerWidth || 1280;
      const initialH = window.innerHeight || 720;
      renderer.setSize(initialW, initialH, false);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.25;

      const scene = new THREE.Scene();
      scene.fog = new THREE.FogExp2(0x060911, 0.024);

      const camera = new THREE.PerspectiveCamera(46, initialW / initialH, 0.1, 240);
      camera.position.set(0, 8, 28);

      let exporting = false;
      const onResizeWebGL = () => {
        if (!renderer || exporting) return;
        const w = window.innerWidth || 1280;
        const h = window.innerHeight || 720;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
      };
      window.addEventListener('resize', onResizeWebGL);

      function createGlowTexture(c1: string, c2: string) {
        const c = document.createElement('canvas');
        c.width = 256;
        c.height = 256;
        const ctx = c.getContext('2d')!;
        const g = ctx.createRadialGradient(128, 128, 4, 128, 128, 128);
        g.addColorStop(0, c1);
        g.addColorStop(0.35, c2);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 256, 256);
        return new THREE.CanvasTexture(c);
      }

      const cyanGlowTex = createGlowTexture('rgba(184,233,255,0.95)', 'rgba(23,105,232,0.35)');
      const mintGlowTex = createGlowTexture('rgba(165,232,209,0.95)', 'rgba(84,200,255,0.28)');

      // Lighting (Exact Original)
      scene.add(new THREE.AmbientLight(0x1769e8, 0.75));
      const keyLight = new THREE.DirectionalLight(0x54c8ff, 2.6);
      keyLight.position.set(14, 28, 18);
      scene.add(keyLight);
      const rimLight = new THREE.DirectionalLight(0xa5e8d1, 1.5);
      rimLight.position.set(-16, 12, -14);
      scene.add(rimLight);
      const impactLight = new THREE.PointLight(0x54c8ff, 0, 35);
      impactLight.position.set(0, -9.5, -4);
      scene.add(impactLight);

      // --- 1. HIGH-FI HOLOGRAPHIC GLOBE ---
      const globeGroup = new THREE.Group();
      const globeCore = new THREE.Mesh(
        new THREE.SphereGeometry(2.3, 48, 48),
        new THREE.MeshPhysicalMaterial({
          color: 0x0b244d,
          emissive: 0x1769e8,
          emissiveIntensity: 0.55,
          roughness: 0.15,
          metalness: 0.7,
          clearcoat: 1.0,
          transparent: true,
          opacity: 0.92,
        })
      );

      const nodeCount = 1100;
      const nodePos = new Float32Array(nodeCount * 3);
      const phi = Math.PI * (3 - Math.sqrt(5));
      for (let i = 0; i < nodeCount; i++) {
        const y = 1 - (i / (nodeCount - 1)) * 2;
        const r = Math.sqrt(1 - y * y);
        const theta = phi * i;
        const rad = 2.42 + (i % 7 === 0 ? 0.08 : 0);
        nodePos[i * 3] = Math.cos(theta) * r * rad;
        nodePos[i * 3 + 1] = y * rad;
        nodePos[i * 3 + 2] = Math.sin(theta) * r * rad;
      }
      const nodeGeo = new THREE.BufferGeometry();
      nodeGeo.setAttribute('position', new THREE.BufferAttribute(nodePos, 3));
      const globeNodes = new THREE.Points(
        nodeGeo,
        new THREE.PointsMaterial({
          color: 0xb8e9ff,
          size: 0.085,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
        })
      );

      const ringMat1 = new THREE.MeshBasicMaterial({
        color: 0x54c8ff,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
      });
      const ringMat2 = new THREE.MeshBasicMaterial({
        color: 0xa5e8d1,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
      });
      const gRing1 = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.028, 12, 100), ringMat1);
      gRing1.rotation.x = Math.PI / 2.4;
      const gRing2 = new THREE.Mesh(new THREE.TorusGeometry(3.65, 0.02, 12, 100), ringMat2);
      gRing2.rotation.y = Math.PI / 3;
      gRing2.rotation.x = -Math.PI / 4;
      const gRing3 = new THREE.Mesh(new THREE.TorusGeometry(4.1, 0.015, 12, 100), ringMat1);
      gRing3.rotation.y = -Math.PI / 5;

      const globeHalo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: cyanGlowTex,
          color: 0x54c8ff,
          transparent: true,
          opacity: 0.55,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      globeHalo.scale.set(11.5, 11.5, 1);

      globeGroup.add(globeCore, globeNodes, gRing1, gRing2, gRing3, globeHalo);
      scene.add(globeGroup);

      // --- 2. HIGH-FI GOD-RAY MIDNIGHT FOREST ---
      const forestGroup = new THREE.Group();
      forestGroup.position.y = -11;

      const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(160, 160, 32, 32),
        new THREE.MeshStandardMaterial({ color: 0x060a12, roughness: 0.25, metalness: 0.8 })
      );
      ground.rotation.x = -Math.PI / 2;
      forestGroup.add(ground);

      const shockwaveMat = new THREE.MeshBasicMaterial({
        color: 0x54c8ff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
      });
      const shockwave = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.75, 64), shockwaveMat);
      shockwave.rotation.x = -Math.PI / 2;
      shockwave.position.set(0, 0.08, -4);
      forestGroup.add(shockwave);

      const rayCanvas = document.createElement('canvas');
      rayCanvas.width = 256;
      rayCanvas.height = 512;
      const rCtx = rayCanvas.getContext('2d')!;
      const hGrad = rCtx.createLinearGradient(0, 0, 256, 0);
      hGrad.addColorStop(0, 'rgba(84,200,255,0)');
      hGrad.addColorStop(0.5, 'rgba(84,200,255,0.16)');
      hGrad.addColorStop(1, 'rgba(84,200,255,0)');
      rCtx.fillStyle = hGrad;
      rCtx.fillRect(0, 0, 256, 512);
      rCtx.globalCompositeOperation = 'destination-in';
      const vGrad = rCtx.createLinearGradient(0, 0, 0, 512);
      vGrad.addColorStop(0, 'rgba(0,0,0,0)');
      vGrad.addColorStop(0.35, 'rgba(0,0,0,1)');
      vGrad.addColorStop(1, 'rgba(0,0,0,0)');
      rCtx.fillStyle = vGrad;
      rCtx.fillRect(0, 0, 256, 512);
      const rayTex = new THREE.CanvasTexture(rayCanvas);

      const rayMat = new THREE.MeshBasicMaterial({
        map: rayTex,
        transparent: true,
        opacity: 0.75,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      for (let i = 0; i < 5; i++) {
        const ray = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 28), rayMat);
        ray.position.set(-10 + i * 5.0, 12, -10 - (i % 3) * 4);
        ray.rotation.z = -0.22;
        forestGroup.add(ray);
      }

      const treeMatA = new THREE.MeshStandardMaterial({
        color: 0x0a162b,
        roughness: 0.45,
        metalness: 0.35,
        flatShading: true,
      });
      const treeMatB = new THREE.MeshStandardMaterial({
        color: 0x10284f,
        roughness: 0.35,
        metalness: 0.45,
        flatShading: true,
      });
      const trunkMat = new THREE.MeshBasicMaterial({ color: 0x04060b });

      for (let i = 0; i < 84; i++) {
        const angle = (i / 84) * Math.PI * 2 + (i % 5) * 0.14;
        const radius = 6.8 + (i % 8) * 3.8;
        const tx = Math.cos(angle) * radius;
        const tz = Math.sin(angle) * radius - 5;
        if (Math.abs(tx) < 5.8 && tz > -7) continue;
        const scaleFactor = 0.85 + (i % 6) * 0.32;

        const tree = new THREE.Group();
        const trunk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.12 * scaleFactor, 0.22 * scaleFactor, 1.5 * scaleFactor, 6),
          trunkMat
        );
        trunk.position.y = 0.75 * scaleFactor;
        const c1 = new THREE.Mesh(
          new THREE.ConeGeometry(1.45 * scaleFactor, 3.0 * scaleFactor, 7),
          i % 2 === 0 ? treeMatA : treeMatB
        );
        c1.position.y = 2.4 * scaleFactor;
        const c2 = new THREE.Mesh(
          new THREE.ConeGeometry(1.1 * scaleFactor, 2.6 * scaleFactor, 7),
          treeMatB
        );
        c2.position.y = 3.8 * scaleFactor;
        const c3 = new THREE.Mesh(
          new THREE.ConeGeometry(0.7 * scaleFactor, 2.0 * scaleFactor, 7),
          treeMatA
        );
        c3.position.y = 5.0 * scaleFactor;
        tree.add(trunk, c1, c2, c3);
        tree.position.set(tx, 0, tz);
        forestGroup.add(tree);
      }
      scene.add(forestGroup);

      // --- 3. SCULPTED 3D CRYSTAL FALCON + WINGTIP LIGHT TRAILS ---
      const birdGroup = new THREE.Group();
      const birdMat = new THREE.MeshPhysicalMaterial({
        color: 0xf5f8ff,
        emissive: 0x1769e8,
        emissiveIntensity: 0.55,
        roughness: 0.15,
        metalness: 0.6,
        clearcoat: 1.0,
        side: THREE.DoubleSide,
      });
      const edgeMat = new THREE.LineBasicMaterial({
        color: 0x54c8ff,
        transparent: true,
        opacity: 0.85,
      });

      const bodyGeo = new THREE.ConeGeometry(0.24, 2.0, 6).rotateX(Math.PI / 2);
      const bodyMesh = new THREE.Mesh(bodyGeo, birdMat);
      const headMesh = new THREE.Mesh(
        new THREE.ConeGeometry(0.14, 0.65, 5).rotateX(-Math.PI / 2),
        birdMat
      );
      headMesh.position.set(0, 0.08, 1.18);
      const tailMesh = new THREE.Mesh(
        new THREE.ConeGeometry(0.45, 1.1, 4).rotateX(-Math.PI / 2),
        birdMat
      );
      tailMesh.position.z = -1.15;
      tailMesh.scale.y = 0.18;

      const innerShape = new THREE.Shape();
      innerShape.moveTo(0, 0.42);
      innerShape.lineTo(1.35, 0.25);
      innerShape.lineTo(1.25, -0.42);
      innerShape.lineTo(0, -0.32);
      innerShape.closePath();
      const innerGeo = new THREE.ShapeGeometry(innerShape);
      innerGeo.rotateX(-Math.PI / 2);

      const outerShape = new THREE.Shape();
      outerShape.moveTo(0, 0.25);
      outerShape.lineTo(1.75, -0.35);
      outerShape.lineTo(1.45, -0.58);
      outerShape.lineTo(0, -0.42);
      outerShape.closePath();
      const outerGeo = new THREE.ShapeGeometry(outerShape);
      outerGeo.rotateX(-Math.PI / 2);

      function makeWingSide(flipX: boolean) {
        const innerPivot = new THREE.Group();
        if (flipX) innerPivot.scale.x = -1;
        const innerMesh = new THREE.Mesh(innerGeo, birdMat);
        const innerEdge = new THREE.LineSegments(new THREE.EdgesGeometry(innerGeo), edgeMat);
        const outerPivot = new THREE.Group();
        outerPivot.position.x = 1.3;
        const outerMesh = new THREE.Mesh(outerGeo, birdMat);
        const outerEdge = new THREE.LineSegments(new THREE.EdgesGeometry(outerGeo), edgeMat);
        const tipMarker = new THREE.Object3D();
        tipMarker.position.set(1.7, 0, -0.35);
        outerPivot.add(outerMesh, outerEdge, tipMarker);
        innerPivot.add(innerMesh, innerEdge, outerPivot);
        return { innerPivot, outerPivot, tipMarker };
      }

      const rightWing = makeWingSide(false);
      const leftWing = makeWingSide(true);

      const birdGlow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: mintGlowTex,
          color: 0x54c8ff,
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      birdGlow.scale.set(5.5, 5.5, 1);

      birdGroup.add(
        bodyMesh,
        headMesh,
        tailMesh,
        rightWing.innerPivot,
        leftWing.innerPivot,
        birdGlow
      );
      birdGroup.visible = false;
      scene.add(birdGroup);

      const TRAIL_LEN = 80;
      function createTrail(colorHex: number) {
        const arr = new Float32Array(TRAIL_LEN * 3);
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
        const pts = new THREE.Points(
          geo,
          new THREE.PointsMaterial({
            map: cyanGlowTex,
            color: colorHex,
            size: 0.42,
            transparent: true,
            opacity: 0.85,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        pts.frustumCulled = false;
        pts.visible = false;
        scene.add(pts);
        return { pts, arr };
      }
      const leftTrail = createTrail(0x54c8ff);
      const rightTrail = createTrail(0xa5e8d1);
      const tipVec = new THREE.Vector3();

      function pushTrail(trail: { pts: THREE.Points; arr: Float32Array }, marker: THREE.Object3D) {
        marker.getWorldPosition(tipVec);
        const a = trail.arr;
        for (let i = TRAIL_LEN - 1; i > 0; i--) {
          a[i * 3] = a[(i - 1) * 3];
          a[i * 3 + 1] = a[(i - 1) * 3 + 1];
          a[i * 3 + 2] = a[(i - 1) * 3 + 2];
        }
        a[0] = tipVec.x;
        a[1] = tipVec.y;
        a[2] = tipVec.z;
        trail.pts.geometry.attributes.position.needsUpdate = true;
      }

      // --- 4. 3D HOLOGRAPHIC KLYVEN PORTAL & CRYSTAL PRISM ---
      const portalGroup = new THREE.Group();
      const pRingMat1 = new THREE.MeshBasicMaterial({
        color: 0x54c8ff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
      });
      const pRingMat2 = new THREE.MeshBasicMaterial({
        color: 0xa5e8d1,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
      });
      const pRingMat3 = new THREE.MeshBasicMaterial({
        color: 0x1769e8,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
      });

      const pRing1 = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.045, 16, 100), pRingMat1);
      const pRing2 = new THREE.Mesh(new THREE.TorusGeometry(3.3, 0.032, 16, 100), pRingMat2);
      const pRing3 = new THREE.Mesh(new THREE.TorusGeometry(4.1, 0.024, 16, 100), pRingMat3);

      const prismGeo = new THREE.OctahedronGeometry(0.95, 0);
      const prismMat = new THREE.MeshPhysicalMaterial({
        color: 0x1769e8,
        emissive: 0x54c8ff,
        emissiveIntensity: 0.9,
        roughness: 0.1,
        metalness: 0.5,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0,
      });
      const portalPrism = new THREE.Mesh(prismGeo, prismMat);
      const prismEdgeMat = new THREE.LineBasicMaterial({
        color: 0xb8e9ff,
        transparent: true,
        opacity: 0,
      });
      portalPrism.add(new THREE.LineSegments(new THREE.EdgesGeometry(prismGeo), prismEdgeMat));

      const portalGlowMat = new THREE.SpriteMaterial({
        map: cyanGlowTex,
        color: 0x54c8ff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const portalGlowSprite = new THREE.Sprite(portalGlowMat);
      portalGlowSprite.scale.set(12, 12, 1);

      portalGroup.add(pRing1, pRing2, pRing3, portalPrism, portalGlowSprite);
      portalGroup.position.set(0, 0, 4.8);
      portalGroup.visible = false;
      scene.add(portalGroup);

      const BURST_COUNT = 160;
      const burstDirs: Array<{ angle: number; speed: number; vz: number }> = [];
      const burstPos = new Float32Array(BURST_COUNT * 3);
      for (let i = 0; i < BURST_COUNT; i++) {
        const a = (i / BURST_COUNT) * Math.PI * 2 + (i % 3) * 0.2;
        const speed = 1.6 + (i % 7) * 0.55;
        burstDirs.push({
          angle: a,
          speed,
          vz: Math.sin(i * 1.7) * 1.2,
        });
      }
      const burstGeo = new THREE.BufferGeometry();
      burstGeo.setAttribute('position', new THREE.BufferAttribute(burstPos, 3));
      const burstMat = new THREE.PointsMaterial({
        map: mintGlowTex,
        color: 0xb8e9ff,
        size: 0.55,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const burstParticles = new THREE.Points(burstGeo, burstMat);
      burstParticles.position.set(0, 0, 4.8);
      burstParticles.visible = false;
      scene.add(burstParticles);

      // --- 5. BIOLUMINESCENT PARTICLES ---
      const pCount = 650;
      const pPos = new Float32Array(pCount * 3);
      for (let i = 0; i < pCount; i++) {
        pPos[i * 3] = (Math.random() - 0.5) * 70;
        pPos[i * 3 + 1] = (Math.random() - 0.25) * 44;
        pPos[i * 3 + 2] = (Math.random() - 0.5) * 70;
      }
      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
      const particles = new THREE.Points(
        pGeo,
        new THREE.PointsMaterial({
          map: cyanGlowTex,
          color: 0x54c8ff,
          size: 0.45,
          transparent: true,
          opacity: 0.78,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      scene.add(particles);

      const clock = new THREE.Clock();
      function smoothstep(min: number, max: number, val: number) {
        const x = Math.max(0, Math.min(1, (val - min) / (max - min)));
        return x * x * (3 - 2 * x);
      }

      function stepScene(
        t: number,
        dt: number,
        isIntroMode: boolean,
        activeSlideIndex: number,
        isExport: boolean
      ) {
        particles.rotation.y += dt * 0.035;

        if (isIntroMode) {
          if (!isExport) {
            introTimelineFill!.style.width = `${Math.min(100, (t / INTRO_DURATION) * 100)}%`;
          }

          if (t < 2.6) {
            if (!isExport) introCaption!.textContent = 'ENTERING KLYVEN ORBIT';
            const p = smoothstep(0, 2.6, t);
            globeGroup.visible = true;
            birdGroup.visible = false;
            leftTrail.pts.visible = false;
            rightTrail.pts.visible = false;
            portalGroup.visible = false;
            burstParticles.visible = false;
            shockwaveMat.opacity = 0;
            impactLight.intensity = 0;
            camera.fov = 46;
            camera.updateProjectionMatrix();

            globeGroup.position.set(Math.sin(p * Math.PI) * -6, 8 - p * 12.2, -12 + p * 9);
            globeGroup.rotation.y += dt * 1.1;
            gRing1.rotation.z += dt * 0.8;
            gRing2.rotation.z -= dt * 1.1;
            gRing3.rotation.x += dt * 0.6;
            globeGroup.scale.setScalar(1.0);

            camera.position.set(Math.sin(p * 1.3) * 3.5, 9.5 - p * 10.5, 25 - p * 9);
            camera.lookAt(globeGroup.position.x * 0.45, globeGroup.position.y * 0.55, -2);
          } else if (t < 4.7) {
            if (!isExport) introCaption!.textContent = 'DESCENDING INTO THE FOREST';
            const p = smoothstep(2.6, 4.7, t);
            globeGroup.visible = p < 0.78;
            globeGroup.position.set(0, -4.2 - p * 6.5, -3);
            globeGroup.rotation.y += dt * (2 + p * 6);
            globeGroup.scale.setScalar(Math.max(0.01, 1 - smoothstep(0.5, 0.78, p)));

            if (p > 0.45) {
              const sw = (p - 0.45) / 0.55;
              shockwave.scale.setScalar(1 + sw * 26);
              shockwaveMat.opacity = (1 - sw) * 0.9;
              impactLight.intensity = (1 - sw) * 6;
            }

            camera.position.set(Math.sin(p * Math.PI) * 2.2, -1 - p * 5.0, 16 - p * 4);
            camera.lookAt(0, -7.8, -4);
          } else if (t < 8.0) {
            globeGroup.visible = false;
            shockwaveMat.opacity = 0;
            impactLight.intensity = 0;

            if (t < 6.6) {
              if (!isExport) introCaption!.textContent = 'A MESSENGER TAKES FLIGHT';
              birdGroup.visible = true;
              leftTrail.pts.visible = true;
              rightTrail.pts.visible = true;
              portalGroup.visible = false;
              burstParticles.visible = false;

              const fp = smoothstep(4.7, 6.6, t);
              const bx = Math.sin(fp * Math.PI * 1.5) * 2.2 * (1 - fp);
              const by = -5.8 + fp * 6.0;
              const bz = -4.5 + fp * 9.3;
              birdGroup.position.set(bx, by, bz);
              birdGroup.rotation.y = Math.cos(fp * Math.PI * 1.5) * 0.32 * (1 - fp);
              birdGroup.rotation.z = -Math.cos(fp * Math.PI * 1.5) * 0.28 * (1 - fp);
              birdGroup.rotation.x = -0.15 * (1 - fp);

              const flap = Math.sin(t * 14);
              rightWing.innerPivot.rotation.z = flap * 0.58;
              rightWing.outerPivot.rotation.z = Math.sin(t * 14 - 0.8) * 0.52;
              leftWing.innerPivot.rotation.z = -flap * 0.58;
              leftWing.outerPivot.rotation.z = -Math.sin(t * 14 - 0.8) * 0.52;
              birdGroup.scale.setScalar(0.85 + fp * 0.45);

              birdGroup.updateMatrixWorld(true);
              pushTrail(leftTrail, leftWing.tipMarker);
              pushTrail(rightTrail, rightWing.tipMarker);

              camera.position.set(bx * 0.2, -3.5 + fp * 3.5, 13.0);
              camera.lookAt(bx * 0.4, by * 0.55, bz * 0.2);
            } else {
              if (!isExport) introCaption!.textContent = 'IGNITING KLYVEN PORTAL';
              const mp = smoothstep(6.6, 8.0, t);

              birdGroup.visible = mp < 0.72;
              leftTrail.pts.visible = mp < 0.65;
              rightTrail.pts.visible = mp < 0.65;
              const spiralR = (1 - mp) * 2.4;
              const spiralA = mp * Math.PI * 2.5;
              birdGroup.position.set(
                Math.cos(spiralA) * spiralR,
                Math.sin(spiralA) * spiralR * 0.6,
                4.8 + (1 - mp) * 1.2
              );
              birdGroup.rotation.z = -spiralA * 0.4;
              birdGroup.rotation.y = Math.sin(spiralA) * 0.5;
              birdGroup.scale.setScalar(Math.max(0.05, 1.25 * (1 - mp * 1.25)));
              if (birdGroup.visible) {
                birdGroup.updateMatrixWorld(true);
                pushTrail(leftTrail, leftWing.tipMarker);
                pushTrail(rightTrail, rightWing.tipMarker);
              }

              portalGroup.visible = true;
              portalGroup.position.set(0, 0, 4.8);
              portalGroup.scale.setScalar(0.35 + mp * 0.65);
              pRing1.rotation.z += dt * 1.8;
              pRing1.rotation.x = (1 - mp) * 0.8;
              pRing2.rotation.z -= dt * 2.4;
              pRing2.rotation.y = (1 - mp) * -0.7;
              pRing3.rotation.z += dt * 1.2;
              portalPrism.rotation.y += dt * 3.0;
              portalPrism.rotation.x += dt * 1.6;
              portalPrism.scale.setScalar(mp);

              pRingMat1.opacity = mp * 0.92;
              pRingMat2.opacity = mp * 0.85;
              pRingMat3.opacity = mp * 0.72;
              prismMat.opacity = mp * 0.92;
              prismEdgeMat.opacity = mp * 0.95;
              portalGlowMat.opacity = mp * 0.75;

              burstParticles.visible = true;
              burstMat.opacity = mp * 0.9;
              const bArr = burstGeo.attributes.position.array as Float32Array;
              for (let i = 0; i < BURST_COUNT; i++) {
                const a = burstDirs[i].angle + mp * 3.2;
                const rad = (0.6 + burstDirs[i].speed * 1.1) * mp;
                bArr[i * 3] = Math.cos(a) * rad;
                bArr[i * 3 + 1] = Math.sin(a) * rad * 0.75;
                bArr[i * 3 + 2] = burstDirs[i].vz * (1 - mp * 0.5);
              }
              burstGeo.attributes.position.needsUpdate = true;

              camera.position.set(0, 0, 12.8);
              camera.lookAt(0, 0, 0);
            }
          } else if (t < INTRO_DURATION) {
            if (!isExport) introCaption!.textContent = 'ENTERING ANNUAL MEETING';
            const p = smoothstep(8.0, INTRO_DURATION, t);

            birdGroup.visible = false;
            leftTrail.pts.visible = false;
            rightTrail.pts.visible = false;
            portalGroup.visible = true;
            burstParticles.visible = p < 0.75;
            burstMat.opacity = Math.max(0, (1 - p / 0.75) * 0.85);

            camera.position.set(0, 0, 12.8 - p * 11.4);
            camera.fov = 46 + Math.sin(p * Math.PI) * 24;
            camera.updateProjectionMatrix();
            camera.lookAt(0, 0, 0);

            portalGroup.scale.setScalar(1.0 + p * 2.4);
            pRing1.rotation.z += dt * 3.2;
            pRing2.rotation.z -= dt * 4.0;
            pRing3.rotation.z += dt * 2.2;
            portalPrism.rotation.y += dt * 5.0;
            portalPrism.scale.setScalar(1 + p * 1.5);

            const fadeOut = 1 - smoothstep(0.35, 0.95, p);
            pRingMat1.opacity = 0.92 * fadeOut;
            pRingMat2.opacity = 0.85 * fadeOut;
            pRingMat3.opacity = 0.72 * fadeOut;
            prismMat.opacity = 0.92 * fadeOut;
            prismEdgeMat.opacity = 0.95 * fadeOut;
            portalGlowMat.opacity = 0.75 * fadeOut;

            if (!isExport && p > 0.28 && !deckShell!.classList.contains('is-open')) {
              deckShell!.classList.add('is-open');
              introHud!.classList.add('is-hidden');
              const activeSlide = slides[current];
              if (activeSlide) {
                activeSlide.classList.remove('is-active');
                void activeSlide.offsetWidth;
                activeSlide.classList.add('is-active');
              }
            }
          } else {
            portalGroup.visible = false;
            burstParticles.visible = false;
            camera.fov = 46;
            camera.updateProjectionMatrix();
            if (!isExport) openDeckShell();
          }
        } else {
          globeGroup.visible = true;
          birdGroup.visible = false;
          leftTrail.pts.visible = false;
          rightTrail.pts.visible = false;
          portalGroup.visible = false;
          burstParticles.visible = false;

          if (camera.fov !== 46) {
            camera.fov = 46;
            camera.updateProjectionMatrix();
          }

          const nx = isExport ? 0 : mouseNX;
          const ny = isExport ? 0 : mouseNY;
          const yaw = isExport ? (activeSlideIndex - 2.5) * 0.14 : slideTargetYaw;

          globeGroup.position.set(7.6 + nx * 0.9 - yaw * 6, 1.0 - ny * 0.6, -6.5);
          globeGroup.scale.setScalar(0.88);
          globeGroup.rotation.y += dt * 0.32;
          gRing1.rotation.z += dt * 0.35;
          gRing2.rotation.z -= dt * 0.45;

          const ease = isExport ? 0.08 : 0.05;
          camera.position.x += (nx * 1.4 + yaw * 4 - camera.position.x) * ease;
          camera.position.y += (-ny * 0.9 - camera.position.y) * ease;
          camera.position.z += (18.5 - camera.position.z) * ease;
          camera.lookAt(0, -1, 0);

          if (!isExport) {
            slidesViewport!.style.transform = `rotateY(${nx * 2.2}deg) rotateX(${-ny * 1.6}deg)`;
          }
        }
      }

      const animate = () => {
        if (disposed || exporting) return;
        animId = requestAnimationFrame(animate);
        const dt = Math.min(clock.getDelta(), 0.05);
        if (!introFinished) {
          introElapsed += dt;
        }
        stepScene(introElapsed, dt, !introFinished, current, false);
        renderer!.render(scene, camera);
      };

      // Saved live state while running deterministic offline HD video export
      let savedPixelRatio = 1;
      let savedFov = 46;
      let savedIntroElapsed = 0;
      let savedIntroFinished = false;
      let savedCurrent = 0;
      const savedCamPos = new THREE.Vector3();
      let savedParticlesRotY = 0;
      const savedGlobeRot = new THREE.Euler();
      const savedGRing1Rot = new THREE.Euler();
      const savedGRing2Rot = new THREE.Euler();
      const savedGRing3Rot = new THREE.Euler();
      const savedPRing1Rot = new THREE.Euler();
      const savedPRing2Rot = new THREE.Euler();
      const savedPRing3Rot = new THREE.Euler();
      const savedPrismRot = new THREE.Euler();

      exportControllerRef.current = {
        beginExport: (width: number, height: number) => {
          stopAuto();
          savedPixelRatio = renderer!.getPixelRatio();
          savedFov = camera.fov;
          savedIntroElapsed = introElapsed;
          savedIntroFinished = introFinished;
          savedCurrent = current;
          savedCamPos.copy(camera.position);
          savedParticlesRotY = particles.rotation.y;
          savedGlobeRot.copy(globeGroup.rotation);
          savedGRing1Rot.copy(gRing1.rotation);
          savedGRing2Rot.copy(gRing2.rotation);
          savedGRing3Rot.copy(gRing3.rotation);
          savedPRing1Rot.copy(pRing1.rotation);
          savedPRing2Rot.copy(pRing2.rotation);
          savedPRing3Rot.copy(pRing3.rotation);
          savedPrismRot.copy(portalPrism.rotation);

          exporting = true;
          cancelAnimationFrame(animId);

          leftTrail.arr.fill(0);
          leftTrail.pts.geometry.attributes.position.needsUpdate = true;
          rightTrail.arr.fill(0);
          rightTrail.pts.geometry.attributes.position.needsUpdate = true;

          particles.rotation.y = 0;
          globeGroup.rotation.set(0, 0, 0);
          gRing1.rotation.set(Math.PI / 2.4, 0, 0);
          gRing2.rotation.set(-Math.PI / 4, Math.PI / 3, 0);
          gRing3.rotation.set(0, -Math.PI / 5, 0);
          pRing1.rotation.set(0, 0, 0);
          pRing2.rotation.set(0, 0, 0);
          pRing3.rotation.set(0, 0, 0);
          portalPrism.rotation.set(0, 0, 0);
          shockwave.scale.setScalar(1);
          shockwaveMat.opacity = 0;
          impactLight.intensity = 0;
          portalGroup.visible = false;
          burstParticles.visible = false;
          birdGroup.visible = false;

          renderer!.setPixelRatio(1);
          renderer!.setSize(width, height, false);
          camera.aspect = width / height;
          camera.fov = 46;
          camera.updateProjectionMatrix();
        },
        renderExportFrame: (elapsed: number, dt: number, slideIndex: number, isIntro: boolean) => {
          if (disposed || !renderer) return;
          stepScene(elapsed, dt, isIntro, slideIndex, true);
          renderer.render(scene, camera);
        },
        endExport: () => {
          if (disposed || !renderer) return;
          const w = window.innerWidth || 1280;
          const h = window.innerHeight || 720;
          renderer.setPixelRatio(savedPixelRatio);
          renderer.setSize(w, h, false);
          camera.aspect = w / h;
          camera.fov = savedFov;
          camera.position.copy(savedCamPos);
          camera.updateProjectionMatrix();

          introElapsed = savedIntroElapsed;
          introFinished = savedIntroFinished;
          current = savedCurrent;
          particles.rotation.y = savedParticlesRotY;
          globeGroup.rotation.copy(savedGlobeRot);
          gRing1.rotation.copy(savedGRing1Rot);
          gRing2.rotation.copy(savedGRing2Rot);
          gRing3.rotation.copy(savedGRing3Rot);
          pRing1.rotation.copy(savedPRing1Rot);
          pRing2.rotation.copy(savedPRing2Rot);
          pRing3.rotation.copy(savedPRing3Rot);
          portalPrism.rotation.copy(savedPrismRot);

          leftTrail.arr.fill(0);
          leftTrail.pts.geometry.attributes.position.needsUpdate = true;
          rightTrail.arr.fill(0);
          rightTrail.pts.geometry.attributes.position.needsUpdate = true;

          clock.getDelta();
          exporting = false;
          animId = requestAnimationFrame(animate);
        },
        getCanvas: () => canvas,
      };

      animate();

      return () => {
        disposed = true;
        exportControllerRef.current = null;
        cancelAnimationFrame(animId);
        stopAuto();
        window.removeEventListener('resize', onResizeWebGL);
        autoBtn.removeEventListener('click', onAutoClick);
        prevBtn?.removeEventListener('click', onPrevClick);
        nextBtn?.removeEventListener('click', onNextClick);
        skipIntroBtn?.removeEventListener('click', onSkipClick);
        replayIntroBtn?.removeEventListener('click', onReplayClick);
        closingReplayBtn?.removeEventListener('click', onReplayClick);
        dotCleanups.forEach((fn) => fn());
        cardCleanups.forEach((fn) => fn());
        document.removeEventListener('keydown', onKeyDown);
        deck.removeEventListener('mousemove', onDeckMove);
        renderer?.dispose();
      };
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(animId);
      stopAuto();
      autoBtn.removeEventListener('click', onAutoClick);
      prevBtn?.removeEventListener('click', onPrevClick);
      nextBtn?.removeEventListener('click', onNextClick);
      skipIntroBtn?.removeEventListener('click', onSkipClick);
      replayIntroBtn?.removeEventListener('click', onReplayClick);
      closingReplayBtn?.removeEventListener('click', onReplayClick);
      dotCleanups.forEach((fn) => fn());
      cardCleanups.forEach((fn) => fn());
      document.removeEventListener('keydown', onKeyDown);
      deck.removeEventListener('mousemove', onDeckMove);
    };
  }, []);

  return (
    <div className="deck-stage-wrap">
      <main className="deck" tabIndex={0} id="deck" ref={deckRef}>
        <img
          className="ambient-bg"
          src={ORIGINAL_AMBIENT_BG}
          alt=""
          referrerPolicy="no-referrer"
        />
        <div className="ambient-orb ambient-orb-1" id="orb1" />
        <div className="ambient-orb ambient-orb-2" id="orb2" />
        <div className="ambient-scrim" />

        {/* Real-time 3D WebGL Stage */}
        <canvas id="webglStage" ref={canvasRef} />

        {/* 3D Cinematic Intro HUD */}
        <div className="intro-hud" id="introHud" ref={introHudRef}>
          <div className="intro-top">
            <div className="intro-badge">KLYVEN · 3D CINEMATIC</div>
            <button className="intro-skip" id="skipIntroBtn" type="button">
              Skip Intro →
            </button>
          </div>
          <div className="intro-caption-wrap">
            <div className="intro-caption" id="introCaption" ref={introCaptionRef}>
              INITIALIZING KLYVEN GLOBE
            </div>
            <div className="intro-timeline">
              <div
                className="intro-timeline-fill"
                id="introTimelineFill"
                ref={introTimelineFillRef}
              />
            </div>
          </div>
        </div>

        {/* 3D Unfolding Presentation Shell */}
        <div className="deck-3d-shell" id="deckShell" ref={deckShellRef}>
          <div className="deck-frame" />
          <div className="deck-progress-track">
            <div className="deck-progress-fill" id="progressFill" ref={progressFillRef} />
          </div>

          {/* Top Chrome */}
          <header className="deck-header">
            <div className="brand-lockup" aria-label="KLYVEN">
              <svg
                className="brand-k-mark"
                width="24"
                height="28"
                viewBox="0 0 56 64"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path d="M8 12.5L21 2V40L8 55V12.5Z" fill="#54C8FF" />
                <path
                  d="M21 31.5L31 24.5L51 58.5H39.5C37.2 58.5 35.4 57.4 34 55.6L21 38.5V31.5Z"
                  fill="#1769E8"
                />
                <path d="M8 55L36.5 14H51L17.5 49.5L8 55Z" fill="#54C8FF" />
              </svg>
              <svg
                width="112"
                height="16"
                viewBox="0 0 272 40"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path d="M0 4H5.2V36H0V4Z" fill="#F5F8FF" />
                <path
                  d="M5.2 21.5L22.5 4H29.5L11.2 22.2L30 36H22.8L5.2 22.5V21.5Z"
                  fill="#F5F8FF"
                />
                <path d="M18.6 7.9L22.5 4H29.5L23.1 10.4L18.6 7.9Z" fill="#54C8FF" />
                <path d="M46 4H51.2V31.2H73V36H46V4Z" fill="#F5F8FF" />
                <path
                  d="M87 4H93.2L103.5 19.6L113.8 4H120L106.1 24.2V36H100.9V24.2L87 4Z"
                  fill="#F5F8FF"
                />
                <path
                  d="M134 4H139.8L150.5 29.8L161.2 4H167L153.1 36H147.9L134 4Z"
                  fill="#F5F8FF"
                />
                <path d="M184 4H212V8.8H184V4Z" fill="#F5F8FF" />
                <path d="M184 17.6H208.5V22.4H184V17.6Z" fill="#F5F8FF" />
                <path d="M184 31.2H212V36H184V31.2Z" fill="#F5F8FF" />
                <path
                  d="M230 4H235.5L257.8 28.4V4H263V36H257.5L235.2 11.6V36H230V4Z"
                  fill="#F5F8FF"
                />
              </svg>
            </div>
            <div className="deck-meta">
              ANNUAL MEETING <span>30 DEC 2026</span>
            </div>
          </header>

          {/* Slides */}
          <div
            className="slides-scale-frame"
            style={{ transform: `translate(-50%, -50%) scale(${scale})` }}
          >
            <div className="slides-viewport" ref={slidesViewportRef}>
            {/* Slide 1: Title */}
            <section
              className="slide is-active"
              ref={(el) => {
                slideRefs.current[0] = el;
              }}
            >
              <div className="hero-split">
                <div>
                  <div className="eyebrow">
                    <span className="eyebrow-bar" />
                    KLYVEN
                  </div>
                  <h1 className="slide-title hero-title">Annual Meeting</h1>
                  <p className="slide-subtitle">
                    Technology with clarity. Innovation without noise.
                  </p>
                  <div className="hero-date-pill">
                    <span className="date-dot" />
                    <span>30 December 2026</span>
                  </div>
                </div>
                <div className="hero-crest-wrap">
                  <div className="hero-orbit" />
                  <div className="hero-orbit-inner" />
                  <div className="hero-crest-card">
                    <svg
                      width="64"
                      height="74"
                      viewBox="0 0 56 64"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path d="M8 12.5L21 2V40L8 55V12.5Z" fill="#54C8FF" />
                      <path
                        d="M21 31.5L31 24.5L51 58.5H39.5C37.2 58.5 35.4 57.4 34 55.6L21 38.5V31.5Z"
                        fill="#1769E8"
                      />
                      <path d="M8 55L36.5 14H51L17.5 49.5L8 55Z" fill="#54C8FF" />
                    </svg>
                    <span className="hero-crest-label">KLYVEN · 2026</span>
                  </div>
                </div>
              </div>
            </section>

            {/* Slide 2: Agenda */}
            <section
              className="slide"
              ref={(el) => {
                slideRefs.current[1] = el;
              }}
            >
              <div className="eyebrow">
                <span className="eyebrow-bar" />
                01 · Overview
              </div>
              <h2 className="slide-title">Meeting Agenda</h2>
              <div className="agenda-grid">
                <div className="glass-card is-elite">
                  <div className="agenda-top">
                    <div className="agenda-icon-box">
                      <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <polygon points="12 2 19 21 12 17 5 21 12 2" />
                      </svg>
                    </div>
                    <div className="agenda-num">01 · OPENING</div>
                  </div>
                  <div>
                    <div className="agenda-heading">Opening &amp; Vision</div>
                    <p className="agenda-desc">
                      Reflecting on our foundation and aligning on KLYVEN’s direction.
                    </p>
                  </div>
                </div>
                <div className="glass-card">
                  <div className="agenda-top">
                    <div className="agenda-icon-box">
                      <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                        <circle cx="9" cy="7" r="4" />
                        <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                      </svg>
                    </div>
                    <div className="agenda-num">02 · PEOPLE</div>
                  </div>
                  <div>
                    <div className="agenda-heading">Leadership &amp; Team</div>
                    <p className="agenda-desc">
                      Recognizing the founders and core leads driving execution.
                    </p>
                  </div>
                </div>
                <div className="glass-card">
                  <div className="agenda-top">
                    <div className="agenda-icon-box">
                      <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <path d="M12 2L2 7l10 5 10-5-10-5z" />
                        <path d="M2 17l10 5 10-5" />
                        <path d="M2 12l10 5 10-5" />
                      </svg>
                    </div>
                    <div className="agenda-num">03 · STRATEGY</div>
                  </div>
                  <div>
                    <div className="agenda-heading">2027 Strategic Priorities</div>
                    <p className="agenda-desc">
                      Product architecture, brand growth, and operational focus.
                    </p>
                  </div>
                </div>
                <div className="glass-card">
                  <div className="agenda-top">
                    <div className="agenda-icon-box">
                      <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <circle cx="12" cy="12" r="10" />
                        <polyline points="12 6 12 12 16 14" />
                      </svg>
                    </div>
                    <div className="agenda-num">04 · CLOSING</div>
                  </div>
                  <div>
                    <div className="agenda-heading">Open Discussion &amp; Closing</div>
                    <p className="agenda-desc">
                      Team Q&amp;A, next milestones, and key commitments.
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* Slide 3: Founding Leadership */}
            <section
              className="slide"
              ref={(el) => {
                slideRefs.current[2] = el;
              }}
            >
              <div className="eyebrow">
                <span className="eyebrow-bar" />
                02 · Leadership
              </div>
              <h2 className="slide-title">Founding Leadership</h2>
              <div className="founders-grid">
                <div className="leader-card">
                  <div className="card-top-row">
                    <div className="monogram-badge">NS</div>
                    <div className="leader-notch" />
                  </div>
                  <div>
                    <div className="leader-name">Naman Sharma</div>
                    <div className="leader-role">
                      <span className="eyebrow-bar" />
                      FOUNDER
                    </div>
                  </div>
                </div>
                <div className="leader-card">
                  <div className="card-top-row">
                    <div className="monogram-badge">AM</div>
                    <div className="leader-notch" />
                  </div>
                  <div>
                    <div className="leader-name">Ayush Mishra</div>
                    <div className="leader-role">
                      <span className="eyebrow-bar" />
                      FOUNDER
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Slide 4: Core Team */}
            <section
              className="slide"
              ref={(el) => {
                slideRefs.current[3] = el;
              }}
            >
              <div className="eyebrow">
                <span className="eyebrow-bar" />
                03 · Core Team
              </div>
              <h2 className="slide-title">People &amp; Growth</h2>
              <div className="team-grid">
                <div className="team-card">
                  <div className="card-top-row">
                    <div className="monogram-badge is-standard">AF</div>
                    <div className="team-notch" />
                  </div>
                  <div>
                    <div className="team-name">Alina Farooqui</div>
                    <div className="team-role">HR</div>
                  </div>
                </div>
                <div className="team-card">
                  <div className="card-top-row">
                    <div className="monogram-badge is-standard">VP</div>
                    <div className="team-notch" />
                  </div>
                  <div>
                    <div className="team-name">Vinayak Pandey</div>
                    <div className="team-role">MARKETING LEADER</div>
                  </div>
                </div>
                <div className="team-card">
                  <div className="card-top-row">
                    <div className="monogram-badge is-standard">KK</div>
                    <div className="team-notch" />
                  </div>
                  <div>
                    <div className="team-name">Kritarth Kesarwani</div>
                    <div className="team-role">MARKETING &amp; CREATIVE</div>
                  </div>
                </div>
              </div>
            </section>

            {/* Slide 5: Strategic Pillars */}
            <section
              className="slide"
              ref={(el) => {
                slideRefs.current[4] = el;
              }}
            >
              <div className="eyebrow">
                <span className="eyebrow-bar" />
                04 · Direction
              </div>
              <h2 className="slide-title">Looking Ahead to 2027</h2>
              <div className="pillars-grid">
                <div className="pillar-card">
                  <div className="pillar-head">
                    <div className="pillar-tag">CREATE</div>
                    <div className="agenda-icon-box">
                      <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
                      </svg>
                    </div>
                  </div>
                  <div>
                    <div className="pillar-title">Product &amp; AI Systems</div>
                    <p className="pillar-copy">
                      Build intentional technology with clear architecture and precision.
                    </p>
                  </div>
                  <div className="pillar-foot">SYSTEMS &amp; ARCHITECTURE</div>
                </div>
                <div className="pillar-card">
                  <div className="pillar-head">
                    <div className="pillar-tag">CONNECT</div>
                    <div className="agenda-icon-box">
                      <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <circle cx="18" cy="5" r="3" />
                        <circle cx="6" cy="12" r="3" />
                        <circle cx="18" cy="19" r="3" />
                        <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                        <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
                      </svg>
                    </div>
                  </div>
                  <div>
                    <div className="pillar-title">Brand &amp; Presence</div>
                    <p className="pillar-copy">
                      Grow KLYVEN’s voice through cohesive creative and market outreach.
                    </p>
                  </div>
                  <div className="pillar-foot">BRAND &amp; MARKET VOICE</div>
                </div>
                <div className="pillar-card">
                  <div className="pillar-head">
                    <div className="pillar-tag">ELEVATE</div>
                    <div className="agenda-icon-box">
                      <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
                        <polyline points="17 6 23 6 23 12" />
                      </svg>
                    </div>
                  </div>
                  <div>
                    <div className="pillar-title">Team &amp; Craft</div>
                    <p className="pillar-copy">
                      Raise the bar on execution, communication, and leadership.
                    </p>
                  </div>
                  <div className="pillar-foot">CRAFT &amp; EXECUTION</div>
                </div>
              </div>
            </section>

            {/* Slide 6: Closing */}
            <section
              className="slide"
              ref={(el) => {
                slideRefs.current[5] = el;
              }}
            >
              <div className="closing-stage">
                <div className="closing-emblem">
                  <svg
                    width="32"
                    height="36"
                    viewBox="0 0 56 64"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path d="M8 12.5L21 2V40L8 55V12.5Z" fill="#54C8FF" />
                    <path
                      d="M21 31.5L31 24.5L51 58.5H39.5C37.2 58.5 35.4 57.4 34 55.6L21 38.5V31.5Z"
                      fill="#1769E8"
                    />
                    <path d="M8 55L36.5 14H51L17.5 49.5L8 55Z" fill="#54C8FF" />
                  </svg>
                </div>
                <div className="eyebrow">
                  <span className="eyebrow-bar" />
                  30 December 2026
                </div>
                <h2 className="slide-title hero-title">Thank You</h2>
                <p className="slide-subtitle">Join us as we shape what comes next.</p>
                <button className="closing-cta" id="closingReplayBtn" type="button">
                  Replay 3D Experience
                </button>
              </div>
            </section>
            </div>
          </div>

          {/* Bottom Navigation */}
          <footer className="deck-footer">
            <p className="footer-tagline">CREATE • CONNECT • ELEVATE</p>
            <div className="deck-controls">
              <span className="slide-counter" id="slideCounter" ref={counterRef}>
                01 / 06
              </span>
              <button className="nav-btn" id="replayIntroBtn" type="button">
                3D Intro
              </button>
              <button
                className="nav-btn"
                id="exportVideoBtn"
                type="button"
                onClick={() => setVideoModalOpen(true)}
              >
                Video
              </button>
              <button className="nav-btn" id="autoBtn" type="button" ref={autoBtnRef}>
                Auto
              </button>
              <button className="nav-btn" id="prevBtn" type="button">
                Prev
              </button>
              <div className="dots" id="dots">
                {Array.from({ length: TOTAL_SLIDES }).map((_, idx) => (
                  <span
                    key={idx}
                    className={`dot${idx === 0 ? ' is-active' : ''}`}
                    ref={(el) => {
                      dotRefs.current[idx] = el;
                    }}
                  />
                ))}
              </div>
              <button className="nav-btn" id="nextBtn" type="button">
                Next
              </button>
            </div>
          </footer>
        </div>
      </main>

      <VideoExportModal
        open={videoModalOpen}
        onClose={() => setVideoModalOpen(false)}
        controllerRef={exportControllerRef}
        ambientBgUrl={ORIGINAL_AMBIENT_BG}
      />
    </div>
  );
}
