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

function createRoundedRectShape(width: number, height: number, radius: number): THREE.Shape {
  const x = -width / 2;
  const y = -height / 2;
  const r = Math.min(radius, width / 2, height / 2);
  const s = new THREE.Shape();
  s.moveTo(x + r, y);
  s.lineTo(x + width - r, y);
  s.quadraticCurveTo(x + width, y, x + width, y + r);
  s.lineTo(x + width, y + height - r);
  s.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  s.lineTo(x + r, y + height);
  s.quadraticCurveTo(x, y + height, x, y + height - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

function createLogoBluePlateTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(
    size * 0.5,
    size * 0.45,
    size * 0.04,
    size * 0.5,
    size * 0.5,
    size * 0.56
  );
  grad.addColorStop(0, '#0ea5e9');
  grad.addColorStop(0.45, '#1d4ed8');
  grad.addColorStop(0.85, '#1e3a8a');
  grad.addColorStop(1, '#0f2557');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Crisp coordinate radar rings matching the IsipAgham Peabody logo backdrop
  const cx = size * 0.5;
  const cy = size * 0.5;
  ctx.strokeStyle = 'rgba(186, 230, 253, 0.34)';
  ctx.lineWidth = 2.5;
  [size * 0.24, size * 0.35, size * 0.43].forEach((r) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  });

  ctx.strokeStyle = 'rgba(186, 230, 253, 0.22)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * size * 0.43, cy + Math.sin(a) * size * 0.43);
    ctx.lineTo(cx - Math.cos(a) * size * 0.43, cy - Math.sin(a) * size * 0.43);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * DreamWorks-grade bright porcelain-white coat textures matching the Peabody logo character.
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

  cCtx.fillStyle = '#fbfdff';
  cCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#b0b0b0';
  rCtx.fillRect(0, 0, size, size);

  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 3200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 10 + rand() * 16;
    const drift = (rand() - 0.5) * 2.2;
    const shade = rand();

    cCtx.strokeStyle =
      shade > 0.55
        ? 'rgba(255, 255, 255, 0.72)'
        : shade > 0.2
          ? 'rgba(232, 241, 253, 0.48)'
          : 'rgba(216, 230, 249, 0.34)';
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

  for (let i = 0; i < 1600; i++) {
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

function createOnyxIrisTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  const grad = ctx.createRadialGradient(cx, cy, size * 0.1, cx, cy, size * 0.49);
  grad.addColorStop(0, '#05070c');
  grad.addColorStop(0.5, '#0b1120');
  grad.addColorStop(0.8, '#1e293b');
  grad.addColorStop(1, '#05070c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function applyLogoRimContour(mat: THREE.MeshPhysicalMaterial, strength = 0.45): void {
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      float edgeDot = saturate(dot(normalize(geometryNormal), normalize(geometryViewDir)));
      float rimContour = pow(1.0 - edgeDot, 2.55);
      outgoingLight = mix(outgoingLight, vec3(0.28, 0.56, 0.92), rimContour * ${strength.toFixed(2)});
      #include <opaque_fragment>
      `
    );
  };
  mat.customProgramCacheKey = () => `peabody-logo-rim-${strength.toFixed(2)}`;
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
    renderer.toneMappingExposure = 1.02;
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));

    const width = container.clientWidth || 176;
    const height = container.clientHeight || 176;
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

    const camera = new THREE.PerspectiveCamera(27, width / height, 0.1, 30);
    camera.position.set(0, 0.04, 4.65);
    camera.lookAt(0, 0.04, 0);

    // Three-Point Studio Lighting matching the Peabody Logo look
    const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0x1e40af, 1.05);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.15);
    keyLight.position.set(-2.6, 3.6, 3.8);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xbae6fd, 0.6);
    fillLight.position.set(2.4, 0.6, 3.0);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.95);
    rimLight.position.set(2.4, 2.2, -3.2);
    scene.add(rimLight);

    // Procedural Textures
    const furTextures = createDreamWorksFurTextures();
    const noseBumpTex = createDreamWorksNoseTexture();
    const fabricBumpTex = createFabricBumpTexture();
    const irisTexture = createOnyxIrisTexture();
    const bluePlateTex = createLogoBluePlateTexture();

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    furTextures.colorMap.anisotropy = maxAniso;
    irisTexture.anisotropy = maxAniso;
    bluePlateTex.anisotropy = maxAniso;

    const furMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: furTextures.colorMap,
      bumpMap: furTextures.bumpMap,
      bumpScale: 0.0085,
      roughnessMap: furTextures.roughnessMap,
      roughness: 0.62,
      metalness: 0.0,
      sheen: 0.95,
      sheenRoughness: 0.42,
      sheenColor: new THREE.Color(0xe0f2fe),
      clearcoat: 0.05,
      clearcoatRoughness: 0.75,
      envMapIntensity: 0.34,
    });
    applyLogoRimContour(furMat, 0.46);

    const furShadeMat = new THREE.MeshPhysicalMaterial({
      color: 0xe6eef9,
      map: furTextures.colorMap,
      bumpMap: furTextures.bumpMap,
      bumpScale: 0.007,
      roughness: 0.7,
      metalness: 0.0,
      sheen: 0.85,
      sheenRoughness: 0.5,
      sheenColor: new THREE.Color(0xc7dcf7),
      envMapIntensity: 0.26,
    });
    applyLogoRimContour(furShadeMat, 0.38);

    const noseMat = new THREE.MeshPhysicalMaterial({
      color: 0x151820,
      bumpMap: noseBumpTex,
      bumpScale: 0.011,
      roughness: 0.26,
      metalness: 0.02,
      clearcoat: 0.9,
      clearcoatRoughness: 0.16,
      envMapIntensity: 0.9,
    });

    const cavityMat = new THREE.MeshStandardMaterial({
      color: 0x06080d,
      roughness: 0.9,
      metalness: 0.0,
    });

    const frameMat = new THREE.MeshPhysicalMaterial({
      color: 0x11151d,
      roughness: 0.26,
      metalness: 0.08,
      clearcoat: 0.72,
      clearcoatRoughness: 0.18,
      envMapIntensity: 0.78,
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
      roughness: 0.45,
      metalness: 0.0,
      sheen: 1.0,
      sheenRoughness: 0.35,
      sheenColor: new THREE.Color(0xe0f2fe),
      envMapIntensity: 0.42,
    });

    const scleraMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.14,
      metalness: 0.0,
      clearcoat: 0.95,
      clearcoatRoughness: 0.05,
      envMapIntensity: 0.58,
    });

    const irisMat = new THREE.MeshPhysicalMaterial({
      map: irisTexture,
      roughness: 0.16,
      metalness: 0.02,
      clearcoat: 0.88,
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

    const outerBlueFrameMat = new THREE.MeshPhysicalMaterial({
      color: 0x0284c7,
      emissive: 0x0c4a6e,
      emissiveIntensity: 0.22,
      roughness: 0.24,
      metalness: 0.18,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
    });

    const plateMat = new THREE.MeshBasicMaterial({
      map: bluePlateTex,
    });

    const goldRimMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0x78350f,
      emissiveIntensity: 0.18,
      roughness: 0.24,
      metalness: 0.86,
    });

    const radarGlowMat = new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });

    const radarNodeMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.25,
      roughness: 0.18,
    });

    // Root Ensemble (tilts slightly with pointer, spins on tap)
    const ensembleGroup = new THREE.Group();
    ensembleGroup.position.set(0, 0.02, 0);
    scene.add(ensembleGroup);

    // A. 3D Squircle Royal-Blue & Gold Peabody Logo Medallion
    const medallionGroup = new THREE.Group();
    medallionGroup.position.set(0, 0.0, -0.34);
    ensembleGroup.add(medallionGroup);

    const outerShape = createRoundedRectShape(1.66, 1.66, 0.36);
    const outerGeo = new THREE.ExtrudeGeometry(outerShape, {
      depth: 0.09,
      bevelEnabled: true,
      bevelThickness: 0.035,
      bevelSize: 0.032,
      bevelSegments: 5,
      curveSegments: 24,
    });
    outerGeo.center();
    const outerBadgeMesh = new THREE.Mesh(outerGeo, outerBlueFrameMat);
    outerBadgeMesh.position.z = -0.05;
    medallionGroup.add(outerBadgeMesh);

    const innerPlateShape = createRoundedRectShape(1.42, 1.42, 0.27);
    const innerPlateGeo = new THREE.ShapeGeometry(innerPlateShape, 24);
    // Normalize UV coordinates to [0..1] for radial gradient + radar texture
    const posAttr = innerPlateGeo.attributes.position;
    const uvs = new Float32Array(posAttr.count * 2);
    for (let i = 0; i < posAttr.count; i++) {
      uvs[i * 2] = (posAttr.getX(i) + 0.71) / 1.42;
      uvs[i * 2 + 1] = (posAttr.getY(i) + 0.71) / 1.42;
    }
    innerPlateGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    const innerPlateMesh = new THREE.Mesh(innerPlateGeo, plateMat);
    innerPlateMesh.position.z = 0.032;
    medallionGroup.add(innerPlateMesh);

    // Metallic Gold/Amber Inner Frame matching the Peabody logo border
    const goldRimOuter = createRoundedRectShape(1.48, 1.48, 0.295);
    const goldRimHole = createRoundedRectShape(1.38, 1.38, 0.255);
    goldRimOuter.holes.push(goldRimHole);
    const goldRimGeo = new THREE.ExtrudeGeometry(goldRimOuter, {
      depth: 0.04,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.01,
      bevelSegments: 3,
      curveSegments: 24,
    });
    goldRimGeo.center();
    const goldRimMesh = new THREE.Mesh(goldRimGeo, goldRimMat);
    goldRimMesh.position.z = 0.055;
    medallionGroup.add(goldRimMesh);

    // Orbiting 3D Cyan Physics Nodes & Ring inside the Medallion
    const radarOrbitGroup = new THREE.Group();
    radarOrbitGroup.position.set(0, 0.02, 0.055);
    medallionGroup.add(radarOrbitGroup);

    const radarTiltRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.55, 0.009, 10, 72),
      radarGlowMat
    );
    radarTiltRing.scale.set(1.0, 0.54, 1.0);
    radarTiltRing.rotation.set(0.14, 0.06, -0.48);
    radarOrbitGroup.add(radarTiltRing);

    const radarFlatRing = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.432, 64),
      radarGlowMat
    );
    radarOrbitGroup.add(radarFlatRing);

    const radarTiltNodes: Array<{ mesh: THREE.Mesh; phase: number; speed: number }> = [];
    const radarFlatNodes: Array<{ mesh: THREE.Mesh; phase: number; speed: number }> = [];
    const nodeGeo = new THREE.SphereGeometry(0.024, 14, 12);

    [0.2, Math.PI + 0.2].forEach((phase) => {
      const nMesh = new THREE.Mesh(nodeGeo, radarNodeMat);
      radarTiltRing.add(nMesh);
      radarTiltNodes.push({ mesh: nMesh, phase, speed: 0.55 });
    });

    [0.9, 2.5, 4.1, 5.6].forEach((phase) => {
      const nMesh = new THREE.Mesh(nodeGeo, radarNodeMat);
      radarFlatRing.add(nMesh);
      radarFlatNodes.push({ mesh: nMesh, phase, speed: -0.35 });
    });

    // B. 3D Mr. Peabody Bust (exact chest-up pose from dog-logo.jpg!)
    const mascotGroup = new THREE.Group();
    mascotGroup.position.set(0.05, -0.01, -0.02);
    ensembleGroup.add(mascotGroup);

    // Chest-up bust torso seated flush against the lower golden medallion rim
    const torsoGroup = new THREE.Group();
    mascotGroup.add(torsoGroup);

    const torsoProfile = [
      new THREE.Vector2(0.0, -0.71),
      new THREE.Vector2(0.32, -0.71),
      new THREE.Vector2(0.325, -0.56),
      new THREE.Vector2(0.305, -0.42),
      new THREE.Vector2(0.275, -0.28),
      new THREE.Vector2(0.22, -0.16),
      new THREE.Vector2(0.165, -0.07),
      new THREE.Vector2(0.142, 0.03),
      new THREE.Vector2(0.105, 0.11),
      new THREE.Vector2(0.0, 0.13),
    ];
    const torsoMesh = new THREE.Mesh(new THREE.LatheGeometry(torsoProfile, 44), furMat);
    torsoMesh.scale.set(0.96, 1.0, 0.72);
    torsoGroup.add(torsoMesh);

    const neckBlendCollar = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 26, 20),
      furShadeMat
    );
    neckBlendCollar.scale.set(0.96, 0.7, 0.96);
    neckBlendCollar.position.set(0, -0.03, 0.01);
    torsoGroup.add(neckBlendCollar);

    // Raised Pointing Arm & "Aha!" Index Finger (viewer left, matching dog-logo.jpg)
    const pointingArmGroup = new THREE.Group();
    torsoGroup.add(pointingArmGroup);

    const leftShoulder = new THREE.Mesh(new THREE.SphereGeometry(0.105, 18, 16), furMat);
    leftShoulder.position.set(-0.22, -0.32, 0.0);
    pointingArmGroup.add(leftShoulder);

    const pointingArmCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.22, -0.32, 0.0),
      new THREE.Vector3(-0.36, -0.46, 0.08),
      new THREE.Vector3(-0.49, -0.40, 0.14),
      new THREE.Vector3(-0.54, -0.22, 0.19),
    ]);
    pointingArmGroup.add(
      new THREE.Mesh(new THREE.TubeGeometry(pointingArmCurve, 28, 0.072, 16, false), furMat)
    );

    const pointingHand = new THREE.Group();
    pointingHand.position.set(-0.545, -0.175, 0.205);
    pointingHand.rotation.set(0.08, 0.22, 0.22);
    pointingArmGroup.add(pointingHand);

    const palmSphere = new THREE.Mesh(new THREE.SphereGeometry(0.088, 22, 18), furMat);
    palmSphere.scale.set(0.9, 1.05, 0.85);
    pointingHand.add(palmSphere);

    // Upright pointing index finger
    const indexFinger = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.135, 10, 14), furMat);
    indexFinger.position.set(-0.012, 0.115, 0.015);
    indexFinger.rotation.z = 0.08;
    pointingHand.add(indexFinger);

    // Curled fingers & thumb
    const curledFinger1 = new THREE.Mesh(new THREE.SphereGeometry(0.038, 14, 12), furMat);
    curledFinger1.scale.set(0.95, 1.15, 0.9);
    curledFinger1.position.set(0.045, 0.028, 0.035);
    pointingHand.add(curledFinger1);

    const curledFinger2 = new THREE.Mesh(new THREE.SphereGeometry(0.035, 14, 12), furMat);
    curledFinger2.scale.set(0.95, 1.1, 0.9);
    curledFinger2.position.set(0.048, -0.022, 0.032);
    pointingHand.add(curledFinger2);

    const thumbMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.055, 8, 12), furMat);
    thumbMesh.position.set(-0.052, 0.018, 0.04);
    thumbMesh.rotation.set(0.3, 0.2, 0.45);
    pointingHand.add(thumbMesh);

    // Right arm tucked casually behind his back (matching dog-logo.jpg)
    const backArmCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.22, -0.31, -0.02),
      new THREE.Vector3(0.35, -0.44, -0.09),
      new THREE.Vector3(0.24, -0.55, -0.18),
    ]);
    torsoGroup.add(
      new THREE.Mesh(new THREE.TubeGeometry(backArmCurve, 22, 0.07, 14, false), furMat)
    );

    // Plush Sky-Blue Velvet Bow Tie right at collar
    const bowTieGroup = new THREE.Group();
    bowTieGroup.position.set(-0.04, -0.145, 0.22);
    bowTieGroup.rotation.set(0.08, -0.32, 0.02);
    torsoGroup.add(bowTieGroup);

    const createBowWingGeo = (dir: 1 | -1) => {
      const s = new THREE.Shape();
      s.moveTo(0.016 * dir, 0.018);
      s.bezierCurveTo(0.105 * dir, 0.086, 0.172 * dir, 0.102, 0.182 * dir, 0.046);
      s.bezierCurveTo(0.19 * dir, 0.0, 0.19 * dir, -0.038, 0.172 * dir, -0.076);
      s.bezierCurveTo(0.152 * dir, -0.114, 0.088 * dir, -0.076, 0.016 * dir, -0.018);
      s.closePath();
      const geo = new THREE.ExtrudeGeometry(s, {
        depth: 0.054,
        bevelEnabled: true,
        bevelThickness: 0.02,
        bevelSize: 0.015,
        bevelSegments: 5,
        curveSegments: 20,
      });
      geo.center();
      return geo;
    };

    const bowLeft = new THREE.Mesh(createBowWingGeo(-1), bowTieMat);
    bowLeft.position.set(-0.096, 0, 0);
    bowLeft.rotation.y = 0.16;
    bowTieGroup.add(bowLeft);

    const bowRight = new THREE.Mesh(createBowWingGeo(1), bowTieMat);
    bowRight.position.set(0.096, 0, 0);
    bowRight.rotation.y = -0.16;
    bowTieGroup.add(bowRight);

    const bowKnot = new THREE.Mesh(new THREE.SphereGeometry(0.058, 24, 18), bowTieMat);
    bowKnot.scale.set(0.92, 0.88, 0.88);
    bowKnot.position.set(0, 0, 0.018);
    bowTieGroup.add(bowKnot);

    // C. Sculpted Mr. Peabody Head matching dog-logo.jpg silhouette
    const headBaseRotY = -0.4;
    const headBaseRotX = 0.03;
    const headGroup = new THREE.Group();
    headGroup.position.set(0.02, 0.01, 0.02);
    headGroup.scale.set(0.68, 0.68, 0.68);
    headGroup.rotation.set(headBaseRotX, headBaseRotY, 0.02);
    mascotGroup.add(headGroup);

    const craniumProfile = [
      new THREE.Vector2(0.0, -0.08),
      new THREE.Vector2(0.205, -0.06),
      new THREE.Vector2(0.265, 0.04),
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

    // Confident Glossy Onyx Eyes with White Catchlights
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

    const leftPupil = new THREE.Mesh(new THREE.SphereGeometry(0.038, 18, 14), cavityMat);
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

    // Right Eye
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

    const rightPupil = new THREE.Mesh(new THREE.SphereGeometry(0.042, 18, 14), cavityMat);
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

    // Signature Round Black Horn-Rimmed Glasses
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

    // Floppy Beagle Ear on the Right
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
        bounceVel += bounceImpulseRef.current * 1.8;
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

      const targetYaw = hoveredRef.current ? pointerTargetRef.current.x * 0.25 : 0;
      const targetPitch = hoveredRef.current ? pointerTargetRef.current.y * 0.14 : 0;
      const prevYaw = lookYaw;
      lookYaw = THREE.MathUtils.damp(lookYaw, targetYaw, 8.5, dt);
      lookPitch = THREE.MathUtils.damp(lookPitch, targetPitch, 8.5, dt);
      const yawDelta = (lookYaw - prevYaw) / Math.max(dt, 0.001);

      const earTargetZ =
        Math.sin(t * 2.1 - 0.65) * 0.075 - yawDelta * 0.045 + winkBlend * 0.05;
      earVelZ += (-82 * (earLagZ - earTargetZ) - 9.5 * earVelZ) * dt;
      earLagZ += earVelZ * dt;

      const earTargetX = Math.cos(t * 1.8) * 0.04 + Math.abs(bounceVel) * 0.035;
      earVelX += (-78 * (earLagX - earTargetX) - 9 * earVelX) * dt;
      earLagX += earVelX * dt;

      const bowTarget = 0.02 + Math.sin(t * 2.4 - 0.3) * 0.045 + yawDelta * 0.025;
      bowVelZ += (-95 * (bowLagZ - bowTarget) - 11 * bowVelZ) * dt;
      bowLagZ += bowVelZ * dt;

      if (!reducedMotion) {
        const floatY = 0.02 + Math.sin(t * 1.85) * 0.022 + Math.max(0, bounceOffset) * 0.07;
        ensembleGroup.position.y = floatY;
        ensembleGroup.rotation.y = lookYaw * 0.55 + Math.sin(t * 0.85) * 0.055 + spinAngle;
        ensembleGroup.rotation.x = lookPitch * 0.45 + Math.sin(t * 1.35) * 0.025;

        const breath = Math.sin(t * 2.15 - 0.5) * 0.015;
        torsoMesh.scale.set(0.96 + breath, 1.0 - breath * 0.3, 0.72 + breath);

        pointingArmGroup.rotation.z = Math.sin(t * 2.2) * 0.035 + winkBlend * 0.04;
        pointingHand.rotation.z = 0.22 + Math.sin(t * 2.6 + 0.4) * 0.045;

        radarTiltRing.rotation.z = -0.48 + Math.sin(t * 0.6) * 0.08;
        radarTiltNodes.forEach((n) => {
          const a = t * n.speed + n.phase;
          n.mesh.position.set(Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0);
        });
        radarFlatNodes.forEach((n) => {
          const a = t * n.speed + n.phase;
          n.mesh.position.set(Math.cos(a) * 0.426, Math.sin(a) * 0.426, 0);
        });

        earPivot.rotation.z = earLagZ;
        earPivot.rotation.x = earLagX;
        tuftGroup.rotation.z = Math.sin(t * 2.1 - 0.45) * 0.055;
        bowTieGroup.rotation.z = bowLagZ;
      }

      headGroup.rotation.y =
        headBaseRotY + lookYaw * 0.6 + (reducedMotion ? 0 : Math.sin(t * 1.05) * 0.045);
      headGroup.rotation.x =
        headBaseRotX +
        lookPitch * 0.5 +
        winkBlend * 0.055 +
        (reducedMotion ? 0 : Math.sin(t * 2.15) * 0.02);
      headGroup.rotation.z =
        0.02 - winkBlend * 0.05 + (reducedMotion ? 0 : Math.sin(t * 1.35 + 0.7) * 0.025);

      if (!reducedMotion) {
        const glanceX = Math.sin(t * 1.45) * 0.008 + lookYaw * 0.028;
        const glanceY = -lookPitch * 0.03;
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
      bluePlateTex.dispose();
      envTarget.dispose();
      renderer.dispose();
      container.innerHTML = '';
    };
  }, []);

  if (webglFailed) {
    return (
      <img
        src={`${import.meta.env.BASE_URL}isipagham-icon-192.png`}
        alt="Mr. Peabody IsipAgham mascot"
        className="h-36 w-36 sm:h-40 sm:w-40 rounded-[28px] object-contain"
      />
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
      aria-label="3D Mr. Peabody IsipAgham mascot emblem — tap to wink and spin"
      title="Tap to wink & spin!"
      className={`group relative inline-flex items-center justify-center bg-transparent border-0 p-0 focus:outline-none focus-visible:ring-4 focus-visible:ring-[#007AFF]/25 rounded-3xl cursor-pointer select-none ${className}`}
    >
      <div
        ref={mountRef}
        className="w-44 h-44 sm:w-48 sm:h-48 lg:w-52 lg:h-52 overflow-visible"
        aria-hidden="true"
      />
    </button>
  );
};
