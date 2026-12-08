import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

interface PhysicsAstrolabeHeroProps {
  className?: string;
}

/**
 * Original 3D Interactive Physics Harmonic Astrolabe.
 * Built with Three.js PBR (brushed titanium & brass gimbal rings, refractive optical octahedron prism,
 * and three inclined quantum orbitals) with WebGL context-loss & reduced-motion SVG fallback.
 */
export const PhysicsAstrolabeHero: React.FC<PhysicsAstrolabeHeroProps> = ({
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pulseImpulseRef = useRef<number>(0);
  const pointerTargetRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [pulseCount, setPulseCount] = useState(0);
  const [fallbackMode, setFallbackMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    if (
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return true;
    }
    return false;
  });

  useEffect(() => {
    if (fallbackMode) return;
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      const probeCanvas = document.createElement('canvas');
      const gl =
        probeCanvas.getContext('webgl2', { antialias: true, alpha: true }) ||
        probeCanvas.getContext('webgl', { antialias: true, alpha: true });
      if (!gl) {
        setFallbackMode(true);
        return;
      }

      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setFallbackMode(true);
      return;
    }

    const glCtx = renderer.getContext();
    const debugInfo = glCtx.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = debugInfo
      ? String(glCtx.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || '')
      : '';
    const isSoftwareGl = /swiftshader|llvmpipe|software/i.test(rendererStr);

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.style.background = 'transparent';
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
    camera.position.set(0, 0.25, 5.2);
    camera.lookAt(0, 0, 0);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new RoomEnvironment();
    const envRT = pmrem.fromScene(envScene, 0.04);
    scene.environment = envRT.texture;
    envScene.dispose();

    // Three-point studio lighting
    const hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x0f172a, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.55);
    keyLight.position.set(4.5, 5.5, 4.2);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.15);
    rimLight.position.set(-4.2, 2.2, -3.5);
    scene.add(rimLight);

    const coreLight = new THREE.PointLight(0x60a5fa, 1.4, 6);
    coreLight.position.set(0, 0, 0);
    scene.add(coreLight);

    // Master assembly
    const root = new THREE.Group();
    scene.add(root);

    const disposables: Array<{ dispose: () => void }> = [];

    // 1. Inner Quantum Energy Sphere
    const energyGeo = new THREE.IcosahedronGeometry(0.32, 2);
    const energyMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 1.35,
      roughness: 0.18,
      metalness: 0.1,
    });
    const energyMesh = new THREE.Mesh(energyGeo, energyMat);
    root.add(energyMesh);
    disposables.push(energyGeo, energyMat);

    // 2. Refractive Optical Octahedron Prism Core
    const prismGeo = new THREE.OctahedronGeometry(0.68, 0);
    const prismMat = new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      emissive: 0x1d4ed8,
      emissiveIntensity: 0.22,
      roughness: 0.08,
      metalness: 0.05,
      transmission: 0.55,
      thickness: 0.9,
      ior: 1.52,
      clearcoat: 1,
      clearcoatRoughness: 0.06,
      transparent: true,
      opacity: 0.9,
    });
    const prismMesh = new THREE.Mesh(prismGeo, prismMat);
    root.add(prismMesh);
    disposables.push(prismGeo, prismMat);

    // Subtle precision wireframe edge highlight on prism
    const edgeGeo = new THREE.EdgesGeometry(prismGeo);
    const edgeMat = new THREE.LineBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.75,
    });
    const prismEdges = new THREE.LineSegments(edgeGeo, edgeMat);
    prismMesh.add(prismEdges);
    disposables.push(edgeGeo, edgeMat);

    // 3. Concentric Gimbal & Orbital Rings
    const cobaltRingGeo = new THREE.TorusGeometry(1.06, 0.042, 24, 96);
    const cobaltRingMat = new THREE.MeshStandardMaterial({
      color: 0x2563eb,
      emissive: 0x1e40af,
      emissiveIntensity: 0.28,
      roughness: 0.24,
      metalness: 0.85,
    });
    const cobaltRing = new THREE.Mesh(cobaltRingGeo, cobaltRingMat);
    cobaltRing.rotation.set(0.65, 0.4, 0.2);
    root.add(cobaltRing);
    disposables.push(cobaltRingGeo, cobaltRingMat);

    const titaniumRingGeo = new THREE.TorusGeometry(1.34, 0.032, 24, 96);
    const titaniumRingMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.2,
      metalness: 0.92,
    });
    const titaniumRing = new THREE.Mesh(titaniumRingGeo, titaniumRingMat);
    titaniumRing.rotation.set(-0.78, -0.32, 0.55);
    root.add(titaniumRing);
    disposables.push(titaniumRingGeo, titaniumRingMat);

    const brassRingGeo = new THREE.TorusGeometry(1.56, 0.026, 20, 96);
    const brassRingMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xb45309,
      emissiveIntensity: 0.16,
      roughness: 0.22,
      metalness: 0.88,
    });
    const brassRing = new THREE.Mesh(brassRingGeo, brassRingMat);
    brassRing.rotation.set(1.18, 0.5, -0.45);
    root.add(brassRing);
    disposables.push(brassRingGeo, brassRingMat);

    // 4. Precision Equator Degree Ticks on Titanium Ring
    const tickGeo = new THREE.BoxGeometry(0.025, 0.09, 0.025);
    const tickMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.45,
      roughness: 0.25,
      metalness: 0.7,
    });
    disposables.push(tickGeo, tickMat);

    for (let i = 0; i < 8; i += 1) {
      const angle = (i / 8) * Math.PI * 2;
      const tick = new THREE.Mesh(tickGeo, tickMat);
      tick.position.set(Math.cos(angle) * 1.34, Math.sin(angle) * 1.34, 0);
      tick.rotation.z = angle + Math.PI / 2;
      titaniumRing.add(tick);
    }

    // 5. Three Orbiting Quantum Electron Nodes
    const electronGeo = new THREE.SphereGeometry(0.088, 20, 20);
    const electronBlueMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x0284c7,
      emissiveIntensity: 1.4,
      roughness: 0.15,
      metalness: 0.2,
    });
    const electronAmberMat = new THREE.MeshStandardMaterial({
      color: 0xfde68a,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.45,
      roughness: 0.15,
      metalness: 0.2,
    });
    const electronWhiteMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.1,
      roughness: 0.15,
      metalness: 0.2,
    });
    disposables.push(
      electronGeo,
      electronBlueMat,
      electronAmberMat,
      electronWhiteMat
    );

    const electronA = new THREE.Mesh(electronGeo, electronBlueMat);
    const electronB = new THREE.Mesh(electronGeo, electronWhiteMat);
    const electronC = new THREE.Mesh(electronGeo, electronAmberMat);
    cobaltRing.add(electronA);
    titaniumRing.add(electronB);
    brassRing.add(electronC);

    // 6. Harmonic Shockwave Pulse Ring (activates on tap/click)
    const shockGeo = new THREE.RingGeometry(1.15, 1.24, 64);
    const shockMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
    });
    const shockMesh = new THREE.Mesh(shockGeo, shockMat);
    scene.add(shockMesh);
    disposables.push(shockGeo, shockMat);

    const resize = () => {
      if (!renderer || !container) return;
      const w = Math.max(120, container.clientWidth);
      const h = Math.max(120, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    resize();

    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => resize())
        : null;
    observer?.observe(container);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setFallbackMode(true);
    };
    canvas.addEventListener('webglcontextlost', handleContextLost);

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let shockAge = 99;
    let lastSeenImpulse = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (pulseImpulseRef.current > lastSeenImpulse) {
        lastSeenImpulse = pulseImpulseRef.current;
        shockAge = 0;
      }

      const impulseBoost = shockAge < 1.1 ? Math.exp(-shockAge * 3.2) * 2.8 : 0;
      elapsed += dt * (1 + impulseBoost);
      shockAge += dt;

      // Floating harmonic bob
      root.position.y = Math.sin(elapsed * 1.45) * 0.06;

      // Pointer-responsive damped attitude
      const targetRotY = pointerTargetRef.current.x * 0.42;
      const targetRotX = pointerTargetRef.current.y * 0.28;
      root.rotation.y += (targetRotY - root.rotation.y) * Math.min(1, dt * 6);
      root.rotation.x += (targetRotX - root.rotation.x) * Math.min(1, dt * 6);

      // Prism & internal core spin
      prismMesh.rotation.y = elapsed * 0.55;
      prismMesh.rotation.x = Math.sin(elapsed * 0.45) * 0.22;
      energyMesh.rotation.y = -elapsed * 0.9;
      energyMesh.rotation.z = elapsed * 0.6;
      const pulseScale = 1 + Math.sin(elapsed * 3.2) * 0.06 + impulseBoost * 0.06;
      energyMesh.scale.setScalar(pulseScale);
      coreLight.intensity = 1.35 + impulseBoost * 0.8;

      // Precessing gimbal rings
      cobaltRing.rotation.z += dt * (0.42 + impulseBoost * 0.6);
      cobaltRing.rotation.x = 0.65 + Math.sin(elapsed * 0.5) * 0.18;

      titaniumRing.rotation.z -= dt * (0.31 + impulseBoost * 0.45);
      titaniumRing.rotation.y = -0.32 + Math.cos(elapsed * 0.42) * 0.16;

      brassRing.rotation.z += dt * (0.24 + impulseBoost * 0.55);
      brassRing.rotation.x = 1.18 + Math.sin(elapsed * 0.36 + 1.2) * 0.15;

      // Orbital electrons moving on ring planes
      const a1 = elapsed * 1.65;
      electronA.position.set(Math.cos(a1) * 1.06, Math.sin(a1) * 1.06, 0);

      const a2 = -elapsed * 1.35 + 2.1;
      electronB.position.set(Math.cos(a2) * 1.34, Math.sin(a2) * 1.34, 0);

      const a3 = elapsed * 1.1 + 4.2;
      electronC.position.set(Math.cos(a3) * 1.56, Math.sin(a3) * 1.56, 0);

      // Resonance shockwave ring on click
      if (shockAge < 0.75) {
        const p = shockAge / 0.75;
        shockMesh.scale.setScalar(0.85 + p * 1.15);
        shockMat.opacity = (1 - p) * 0.58;
      } else {
        shockMat.opacity = 0;
      }

      renderer?.render(scene, camera);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      observer?.disconnect();
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      for (const item of disposables) {
        item.dispose();
      }
      envRT.dispose();
      pmrem.dispose();
      renderer?.dispose();
      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
    };
  }, [fallbackMode]);

  const triggerPulse = () => {
    pulseImpulseRef.current += 1;
    setPulseCount((c) => c + 1);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    pointerTargetRef.current = { x: nx, y: ny };
  };

  const handlePointerLeave = () => {
    pointerTargetRef.current = { x: 0, y: 0 };
  };

  return (
    <button
      type="button"
      onClick={triggerPulse}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      aria-label="Interactive 3D Physics Astrolabe — click or move pointer to energize orbital resonance"
      className={`group relative flex items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF] cursor-pointer select-none ${className}`}
    >
      {/* Ambient Observatory Halo */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-3 rounded-full bg-radial from-sky-400/22 via-blue-500/10 to-transparent dark:from-sky-400/28 dark:via-blue-600/14 blur-xl transition-transform duration-500 ${
          pulseCount > 0 ? 'scale-105' : 'scale-100'
        }`}
      />

      {fallbackMode ? (
        <svg
          viewBox="0 0 180 180"
          fill="none"
          aria-hidden="true"
          className="relative z-10 h-full w-full drop-shadow-md"
        >
          <defs>
            <linearGradient id="astrolabeFallbackCyan" x1="25" y1="50" x2="155" y2="130" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#BAE6FD" />
              <stop offset="55%" stopColor="#0284C7" />
              <stop offset="100%" stopColor="#1D4ED8" />
            </linearGradient>
            <linearGradient id="astrolabeFallbackBrass" x1="35" y1="135" x2="145" y2="45" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FDE68A" />
              <stop offset="100%" stopColor="#D97706" />
            </linearGradient>
          </defs>
          <circle cx="90" cy="90" r="64" stroke="#94A3B8" strokeOpacity="0.45" strokeWidth="3" />
          <ellipse cx="90" cy="90" rx="68" ry="26" transform="rotate(-30 90 90)" stroke="url(#astrolabeFallbackCyan)" strokeWidth="4" />
          <ellipse cx="90" cy="90" rx="68" ry="26" transform="rotate(34 90 90)" stroke="url(#astrolabeFallbackBrass)" strokeWidth="3.5" />
          <polygon points="90,54 118,90 90,126 62,90" fill="#E0F2FE" stroke="#38BDF8" strokeWidth="2.5" />
          <circle cx="90" cy="90" r="9" fill="#0284C7" stroke="#FFFFFF" strokeWidth="2" />
          <circle cx="144" cy="59" r="6" fill="#FBBF24" stroke="#FFFBEB" strokeWidth="2" />
        </svg>
      ) : (
        <div
          ref={containerRef}
          data-canvas-stage="true"
          className="relative z-10 h-full w-full"
        />
      )}
    </button>
  );
};
