import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

interface GizmoWinkingMascotProps {
  className?: string;
}

function detectSoftwareGl(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

/**
 * DreamWorks-inspired short groomed white beagle coat textures:
 * subtle directional silky hair strands + soft fur bump + roughness variation.
 */
function createDreamWorksFurTextures(): {
  colorMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  cCtx.fillStyle = '#fcfdff';
  cCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#b4b4b4';
  rCtx.fillRect(0, 0, size, size);

  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 3400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 10 + rand() * 16;
    const drift = (rand() - 0.5) * 2.2;
    const shade = rand();

    cCtx.strokeStyle =
      shade > 0.55
        ? 'rgba(255, 255, 255, 0.55)'
        : shade > 0.2
          ? 'rgba(236, 243, 252, 0.42)'
          : 'rgba(226, 236, 248, 0.28)';
    cCtx.lineWidth = 0.8 + rand() * 0.9;
    cCtx.lineCap = 'round';
    cCtx.beginPath();
    cCtx.moveTo(x, y);
    cCtx.quadraticCurveTo(x + drift * 0.5, y + len * 0.5, x + drift, y + len);
    cCtx.stroke();

    const bVal = Math.round(105 + shade * 65);
    bCtx.strokeStyle = `rgba(${bVal}, ${bVal}, ${bVal}, 0.45)`;
    bCtx.lineWidth = 0.9 + rand() * 0.8;
    bCtx.lineCap = 'round';
    bCtx.beginPath();
    bCtx.moveTo(x, y);
    bCtx.lineTo(x + drift, y + len);
    bCtx.stroke();

    const rVal = Math.round(150 + (1 - shade) * 55);
    rCtx.strokeStyle = `rgba(${rVal}, ${rVal}, ${rVal}, 0.35)`;
    rCtx.lineWidth = 1.0;
    rCtx.beginPath();
    rCtx.moveTo(x, y);
    rCtx.lineTo(x + drift, y + len);
    rCtx.stroke();
  }

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.repeat.set(2, 2);
  colorMap.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 2);
  bumpMap.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2, 2);
  roughnessMap.needsUpdate = true;

  return { colorMap, bumpMap, roughnessMap };
}

function createDreamWorksNoseTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#787878';
  ctx.fillRect(0, 0, size, size);

  let seed = 4242;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 1800; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 1.4 + rand() * 2.4;
    const v = Math.round(135 + rand() * 85);
    const grad = ctx.createRadialGradient(x, y, 0.1, x, y, r);
    grad.addColorStop(0, `rgb(${v},${v},${v})`);
    grad.addColorStop(1, 'rgba(110,110,110,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.needsUpdate = true;
  return tex;
}

function createFabricBumpTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(40,40,40,0.18)';
    ctx.fillRect(0, y, size, 1.5);
  }
  for (let x = 0; x < size; x += 4) {
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(x, 0, 1.5, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.needsUpdate = true;
  return tex;
}

function createDreamWorksIrisTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  const grad = ctx.createRadialGradient(cx, cy, size * 0.12, cx, cy, size * 0.49);
  grad.addColorStop(0, '#0f0906');
  grad.addColorStop(0.28, '#3b2112');
  grad.addColorStop(0.55, '#8c552b');
  grad.addColorStop(0.76, '#b0723b');
  grad.addColorStop(0.9, '#3a2214');
  grad.addColorStop(1, '#18100c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 96; i++) {
    const angle = (i / 96) * Math.PI * 2;
    const innerR = size * (0.19 + (i % 3) * 0.02);
    const outerR = size * 0.43;
    ctx.strokeStyle =
      i % 2 === 0 ? 'rgba(245, 194, 128, 0.24)' : 'rgba(54, 28, 14, 0.26)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * innerR, cy + Math.sin(angle) * innerR);
    ctx.lineTo(cx + Math.cos(angle) * outerR, cy + Math.sin(angle) * outerR);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSoftShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.06,
    size / 2,
    size / 2,
    size * 0.48
  );
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.28)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.12)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export const GizmoWinkingMascot: React.FC<GizmoWinkingMascotProps> = ({
  className = '',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const manualWinkTimerRef = useRef<number>(0);
  const spinImpulseRef = useRef<number>(0);
  const bounceImpulseRef = useRef<number>(0);
  const pointerTargetRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const hoveredRef = useRef<boolean>(false);

  const triggerWink = (withSpin = false) => {
    manualWinkTimerRef.current = 0.85;
    bounceImpulseRef.current = 1.0;
    if (withSpin) {
      spinImpulseRef.current += Math.PI * 2;
    }
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));

    const width = container.clientWidth || 224;
    const height = container.clientHeight || 256;
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.pointerEvents = 'none';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // Tight full-body portrait framing so Mr. Peabody stands large & prominent
    const camera = new THREE.PerspectiveCamera(27, width / height, 0.1, 30);
    camera.position.set(0, 0.04, 5.15);
    camera.lookAt(0, 0.0, 0);

    // DreamWorks Three-Point Studio Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xcad6e8, 1.42);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.25);
    keyLight.position.set(-2.4, 3.6, 4.4);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xdbeafe, 0.68);
    fillLight.position.set(2.5, 0.7, 3.3);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.88);
    rimLight.position.set(2.6, 2.2, -3.4);
    scene.add(rimLight);

    // Procedural DreamWorks Textures
    const furTextures = createDreamWorksFurTextures();
    const noseBumpTex = createDreamWorksNoseTexture();
    const fabricBumpTex = createFabricBumpTexture();
    const irisTexture = createDreamWorksIrisTexture();
    const shadowTexture = createSoftShadowTexture();

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    furTextures.colorMap.anisotropy = maxAniso;
    irisTexture.anisotropy = maxAniso;

    const furMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: furTextures.colorMap,
      bumpMap: furTextures.bumpMap,
      bumpScale: 0.009,
      roughnessMap: furTextures.roughnessMap,
      roughness: 0.66,
      metalness: 0.0,
      sheen: 1.0,
      sheenRoughness: 0.4,
      sheenColor: new THREE.Color(0xe6f2ff),
      clearcoat: 0.05,
      clearcoatRoughness: 0.78,
      envMapIntensity: 0.36,
    });

    const furShadeMat = new THREE.MeshPhysicalMaterial({
      color: 0xe9f0fa,
      map: furTextures.colorMap,
      bumpMap: furTextures.bumpMap,
      bumpScale: 0.008,
      roughness: 0.72,
      metalness: 0.0,
      sheen: 0.85,
      sheenRoughness: 0.5,
      sheenColor: new THREE.Color(0xcbd5e1),
      envMapIntensity: 0.28,
    });

    const noseMat = new THREE.MeshPhysicalMaterial({
      color: 0x151820,
      bumpMap: noseBumpTex,
      bumpScale: 0.011,
      roughness: 0.3,
      metalness: 0.02,
      clearcoat: 0.84,
      clearcoatRoughness: 0.18,
      envMapIntensity: 0.85,
    });

    const cavityMat = new THREE.MeshStandardMaterial({
      color: 0x070a10,
      roughness: 0.9,
      metalness: 0.0,
    });

    const frameMat = new THREE.MeshPhysicalMaterial({
      color: 0x171b24,
      roughness: 0.3,
      metalness: 0.06,
      clearcoat: 0.65,
      clearcoatRoughness: 0.2,
      envMapIntensity: 0.72,
    });

    const lensMat = new THREE.MeshPhysicalMaterial({
      color: 0xcfe8ff,
      transparent: true,
      opacity: 0.14,
      roughness: 0.08,
      metalness: 0.0,
      clearcoat: 0.9,
      clearcoatRoughness: 0.08,
      depthWrite: false,
    });

    const bowTieMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      bumpMap: fabricBumpTex,
      bumpScale: 0.006,
      roughness: 0.48,
      metalness: 0.0,
      sheen: 1.0,
      sheenRoughness: 0.36,
      sheenColor: new THREE.Color(0xe0f2fe),
      envMapIntensity: 0.38,
    });

    const scleraMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.16,
      metalness: 0.0,
      clearcoat: 0.95,
      clearcoatRoughness: 0.05,
      envMapIntensity: 0.55,
    });

    const irisMat = new THREE.MeshPhysicalMaterial({
      map: irisTexture,
      roughness: 0.18,
      metalness: 0.02,
      clearcoat: 0.85,
      clearcoatRoughness: 0.06,
    });

    const catchlightMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
    });

    const blushMat = new THREE.MeshStandardMaterial({
      color: 0xfda4af,
      roughness: 0.76,
      transparent: true,
      opacity: 0.46,
    });

    const atomRingMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.85,
      roughness: 0.25,
      metalness: 0.14,
      clearcoat: 0.7,
    });

    const atomCoreMat = new THREE.MeshPhysicalMaterial({
      color: 0xfacc15,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.8,
      roughness: 0.22,
      metalness: 0.12,
    });

    const atomElectronMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.15,
      roughness: 0.18,
    });

    // Ground Contact Shadow Oval directly underneath standing paws
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTexture,
      transparent: true,
      depthWrite: false,
    });
    const groundShadow = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 0.38), shadowMat);
    groundShadow.position.set(0.02, -1.12, -0.02);
    groundShadow.rotation.x = -Math.PI / 2.25;
    scene.add(groundShadow);

    // Root Character Group (standing upright)
    const mascotGroup = new THREE.Group();
    mascotGroup.position.set(0.02, 0.0, 0);
    scene.add(mascotGroup);

    // 1. Sleek Upright Standing Torso + Connected Neck Spine
    const torsoGroup = new THREE.Group();
    mascotGroup.add(torsoGroup);

    const torsoProfile = [
      new THREE.Vector2(0.0, -0.60),
      new THREE.Vector2(0.24, -0.58),
      new THREE.Vector2(0.28, -0.49),
      new THREE.Vector2(0.26, -0.34),
      new THREE.Vector2(0.22, -0.18),
      new THREE.Vector2(0.18, -0.06),
      new THREE.Vector2(0.185, 0.06),
      new THREE.Vector2(0.14, 0.13),
      new THREE.Vector2(0.0, 0.14),
    ];
    const torsoMesh = new THREE.Mesh(new THREE.LatheGeometry(torsoProfile, 44), furMat);
    torsoMesh.scale.set(0.98, 1.0, 0.92);
    torsoGroup.add(torsoMesh);

    // Neck collar blend sphere
    const neckBlendCollar = new THREE.Mesh(
      new THREE.SphereGeometry(0.21, 28, 22),
      furShadeMat
    );
    neckBlendCollar.scale.set(0.95, 0.72, 0.95);
    neckBlendCollar.position.set(0, -0.04, 0.01);
    torsoGroup.add(neckBlendCollar);

    // Happy Beagle Tail anchored at back-right hip
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0.12, -0.49, -0.2);
    torsoGroup.add(tailPivot);

    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.08, 0.06, -0.08),
      new THREE.Vector3(0.15, 0.18, -0.11),
      new THREE.Vector3(0.17, 0.28, -0.08),
    ]);
    const tailShaft = new THREE.Mesh(
      new THREE.TubeGeometry(tailCurve, 18, 0.044, 14, false),
      furMat
    );
    tailPivot.add(tailShaft);

    const tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 12), furMat);
    tailTip.position.set(0.17, 0.28, -0.08);
    tailPivot.add(tailTip);

    // 2. Upright Standing Beagle Legs & Planted Puppy Paws
    const legColumnProfile = [
      new THREE.Vector2(0.0, 0.03),
      new THREE.Vector2(0.115, 0.0),
      new THREE.Vector2(0.105, -0.14),
      new THREE.Vector2(0.082, -0.32),
      new THREE.Vector2(0.066, -0.48),
      new THREE.Vector2(0.072, -0.54),
      new THREE.Vector2(0.0, -0.55),
    ];
    const sharedLegGeo = new THREE.LatheGeometry(legColumnProfile, 26);

    const buildStandingLeg = (side: -1 | 1, hipZ: number, yawOut: number) => {
      const legGroup = new THREE.Group();
      legGroup.position.set(side * 0.14, -0.52, hipZ);
      legGroup.rotation.y = yawOut;
      torsoGroup.add(legGroup);

      const hipSocket = new THREE.Mesh(new THREE.SphereGeometry(0.115, 18, 16), furMat);
      legGroup.add(hipSocket);

      const legColumn = new THREE.Mesh(sharedLegGeo, furMat);
      legColumn.rotation.x = 0.03;
      legGroup.add(legColumn);

      const footGroup = new THREE.Group();
      footGroup.position.set(0, -0.54, 0.065);
      legGroup.add(footGroup);

      const footBase = new THREE.Mesh(new THREE.SphereGeometry(0.115, 22, 18), furMat);
      footBase.scale.set(0.94, 0.44, 1.38);
      footGroup.add(footBase);

      // 3 sculpted rounded puppy toes at front of standing paw
      const toeOffsets = [-0.045, 0, 0.045];
      toeOffsets.forEach((tx, idx) => {
        const toe = new THREE.Mesh(new THREE.SphereGeometry(0.038, 14, 12), furMat);
        toe.scale.set(0.85, 0.72, 1.12);
        toe.position.set(tx, -0.012, idx === 1 ? 0.135 : 0.118);
        footGroup.add(toe);
      });

      return legGroup;
    };

    const leftLegGroup = buildStandingLeg(-1, 0.02, 0.22);
    const rightLegGroup = buildStandingLeg(1, -0.02, -0.2);

    // 3. Standing Front Arms & Open Cupped Paws Holding/Floating the Physics Atom
    const handsPivot = new THREE.Group();
    handsPivot.position.set(-0.02, -0.26, 0.06);
    torsoGroup.add(handsPivot);

    const leftShoulder = new THREE.Mesh(new THREE.SphereGeometry(0.1, 18, 16), furMat);
    leftShoulder.position.set(-0.21, 0.06, -0.02);
    handsPivot.add(leftShoulder);

    const leftArmCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.21, 0.06, -0.02),
      new THREE.Vector3(-0.31, -0.1, 0.12),
      new THREE.Vector3(-0.27, -0.12, 0.32),
      new THREE.Vector3(-0.19, -0.04, 0.46),
    ]);
    handsPivot.add(
      new THREE.Mesh(new THREE.TubeGeometry(leftArmCurve, 28, 0.074, 16, false), furMat)
    );

    const leftHand = new THREE.Group();
    leftHand.position.set(-0.18, -0.03, 0.48);
    leftHand.rotation.set(-0.28, 0.34, -0.24);
    handsPivot.add(leftHand);

    const leftPalm = new THREE.Mesh(new THREE.SphereGeometry(0.096, 22, 18), furMat);
    leftPalm.scale.set(0.95, 0.65, 1.15);
    leftHand.add(leftPalm);

    const leftThumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.055, 8, 12), furMat);
    leftThumb.position.set(0.056, 0.028, 0.054);
    leftThumb.rotation.set(0.4, 0, -0.5);
    leftHand.add(leftThumb);

    const rightShoulder = new THREE.Mesh(new THREE.SphereGeometry(0.1, 18, 16), furMat);
    rightShoulder.position.set(0.21, 0.06, -0.04);
    handsPivot.add(rightShoulder);

    const rightArmCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.21, 0.06, -0.04),
      new THREE.Vector3(0.29, -0.1, 0.1),
      new THREE.Vector3(0.24, -0.12, 0.3),
      new THREE.Vector3(0.15, -0.04, 0.46),
    ]);
    handsPivot.add(
      new THREE.Mesh(new THREE.TubeGeometry(rightArmCurve, 28, 0.074, 16, false), furMat)
    );

    const rightHand = new THREE.Group();
    rightHand.position.set(0.14, -0.03, 0.48);
    rightHand.rotation.set(-0.28, -0.34, 0.24);
    handsPivot.add(rightHand);

    const rightPalm = new THREE.Mesh(new THREE.SphereGeometry(0.096, 22, 18), furMat);
    rightPalm.scale.set(0.95, 0.65, 1.15);
    rightHand.add(rightPalm);

    const rightThumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.055, 8, 12), furMat);
    rightThumb.position.set(-0.056, 0.028, 0.054);
    rightThumb.rotation.set(0.4, 0, 0.5);
    rightHand.add(rightThumb);

    // Floating 3D Physics Atom Levitating Above His Open Paws
    const physicsSymbolGroup = new THREE.Group();
    physicsSymbolGroup.position.set(-0.02, 0.14, 0.54);
    handsPivot.add(physicsSymbolGroup);

    const nucleusMesh = new THREE.Mesh(new THREE.SphereGeometry(0.065, 24, 18), atomCoreMat);
    physicsSymbolGroup.add(nucleusMesh);

    const orbitRotations: Array<[number, number, number]> = [
      [0.35, 0.1, 0.45],
      [0.35, 0.1, -0.55],
      [1.25, 0.25, 0.05],
    ];
    const electrons: Array<{ mesh: THREE.Mesh; phase: number; speed: number }> = [];

    orbitRotations.forEach(([rx, ry, rz], idx) => {
      const ringHolder = new THREE.Group();
      ringHolder.rotation.set(rx, ry, rz);
      physicsSymbolGroup.add(ringHolder);

      const ringGeo = new THREE.TorusGeometry(0.21, 0.014, 14, 52);
      ringGeo.scale(1.18, 0.56, 1.0);
      ringHolder.add(new THREE.Mesh(ringGeo, atomRingMat));

      const electron = new THREE.Mesh(new THREE.SphereGeometry(0.025, 12, 10), atomElectronMat);
      ringHolder.add(electron);

      electrons.push({
        mesh: electron,
        phase: idx * ((Math.PI * 2) / 3),
        speed: 2.3 + idx * 0.45,
      });
    });

    // 4. Plush Sky-Blue Velvet Bow Tie Snug at Standing Collar
    const bowTieGroup = new THREE.Group();
    bowTieGroup.position.set(-0.03, -0.1, 0.2);
    bowTieGroup.rotation.set(0.1, -0.32, 0.02);
    torsoGroup.add(bowTieGroup);

    const createBowWingGeo = (dir: 1 | -1) => {
      const s = new THREE.Shape();
      s.moveTo(0.018 * dir, 0.02);
      s.bezierCurveTo(0.105 * dir, 0.088, 0.175 * dir, 0.106, 0.185 * dir, 0.048);
      s.bezierCurveTo(0.195 * dir, 0.0, 0.195 * dir, -0.04, 0.175 * dir, -0.078);
      s.bezierCurveTo(0.155 * dir, -0.116, 0.09 * dir, -0.078, 0.018 * dir, -0.02);
      s.closePath();
      const geo = new THREE.ExtrudeGeometry(s, {
        depth: 0.055,
        bevelEnabled: true,
        bevelThickness: 0.022,
        bevelSize: 0.017,
        bevelSegments: 5,
        curveSegments: 20,
      });
      geo.center();
      return geo;
    };

    const bowLeft = new THREE.Mesh(createBowWingGeo(-1), bowTieMat);
    bowLeft.position.set(-0.1, 0, 0);
    bowLeft.rotation.y = 0.16;
    bowTieGroup.add(bowLeft);

    const bowRight = new THREE.Mesh(createBowWingGeo(1), bowTieMat);
    bowRight.position.set(0.1, 0, 0);
    bowRight.rotation.y = -0.16;
    bowTieGroup.add(bowRight);

    const bowKnot = new THREE.Mesh(new THREE.SphereGeometry(0.06, 24, 18), bowTieMat);
    bowKnot.scale.set(0.92, 0.88, 0.88);
    bowKnot.position.set(0, 0, 0.02);
    bowTieGroup.add(bowKnot);

    // 5. Seamlessly Connected Mr. Peabody Head (pivots at neck top y = -0.03)
    const headBaseRotY = -0.36;
    const headBaseRotX = 0.03;
    const headGroup = new THREE.Group();
    headGroup.position.set(0.0, -0.03, 0.0);
    headGroup.rotation.set(headBaseRotX, headBaseRotY, 0.02);
    mascotGroup.add(headGroup);

    const craniumProfile = [
      new THREE.Vector2(0.0, -0.08),
      new THREE.Vector2(0.195, -0.06),
      new THREE.Vector2(0.26, 0.04),
      new THREE.Vector2(0.315, 0.2),
      new THREE.Vector2(0.325, 0.42),
      new THREE.Vector2(0.312, 0.66),
      new THREE.Vector2(0.298, 0.86),
      new THREE.Vector2(0.254, 1.01),
      new THREE.Vector2(0.145, 1.09),
      new THREE.Vector2(0.0, 1.11),
    ];
    const cranium = new THREE.Mesh(new THREE.LatheGeometry(craniumProfile, 48), furMat);
    cranium.scale.set(0.98, 1.0, 1.03);
    headGroup.add(cranium);

    // Sculpted Hair Crest Swoop + Crown Strands
    const tuftGroup = new THREE.Group();
    tuftGroup.position.set(0, 1.01, 0.02);
    headGroup.add(tuftGroup);

    const swoopShape = new THREE.Shape();
    swoopShape.moveTo(-0.08, -0.06);
    swoopShape.bezierCurveTo(-0.23, 0.05, -0.23, 0.24, -0.105, 0.285);
    swoopShape.bezierCurveTo(-0.085, 0.14, 0.04, 0.085, 0.175, 0.05);
    swoopShape.bezierCurveTo(0.195, -0.03, 0.04, -0.07, -0.08, -0.06);
    const swoopGeo = new THREE.ExtrudeGeometry(swoopShape, {
      depth: 0.115,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.032,
      bevelSegments: 6,
      curveSegments: 22,
    });
    swoopGeo.center();
    const swoopMesh = new THREE.Mesh(swoopGeo, furMat);
    swoopMesh.position.set(-0.02, 0.085, 0.02);
    swoopMesh.rotation.y = 0.22;
    tuftGroup.add(swoopMesh);

    const spikeShape1 = new THREE.Shape();
    spikeShape1.moveTo(-0.04, -0.04);
    spikeShape1.bezierCurveTo(-0.02, 0.08, 0.05, 0.16, 0.105, 0.17);
    spikeShape1.bezierCurveTo(0.075, 0.085, 0.05, 0.01, 0.02, -0.04);
    spikeShape1.closePath();
    const spikeGeo1 = new THREE.ExtrudeGeometry(spikeShape1, {
      depth: 0.058,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.016,
      bevelSegments: 4,
    });
    spikeGeo1.center();
    const backTuft1 = new THREE.Mesh(spikeGeo1, furMat);
    backTuft1.position.set(0.145, 0.03, -0.1);
    backTuft1.rotation.set(-0.1, -0.2, -0.15);
    tuftGroup.add(backTuft1);

    const backTuft2 = new THREE.Mesh(spikeGeo1, furMat);
    backTuft2.scale.set(0.78, 0.78, 0.85);
    backTuft2.position.set(0.2, -0.055, -0.11);
    backTuft2.rotation.set(-0.1, -0.2, -0.68);
    tuftGroup.add(backTuft2);

    // Smooth Connected Snout, Cheekbones & Chin
    const snoutBridge = new THREE.Mesh(new THREE.SphereGeometry(0.255, 34, 26), furMat);
    snoutBridge.scale.set(0.95, 0.76, 1.56);
    snoutBridge.position.set(0, 0.32, 0.42);
    snoutBridge.rotation.x = 0.06;
    headGroup.add(snoutBridge);

    const muzzleTip = new THREE.Mesh(new THREE.SphereGeometry(0.236, 34, 26), furMat);
    muzzleTip.scale.set(0.98, 0.84, 1.18);
    muzzleTip.position.set(0, 0.28, 0.6);
    headGroup.add(muzzleTip);

    const cheekL = new THREE.Mesh(new THREE.SphereGeometry(0.165, 26, 20), furMat);
    cheekL.scale.set(0.88, 0.86, 1.2);
    cheekL.position.set(-0.075, 0.235, 0.6);
    headGroup.add(cheekL);

    const cheekR = new THREE.Mesh(new THREE.SphereGeometry(0.165, 26, 20), furMat);
    cheekR.scale.set(0.88, 0.86, 1.2);
    cheekR.position.set(0.075, 0.235, 0.6);
    headGroup.add(cheekR);

    const jawUnder = new THREE.Mesh(new THREE.SphereGeometry(0.205, 26, 20), furShadeMat);
    jawUnder.scale.set(0.88, 0.56, 1.3);
    jawUnder.position.set(0, 0.145, 0.4);
    headGroup.add(jawUnder);

    // Big Moist DreamWorks Beagle Nose
    const noseGroup = new THREE.Group();
    noseGroup.position.set(0, 0.43, 0.835);
    noseGroup.rotation.x = -0.18;
    headGroup.add(noseGroup);

    const noseMesh = new THREE.Mesh(new THREE.SphereGeometry(0.145, 34, 26), noseMat);
    noseMesh.scale.set(1.08, 0.78, 0.96);
    noseGroup.add(noseMesh);

    const nostrilL = new THREE.Mesh(new THREE.SphereGeometry(0.03, 14, 12), cavityMat);
    nostrilL.scale.set(0.85, 1.15, 0.7);
    nostrilL.position.set(-0.066, -0.04, 0.104);
    noseGroup.add(nostrilL);

    const nostrilR = new THREE.Mesh(new THREE.SphereGeometry(0.03, 14, 12), cavityMat);
    nostrilR.scale.set(0.85, 1.15, 0.7);
    nostrilR.position.set(0.066, -0.04, 0.104);
    noseGroup.add(nostrilR);

    // Sweeping Smile, Dimple & Lip Crease
    const smileCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.02, 0.168, 0.775),
      new THREE.Vector3(0.088, 0.158, 0.735),
      new THREE.Vector3(0.22, 0.202, 0.56),
      new THREE.Vector3(0.275, 0.28, 0.37),
    ]);
    headGroup.add(
      new THREE.Mesh(new THREE.TubeGeometry(smileCurve, 32, 0.015, 12, false), frameMat)
    );

    const dimpleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.25, 0.295, 0.395),
      new THREE.Vector3(0.278, 0.285, 0.37),
      new THREE.Vector3(0.286, 0.256, 0.356),
    ]);
    headGroup.add(
      new THREE.Mesh(new THREE.TubeGeometry(dimpleCurve, 12, 0.013, 10, false), frameMat)
    );

    const lipCreaseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.0, 0.305, 0.835),
      new THREE.Vector3(0.0, 0.215, 0.84),
      new THREE.Vector3(0.0, 0.158, 0.778),
    ]);
    headGroup.add(
      new THREE.Mesh(new THREE.TubeGeometry(lipCreaseCurve, 12, 0.01, 8, false), frameMat)
    );

    // DreamWorks Glossy Hazel Eyes + Articulated Lids
    const leftEyeGroup = new THREE.Group();
    leftEyeGroup.position.set(-0.14, 0.62, 0.285);
    leftEyeGroup.rotation.y = -0.18;
    headGroup.add(leftEyeGroup);

    const leftSclera = new THREE.Mesh(new THREE.SphereGeometry(0.108, 28, 22), scleraMat);
    leftSclera.scale.set(0.95, 1.08, 0.62);
    leftEyeGroup.add(leftSclera);

    const leftPupilGroup = new THREE.Group();
    leftEyeGroup.add(leftPupilGroup);

    const leftIris = new THREE.Mesh(new THREE.CircleGeometry(0.062, 28), irisMat);
    leftIris.position.set(0.0, -0.008, 0.066);
    leftPupilGroup.add(leftIris);

    const leftPupil = new THREE.Mesh(new THREE.SphereGeometry(0.032, 18, 14), cavityMat);
    leftPupil.scale.set(1, 1, 0.35);
    leftPupil.position.set(0.0, -0.008, 0.064);
    leftPupilGroup.add(leftPupil);

    const leftCatch1 = new THREE.Mesh(new THREE.SphereGeometry(0.015, 12, 10), catchlightMat);
    leftCatch1.position.set(0.019, 0.015, 0.081);
    leftPupilGroup.add(leftCatch1);

    const leftCatch2 = new THREE.Mesh(new THREE.SphereGeometry(0.008, 10, 8), catchlightMat);
    leftCatch2.position.set(-0.021, -0.015, 0.079);
    leftPupilGroup.add(leftCatch2);

    const leftLid = new THREE.Mesh(
      new THREE.SphereGeometry(0.114, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.44),
      furShadeMat
    );
    leftLid.scale.set(0.96, 1.08, 0.66);
    leftLid.rotation.set(0.24, 0, 0.06);
    leftEyeGroup.add(leftLid);

    // Right Eye (Winking eye)
    const rightEyeGroup = new THREE.Group();
    rightEyeGroup.position.set(0.15, 0.62, 0.285);
    rightEyeGroup.rotation.y = 0.18;
    headGroup.add(rightEyeGroup);

    const rightOpenGroup = new THREE.Group();
    rightEyeGroup.add(rightOpenGroup);

    const rightSclera = new THREE.Mesh(new THREE.SphereGeometry(0.118, 28, 22), scleraMat);
    rightSclera.scale.set(0.98, 1.1, 0.64);
    rightOpenGroup.add(rightSclera);

    const rightPupilGroup = new THREE.Group();
    rightOpenGroup.add(rightPupilGroup);

    const rightIris = new THREE.Mesh(new THREE.CircleGeometry(0.068, 28), irisMat);
    rightIris.position.set(-0.004, -0.008, 0.074);
    rightPupilGroup.add(rightIris);

    const rightPupil = new THREE.Mesh(new THREE.SphereGeometry(0.035, 18, 14), cavityMat);
    rightPupil.scale.set(1, 1, 0.35);
    rightPupil.position.set(-0.004, -0.008, 0.071);
    rightPupilGroup.add(rightPupil);

    const rightCatch1 = new THREE.Mesh(new THREE.SphereGeometry(0.017, 12, 10), catchlightMat);
    rightCatch1.position.set(0.019, 0.016, 0.089);
    rightPupilGroup.add(rightCatch1);

    const rightCatch2 = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 10, 8), catchlightMat);
    rightCatch2.position.set(-0.023, -0.017, 0.086);
    rightPupilGroup.add(rightCatch2);

    const rightLid = new THREE.Mesh(
      new THREE.SphereGeometry(0.124, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.44),
      furShadeMat
    );
    rightLid.scale.set(0.99, 1.1, 0.68);
    rightLid.rotation.set(0.24, 0, -0.06);
    rightOpenGroup.add(rightLid);

    const rightWinkGroup = new THREE.Group();
    rightWinkGroup.visible = false;
    rightEyeGroup.add(rightWinkGroup);

    rightWinkGroup.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3([
            new THREE.Vector3(-0.088, -0.01, 0.05),
            new THREE.Vector3(0.0, 0.06, 0.08),
            new THREE.Vector3(0.088, -0.01, 0.05),
          ]),
          22,
          0.019,
          12,
          false
        ),
        frameMat
      )
    );

    const cheekBlush = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 12), blushMat);
    cheekBlush.scale.set(1.3, 0.62, 0.35);
    cheekBlush.position.set(0.03, -0.092, 0.058);
    rightWinkGroup.add(cheekBlush);

    // Expressive Eyebrows
    const leftBrowGroup = new THREE.Group();
    leftBrowGroup.position.set(-0.14, 0.83, 0.282);
    headGroup.add(leftBrowGroup);

    leftBrowGroup.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3([
            new THREE.Vector3(-0.056, -0.008, -0.016),
            new THREE.Vector3(0.0, 0.025, 0.004),
            new THREE.Vector3(0.06, -0.002, 0.004),
          ]),
          18,
          0.022,
          12,
          false
        ),
        frameMat
      )
    );

    const rightBrowGroup = new THREE.Group();
    rightBrowGroup.position.set(0.15, 0.832, 0.285);
    headGroup.add(rightBrowGroup);

    rightBrowGroup.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3([
            new THREE.Vector3(-0.065, 0.011, 0.005),
            new THREE.Vector3(0.005, 0.025, 0.0),
            new THREE.Vector3(0.075, -0.015, -0.034),
          ]),
          18,
          0.023,
          12,
          false
        ),
        frameMat
      )
    );

    // Iconic Round Horn-Rimmed Glasses
    const glassesGroup = new THREE.Group();
    headGroup.add(glassesGroup);

    const leftRim = new THREE.Mesh(new THREE.TorusGeometry(0.142, 0.027, 18, 48), frameMat);
    leftRim.position.set(-0.15, 0.6, 0.376);
    leftRim.rotation.y = -0.14;
    glassesGroup.add(leftRim);

    const leftGlass = new THREE.Mesh(new THREE.CircleGeometry(0.128, 32), lensMat);
    leftGlass.position.copy(leftRim.position);
    leftGlass.rotation.copy(leftRim.rotation);
    glassesGroup.add(leftGlass);

    const rightRim = new THREE.Mesh(new THREE.TorusGeometry(0.162, 0.029, 18, 48), frameMat);
    rightRim.position.set(0.16, 0.6, 0.386);
    rightRim.rotation.y = 0.14;
    glassesGroup.add(rightRim);

    const rightGlass = new THREE.Mesh(new THREE.CircleGeometry(0.146, 32), lensMat);
    rightGlass.position.copy(rightRim.position);
    rightGlass.rotation.copy(rightRim.rotation);
    glassesGroup.add(rightGlass);

    glassesGroup.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3([
            new THREE.Vector3(-0.018, 0.624, 0.39),
            new THREE.Vector3(0.0, 0.646, 0.402),
            new THREE.Vector3(0.018, 0.624, 0.39),
          ]),
          14,
          0.026,
          12,
          false
        ),
        frameMat
      )
    );

    const leftStub = new THREE.Mesh(new THREE.BoxGeometry(0.086, 0.054, 0.042), frameMat);
    leftStub.position.set(-0.298, 0.62, 0.344);
    leftStub.rotation.set(0, -0.35, -0.15);
    glassesGroup.add(leftStub);

    const armShape = new THREE.Shape();
    armShape.moveTo(0, -0.021);
    armShape.lineTo(0.35, -0.037);
    armShape.lineTo(0.36, 0.039);
    armShape.lineTo(0, 0.023);
    armShape.closePath();
    const rightTemple = new THREE.Mesh(
      new THREE.ExtrudeGeometry(armShape, {
        depth: 0.034,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.006,
        bevelSegments: 2,
      }),
      frameMat
    );
    rightTemple.position.set(0.308, 0.605, 0.356);
    rightTemple.rotation.set(0, Math.PI / 2 - 0.08, -0.08);
    glassesGroup.add(rightTemple);

    // Floppy Beagle Ear Anchored into Skull
    const earPivot = new THREE.Group();
    earPivot.position.set(0.298, 0.69, -0.02);
    headGroup.add(earPivot);

    const earSocket = new THREE.Mesh(new THREE.SphereGeometry(0.08, 16, 14), furMat);
    earPivot.add(earSocket);

    const earProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.07, -0.02),
      new THREE.Vector2(0.108, -0.15),
      new THREE.Vector2(0.128, -0.34),
      new THREE.Vector2(0.138, -0.54),
      new THREE.Vector2(0.12, -0.68),
      new THREE.Vector2(0.07, -0.74),
      new THREE.Vector2(0.0, -0.75),
    ];
    const earMesh = new THREE.Mesh(new THREE.LatheGeometry(earProfile, 30), furMat);
    earMesh.scale.set(0.56, 1.0, 0.96);
    earMesh.position.set(0.04, 0.02, 0);
    earMesh.rotation.z = 0.06;
    earPivot.add(earMesh);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const nextW = Math.max(48, Math.round(entry.contentRect.width));
      const nextH = Math.max(48, Math.round(entry.contentRect.height));
      camera.aspect = nextW / nextH;
      camera.updateProjectionMatrix();
      renderer.setSize(nextW, nextH, false);
    });
    resizeObserver.observe(container);

    // Standing DreamWorks Animation Loop (Zero allocations per frame)
    const clock = new THREE.Clock();
    let disposed = false;
    let frameId = 0;

    let winkBlend = 0;
    let blinkBlend = 0;
    let lookYaw = 0;
    let lookPitch = 0;
    let earLagZ = 0;
    let earVelZ = 0;
    let earLagX = 0;
    let earVelX = 0;
    let bowLagZ = 0;
    let bowVelZ = 0;
    let spinAngle = 0;
    let bounceOffset = 0;
    let bounceVel = 0;
    let atomPhase = 0;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;

      const dt = Math.min(clock.getDelta(), 0.06);
      const t = clock.getElapsedTime();

      if (manualWinkTimerRef.current > 0) {
        manualWinkTimerRef.current = Math.max(0, manualWinkTimerRef.current - dt);
      }

      if (bounceImpulseRef.current > 0) {
        bounceVel += bounceImpulseRef.current * 1.9;
        bounceImpulseRef.current = 0;
      }
      const bounceSpringForce = -115 * bounceOffset - 12 * bounceVel;
      bounceVel += bounceSpringForce * dt;
      bounceOffset += bounceVel * dt;

      if (spinImpulseRef.current > 0.01) {
        spinAngle = THREE.MathUtils.damp(spinAngle, spinImpulseRef.current, 6.2, dt);
        if (Math.abs(spinImpulseRef.current - spinAngle) < 0.02) {
          spinAngle = 0;
          spinImpulseRef.current = 0;
        }
      } else {
        spinAngle = 0;
      }

      const winkCycle = t % 4.3;
      const autoWink = !reducedMotion && winkCycle >= 3.1 && winkCycle <= 3.75;
      const wantsWink = manualWinkTimerRef.current > 0 || autoWink;
      winkBlend = THREE.MathUtils.damp(winkBlend, wantsWink ? 1 : 0, 17, dt);

      const blinkCycle = t % 6.8;
      const autoBlink =
        !reducedMotion &&
        !wantsWink &&
        ((blinkCycle >= 4.6 && blinkCycle <= 4.74) || (blinkCycle >= 4.86 && blinkCycle <= 4.98));
      blinkBlend = THREE.MathUtils.damp(blinkBlend, autoBlink ? 1 : 0, 28, dt);

      const curiousGlanceDown =
        !hoveredRef.current && !reducedMotion ? Math.max(0, Math.sin(t * 0.85)) * 0.35 : 0;

      const targetYaw = hoveredRef.current ? pointerTargetRef.current.x * 0.28 : 0;
      const targetPitch = hoveredRef.current
        ? pointerTargetRef.current.y * 0.16
        : curiousGlanceDown * 0.22;
      const prevYaw = lookYaw;
      lookYaw = THREE.MathUtils.damp(lookYaw, targetYaw, 8.5, dt);
      lookPitch = THREE.MathUtils.damp(lookPitch, targetPitch, 8.5, dt);
      const yawDelta = (lookYaw - prevYaw) / Math.max(dt, 0.001);

      const earTargetZ =
        Math.sin(t * 2.1 - 0.65) * 0.08 - yawDelta * 0.05 + winkBlend * 0.05;
      earVelZ += (-82 * (earLagZ - earTargetZ) - 9.5 * earVelZ) * dt;
      earLagZ += earVelZ * dt;

      const earTargetX = Math.cos(t * 1.8) * 0.045 + Math.abs(bounceVel) * 0.04;
      earVelX += (-78 * (earLagX - earTargetX) - 9 * earVelX) * dt;
      earLagX += earVelX * dt;

      const bowTarget = 0.02 + Math.sin(t * 2.4 - 0.3) * 0.045 + yawDelta * 0.025;
      bowVelZ += (-95 * (bowLagZ - bowTarget) - 11 * bowVelZ) * dt;
      bowLagZ += bowVelZ * dt;

      if (!reducedMotion) {
        // Standing weight-shift + playful celebratory hop above ground shadow
        const hopY = Math.max(0, bounceOffset) * 0.14 + Math.max(0, Math.sin(t * 2.2)) * 0.015;
        mascotGroup.position.y = hopY;
        mascotGroup.rotation.z = Math.sin(t * 1.35) * 0.022;
        mascotGroup.rotation.y = Math.sin(t * 0.95) * 0.065 + spinAngle;

        // Subtle standing knee/ankle rhythm & jump leg flex
        leftLegGroup.rotation.x = Math.sin(t * 2.2) * 0.025 + Math.max(0, bounceOffset) * 0.18;
        rightLegGroup.rotation.x = -Math.sin(t * 2.2) * 0.025 + Math.max(0, bounceOffset) * 0.15;

        const shadowScale = THREE.MathUtils.clamp(1 - hopY * 1.25, 0.72, 1.05);
        groundShadow.scale.set(shadowScale, shadowScale, 1);

        // Breathing chest expansion
        const breath = Math.sin(t * 2.15 - 0.5) * 0.018;
        torsoMesh.scale.set(0.98 + breath, 1.0 - breath * 0.4, 0.92 + breath);

        // Happy beagle tail wag (faster when hovered or winking!)
        const wagFreq = hoveredRef.current || wantsWink ? 9.5 : 5.8;
        tailPivot.rotation.z = Math.sin(t * wagFreq) * 0.22;
        tailPivot.rotation.y = Math.cos(t * wagFreq * 0.5) * 0.14;

        // Front arms gently cradling & conducting the floating Physics Atom
        handsPivot.rotation.x = Math.sin(t * 2.15 + 0.2) * 0.05 + bounceOffset * 0.08;
        leftHand.position.y = -0.03 + Math.sin(t * 2.4) * 0.015;
        rightHand.position.y = -0.03 + Math.sin(t * 2.4 + 0.9) * 0.015;

        atomPhase += dt * (1.0 + winkBlend * 1.8);
        physicsSymbolGroup.position.y = 0.14 + Math.sin(t * 2.55 + 1.0) * 0.038;
        physicsSymbolGroup.rotation.y = atomPhase * 0.9;
        physicsSymbolGroup.rotation.z = Math.sin(atomPhase * 0.65) * 0.14;

        electrons.forEach((e) => {
          const a = atomPhase * e.speed + e.phase;
          e.mesh.position.set(Math.cos(a) * 0.21 * 1.18, Math.sin(a) * 0.21 * 0.56, 0);
        });

        earPivot.rotation.z = earLagZ;
        earPivot.rotation.x = earLagX;
        tuftGroup.rotation.z = Math.sin(t * 2.1 - 0.45) * 0.055;
        bowTieGroup.rotation.z = bowLagZ;
      }

      headGroup.rotation.y =
        headBaseRotY + lookYaw + (reducedMotion ? 0 : Math.sin(t * 1.05) * 0.055);
      headGroup.rotation.x =
        headBaseRotX +
        lookPitch +
        winkBlend * 0.065 +
        (reducedMotion ? 0 : Math.sin(t * 2.15) * 0.025);
      headGroup.rotation.z =
        0.02 - winkBlend * 0.06 + (reducedMotion ? 0 : Math.sin(t * 1.35 + 0.7) * 0.03);

      if (!reducedMotion) {
        const glanceX = Math.sin(t * 1.45) * 0.008 + lookYaw * 0.03;
        const glanceY = -lookPitch * 0.035;
        leftPupilGroup.position.set(glanceX, glanceY, 0);
        rightPupilGroup.position.set(glanceX, glanceY, 0);
      }

      leftEyeGroup.scale.set(1, Math.max(0.12, 1 - blinkBlend * 0.88), 1);

      if (winkBlend > 0.42) {
        rightOpenGroup.visible = false;
        rightWinkGroup.visible = true;
        const arcPop = THREE.MathUtils.clamp((winkBlend - 0.42) / 0.58, 0.2, 1.08);
        rightWinkGroup.scale.set(1, arcPop, 1);
      } else {
        rightOpenGroup.visible = true;
        rightWinkGroup.visible = false;
        const closeSquash = THREE.MathUtils.clamp(
          1 - Math.max(winkBlend * 1.8, blinkBlend * 0.9),
          0.14,
          1
        );
        rightOpenGroup.scale.set(1, closeSquash, 1);
      }

      leftBrowGroup.position.y = 0.83 + (hoveredRef.current ? 0.018 : 0);
      rightBrowGroup.position.y = 0.832 + winkBlend * 0.05;
      rightBrowGroup.rotation.z = winkBlend * 0.18;

      renderer.render(scene, camera);

      if (reducedMotion) return;
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    if (reducedMotion) {
      renderer.render(scene, camera);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      const disposedMats = new Set<THREE.Material>();
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry.dispose();
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => {
              if (!disposedMats.has(m)) {
                disposedMats.add(m);
                m.dispose();
              }
            });
          } else if (!disposedMats.has(mesh.material)) {
            disposedMats.add(mesh.material);
            mesh.material.dispose();
          }
        }
      });
      furTextures.colorMap.dispose();
      furTextures.bumpMap.dispose();
      furTextures.roughnessMap.dispose();
      noseBumpTex.dispose();
      fabricBumpTex.dispose();
      irisTexture.dispose();
      shadowTexture.dispose();
      envTarget.dispose();
      renderer.dispose();
      container.innerHTML = '';
    };
  }, []);

  if (webglFailed) {
    return (
      <span className="inline-flex h-52 w-44 sm:h-64 sm:w-56 items-center justify-center rounded-full text-4xl font-bold text-[#007AFF]">
        🐾
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={() => triggerWink(true)}
      onMouseEnter={() => {
        hoveredRef.current = true;
        triggerWink(false);
      }}
      onMouseLeave={() => {
        hoveredRef.current = false;
        pointerTargetRef.current = { x: 0, y: 0 };
      }}
      onPointerMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
        const ny = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
        pointerTargetRef.current = { x: nx, y: ny };
      }}
      data-sound="tab"
      data-cursor="Wink!"
      aria-label="Standing Mr. Peabody mascot holding a floating physics atom — tap to wink"
      title="Tap to jump, wink & spin!"
      className={`group relative inline-flex items-center justify-center bg-transparent border-0 p-0 focus:outline-none focus-visible:ring-4 focus-visible:ring-[#007AFF]/25 rounded-3xl cursor-pointer select-none ${className}`}
    >
      <div
        ref={mountRef}
        className="w-44 h-52 sm:w-56 sm:h-64 overflow-visible"
        aria-hidden="true"
      />
    </button>
  );
};
