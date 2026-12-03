import React, {
  Component,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import {
  Play,
  Pause,
  RotateCcw,
  Camera,
  AlertTriangle,
  Eye,
  EyeOff,
  Maximize2,
  Minimize2,
  Box,
  Layers,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { useTheme } from '../../contexts/ThemeContext';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { MathInline } from '../ui/MathText';
import { setPinDisplay } from './PhysicsPin';
import { SceneScenarioStudio } from './SceneScenarioStudio';
import { Fallback2DSimulation } from './Fallback2DSimulation';

export type CameraPreset = 'iso' | 'front' | 'top';
type CameraCommandType = CameraPreset | 'zoomIn' | 'zoomOut' | 'orbitLeft' | 'orbitRight';

export interface PinDescriptor {
  id: string;
  title: string;
  valueText: string;
  accentClass: string;
  textRef?: React.RefObject<HTMLDivElement | null>;
  onCardMount: (el: HTMLDivElement | null) => void;
}

interface PinOverlayContextValue {
  registerPin: (pin: PinDescriptor) => void;
  unregisterPin: (id: string) => void;
}

const PinOverlayContext = createContext<PinOverlayContextValue | null>(null);

export function usePinOverlay() {
  return useContext(PinOverlayContext);
}

interface CanvasErrorBoundaryProps {
  onErrorFallback: () => void;
  children: React.ReactNode;
}

interface CanvasErrorBoundaryState {
  hasError: boolean;
}

class CanvasErrorBoundary extends Component<
  CanvasErrorBoundaryProps,
  CanvasErrorBoundaryState
> {
  state: CanvasErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): CanvasErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch() {
    this.props.onErrorFallback();
  }

  render() {
    if (this.state.hasError) {
      return null;
    }
    return this.props.children;
  }
}

interface WebGLCapability {
  supported: boolean;
  softwareGl: boolean;
}

let cachedWebGLCapability: WebGLCapability | null = null;

function getWebGLCapability(): WebGLCapability {
  if (cachedWebGLCapability !== null) return cachedWebGLCapability;
  if (typeof window === 'undefined') {
    return { supported: true, softwareGl: false };
  }
  try {
    const canvas = document.createElement('canvas');
    const gl =
      window.WebGLRenderingContext &&
      (canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: false }) ||
        canvas.getContext('webgl', { failIfMajorPerformanceCaveat: false }));
    if (!gl) {
      cachedWebGLCapability = { supported: false, softwareGl: true };
      return cachedWebGLCapability;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    const softwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedWebGLCapability = { supported: true, softwareGl };
    return cachedWebGLCapability;
  } catch {
    cachedWebGLCapability = { supported: false, softwareGl: true };
    return cachedWebGLCapability;
  }
}

const StudioEnvironment: React.FC<{ isSoftwareGl: boolean }> = ({ isSoftwareGl }) => {
  const { gl, scene } = useThree();

  useEffect(() => {
    if (isSoftwareGl) return;
    let pmrem: THREE.PMREMGenerator | null = null;
    let roomEnv: RoomEnvironment | null = null;
    let renderTarget: THREE.WebGLRenderTarget | null = null;
    const prevEnv = scene.environment;

    try {
      pmrem = new THREE.PMREMGenerator(gl);
      roomEnv = new RoomEnvironment();
      renderTarget = pmrem.fromScene(roomEnv);
      scene.environment = renderTarget.texture;
      if ('environmentIntensity' in scene) {
        (scene as THREE.Scene & { environmentIntensity: number }).environmentIntensity = 0.72;
      }
    } catch {
      // Ignore environment lighting failure on constrained GPUs
    }

    return () => {
      scene.environment = prevEnv;
      renderTarget?.dispose();
      roomEnv?.dispose();
      pmrem?.dispose();
    };
  }, [gl, scene, isSoftwareGl]);

  return null;
};

/**
 * Reliable animation driver:
 * - On hardware GPUs with `playing === true`, Canvas uses `frameloop="always"` so frames never stall.
 * - On software rasterizers or paused cameras, `frameloop="demand"` saves battery while still responding immediately.
 */
const FrameLoopDriver: React.FC<{
  playing: boolean;
  isSoftwareGl: boolean;
  sceneChildren: React.ReactNode;
}> = ({ playing, isSoftwareGl, sceneChildren }) => {
  const { invalidate } = useThree();
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    invalidate();
  }, [playing, sceneChildren, invalidate]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  useFrame(() => {
    if (!playing || !isSoftwareGl) return;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      invalidate();
    }, 50);
  });

  return null;
};

interface CameraRigProps {
  posX: number;
  posY: number;
  posZ: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  command: { type: CameraCommandType; seq: number } | null;
  enableDamping: boolean;
}

const CameraRig: React.FC<CameraRigProps> = ({
  posX,
  posY,
  posZ,
  targetX,
  targetY,
  targetZ,
  command,
  enableDamping,
}) => {
  const { invalidate } = useThree();
  const orbitRef = useRef<OrbitControlsImpl | null>(null);
  const initializedRef = useRef(false);
  const glideRef = useRef<{
    pos: THREE.Vector3;
    target: THREE.Vector3;
  } | null>(null);

  // Set initial orbit target once per scene without fighting user dragging on re-renders
  useEffect(() => {
    const orbit = orbitRef.current;
    if (!orbit || initializedRef.current) return;
    orbit.target.set(targetX, targetY, targetZ);
    orbit.update();
    initializedRef.current = true;
    invalidate();
  }, [targetX, targetY, targetZ, invalidate]);

  useEffect(() => {
    if (!command) return;
    const orbit = orbitRef.current;
    const dx = posX - targetX;
    const dy = posY - targetY;
    const dz = posZ - targetZ;
    const dist = Math.max(3.5, Math.hypot(dx, dy, dz));

    if (
      command.type === 'zoomIn' ||
      command.type === 'zoomOut' ||
      command.type === 'orbitLeft' ||
      command.type === 'orbitRight'
    ) {
      if (!orbit) return;
      const offset = orbit.object.position.clone().sub(orbit.target);
      if (command.type === 'zoomIn') {
        offset.multiplyScalar(0.82);
      } else if (command.type === 'zoomOut') {
        offset.multiplyScalar(1.22);
      } else {
        const theta = command.type === 'orbitLeft' ? -0.36 : 0.36;
        offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), theta);
      }
      const nextLen = THREE.MathUtils.clamp(offset.length(), 2.4, 30);
      offset.setLength(nextLen);
      glideRef.current = {
        pos: orbit.target.clone().add(offset),
        target: orbit.target.clone(),
      };
      invalidate();
      return;
    }

    let nextPos: [number, number, number];
    if (command.type === 'front') {
      nextPos = [targetX, targetY + dist * 0.14, targetZ + dist];
    } else if (command.type === 'top') {
      nextPos = [targetX, targetY + dist * 1.12, targetZ + 0.08];
    } else {
      nextPos = [posX, posY, posZ];
    }

    glideRef.current = {
      pos: new THREE.Vector3(...nextPos),
      target: new THREE.Vector3(targetX, targetY, targetZ),
    };
    invalidate();
  }, [command, posX, posY, posZ, targetX, targetY, targetZ, invalidate]);

  useFrame((_, delta) => {
    const glide = glideRef.current;
    const orbit = orbitRef.current;
    if (!glide || !orbit) return;

    const dt = Math.min(delta, 0.05);
    const cam = orbit.object;
    cam.position.x = THREE.MathUtils.damp(cam.position.x, glide.pos.x, 8, dt);
    cam.position.y = THREE.MathUtils.damp(cam.position.y, glide.pos.y, 8, dt);
    cam.position.z = THREE.MathUtils.damp(cam.position.z, glide.pos.z, 8, dt);

    orbit.target.x = THREE.MathUtils.damp(orbit.target.x, glide.target.x, 8, dt);
    orbit.target.y = THREE.MathUtils.damp(orbit.target.y, glide.target.y, 8, dt);
    orbit.target.z = THREE.MathUtils.damp(orbit.target.z, glide.target.z, 8, dt);
    orbit.update();

    if (
      cam.position.distanceTo(glide.pos) < 0.02 &&
      orbit.target.distanceTo(glide.target) < 0.02
    ) {
      cam.position.copy(glide.pos);
      orbit.target.copy(glide.target);
      orbit.update();
      glideRef.current = null;
    } else {
      invalidate();
    }
  });

  return (
    <OrbitControls
      ref={orbitRef}
      makeDefault
      enableDamping={enableDamping}
      dampingFactor={0.08}
      enablePan
      minDistance={2.2}
      maxDistance={32}
      onChange={() => invalidate()}
      onStart={() => {
        glideRef.current = null;
      }}
    />
  );
};

export interface SliderControlProps {
  label: string;
  value: number;
  min: number;
  max: number;
  customMin?: number;
  customMax?: number;
  step?: number;
  unit?: string;
  onChange: (val: number) => void;
}

export const SliderControl: React.FC<SliderControlProps> = ({
  label,
  value,
  min,
  max,
  customMin,
  customMax,
  step = 1,
  unit = '',
  onChange,
}) => {
  const id = React.useId();
  const numId = React.useId();
  const effectiveMin = customMin ?? min;
  const effectiveMax = customMax ?? max;
  const formatVal = (v: number) => {
    if (!Number.isFinite(v)) return '0';
    if (Number.isInteger(step) && Number.isInteger(v)) return String(v);
    return Number(v.toFixed(4)).toString();
  };

  const [inputText, setInputText] = useState<string>(() => formatVal(value));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) {
      setInputText(formatVal(value));
    }
  }, [value, focused]);

  const sliderVal = Math.min(max, Math.max(min, value));
  const isCustomOutside = value < min - 1e-6 || value > max + 1e-6;

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2 gap-y-1">
        <label
          htmlFor={id}
          className="text-xs font-semibold text-slate-700 dark:text-neutral-200 min-w-0"
        >
          <MathInline text={label} />
        </label>
        <div className="flex items-center gap-1 shrink-0">
          {isCustomOutside && (
            <span className="rounded bg-blue-100 dark:bg-blue-950/60 px-1.5 py-0.5 text-[10px] font-bold text-blue-700 dark:text-blue-300">
              Custom
            </span>
          )}
          <input
            id={numId}
            type="number"
            aria-label={`${label} exact value`}
            min={effectiveMin}
            max={effectiveMax}
            step={step}
            value={inputText}
            onFocus={() => setFocused(true)}
            onBlur={() => {
              setFocused(false);
              const parsed = parseFloat(inputText);
              if (Number.isFinite(parsed)) {
                const clamped = Math.min(effectiveMax, Math.max(effectiveMin, parsed));
                onChange(clamped);
                setInputText(formatVal(clamped));
              } else {
                setInputText(formatVal(value));
              }
            }}
            onChange={(e) => {
              const raw = e.target.value;
              setInputText(raw);
              const parsed = parseFloat(raw);
              if (Number.isFinite(parsed) && parsed >= effectiveMin && parsed <= effectiveMax) {
                onChange(parsed);
              }
            }}
            className="w-16 min-[380px]:w-20 min-h-[28px] rounded-lg border border-stone-200 dark:border-neutral-700 bg-[#FAF9F6] dark:bg-neutral-950 px-1.5 py-0.5 text-right text-xs font-bold text-blue-700 dark:text-blue-400 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
          {unit && (
            <span className="text-[11px] font-semibold text-slate-600 dark:text-neutral-300 shrink-0">
              <MathInline text={unit} />
            </span>
          )}
        </div>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={sliderVal}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full h-2 rounded-lg appearance-none bg-stone-200 dark:bg-neutral-700 accent-blue-700 cursor-pointer"
      />
      <div className="flex justify-between text-[10px] text-slate-500 dark:text-neutral-400 tabular-nums">
        <span>
          {min} {unit && <MathInline text={unit} />}
        </span>
        <span>
          {max} {unit && <MathInline text={unit} />}
        </span>
      </div>
    </div>
  );
};

interface SceneStageProps {
  playing: boolean;
  onTogglePlay: () => void;
  onReset: () => void;
  cameraPosition?: [number, number, number];
  cameraTarget?: [number, number, number];
  showGrid?: boolean;
  sceneId?: string;
  paramValues?: Record<string, number | string>;
  onApplyParams?: (next: Record<string, number | string>) => void;
  controls: React.ReactNode;
  readout?: React.ReactNode;
  children: React.ReactNode;
}

export const SceneStage: React.FC<SceneStageProps> = ({
  playing,
  onTogglePlay,
  onReset,
  cameraPosition = [6, 4.5, 9],
  cameraTarget = [0, 1, 0],
  showGrid = true,
  sceneId,
  paramValues,
  onApplyParams,
  controls,
  readout,
  children,
}) => {
  const { darkMode } = useTheme();
  const webglCap = useMemo(() => getWebGLCapability(), []);
  const [renderMode, setRenderMode] = useState<'3d' | '2d'>(() =>
    webglCap.supported ? '3d' : '2d'
  );
  const [webglError, setWebglError] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [reset2dSeq, setReset2dSeq] = useState(0);
  const webglCleanupRef = useRef<(() => void) | null>(null);
  const [pins, setPins] = useState<PinDescriptor[]>([]);
  const [showPins, setShowPins] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const [activePreset, setActivePreset] = useState<CameraPreset>('iso');
  const [camCommand, setCamCommand] = useState<{ type: CameraCommandType; seq: number } | null>(
    null
  );

  useEffect(() => {
    return () => {
      webglCleanupRef.current?.();
      webglCleanupRef.current = null;
    };
  }, []);

  const registerPin = useCallback((pin: PinDescriptor) => {
    setPins((prev) => {
      const idx = prev.findIndex((p) => p.id === pin.id);
      if (idx === -1) return [...prev, pin];
      const next = [...prev];
      next[idx] = pin;
      return next;
    });
  }, []);

  const unregisterPin = useCallback((id: string) => {
    setPins((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const overlayValue = useMemo(
    () => ({ registerPin, unregisterPin }),
    [registerPin, unregisterPin]
  );

  const sendCameraCommand = (type: CameraCommandType) => {
    if (type === 'iso' || type === 'front' || type === 'top') {
      setActivePreset(type);
    }
    setCamCommand((prev) => ({ type, seq: (prev?.seq ?? 0) + 1 }));
  };

  const handleResetAll = () => {
    setReset2dSeq((n) => n + 1);
    onReset();
  };

  const bgHex = darkMode ? '#0d0d0f' : '#eef2f6';
  const show2DMode = renderMode === '2d' || !webglCap.supported || webglError;

  return (
    <div className="space-y-4">
      <Card padding="none" className="overflow-hidden">
        <div
          data-canvas-stage="true"
          data-cursor={show2DMode ? '2D Sim' : 'Drag 3D'}
          style={{ touchAction: 'none' }}
          className={`relative w-full bg-stone-100 dark:bg-[#0d0d0f] transition-[height] duration-150 ${
            show2DMode ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'
          } ${
            expanded
              ? 'h-[390px] min-[400px]:h-[440px] sm:h-[520px] lg:h-[600px]'
              : 'h-[290px] min-[400px]:h-[340px] sm:h-[420px] lg:h-[460px]'
          }`}
        >
          {show2DMode ? (
            <Fallback2DSimulation
              sceneId={sceneId}
              playing={playing}
              paramValues={paramValues}
              resetKey={reset2dSeq}
            />
          ) : (
            <PinOverlayContext.Provider value={overlayValue}>
              <CanvasErrorBoundary
                onErrorFallback={() => {
                  setWebglError(true);
                  setRenderMode('2d');
                }}
              >
                <Canvas
                  frameloop={playing && !webglCap.softwareGl ? 'always' : 'demand'}
                  dpr={webglCap.softwareGl ? 1 : [1, 1.5]}
                  shadows={!webglCap.softwareGl}
                  gl={{
                    antialias: !webglCap.softwareGl,
                    powerPreference: 'default',
                    toneMapping: THREE.ACESFilmicToneMapping,
                    toneMappingExposure: 1.08,
                  }}
                  onCreated={({ gl }) => {
                    webglCleanupRef.current?.();
                    const canvasEl = gl.domElement;
                    const handleLost = (e: Event) => {
                      e.preventDefault();
                      setContextLost(true);
                    };
                    const handleRestored = () => {
                      setContextLost(false);
                    };
                    canvasEl.addEventListener('webglcontextlost', handleLost);
                    canvasEl.addEventListener('webglcontextrestored', handleRestored);
                    webglCleanupRef.current = () => {
                      canvasEl.removeEventListener('webglcontextlost', handleLost);
                      canvasEl.removeEventListener('webglcontextrestored', handleRestored);
                    };
                  }}
                  camera={{ position: cameraPosition, fov: 45, near: 0.1, far: 160 }}
                >
                  <color attach="background" args={[bgHex]} />
                  <fog attach="fog" args={[bgHex, 20, 48]} />
                  <StudioEnvironment isSoftwareGl={webglCap.softwareGl} />
                  <FrameLoopDriver
                    playing={playing}
                    isSoftwareGl={webglCap.softwareGl}
                    sceneChildren={children}
                  />

                  <hemisphereLight
                    args={[
                      darkMode ? '#e5e5e5' : '#e0f2fe',
                      darkMode ? '#1c1c1e' : '#d6d3d1',
                      darkMode ? 0.72 : 0.82,
                    ]}
                  />
                  <directionalLight
                    position={[9, 14, 9]}
                    intensity={1.35}
                    color="#fff7ed"
                    castShadow={!webglCap.softwareGl}
                    shadow-mapSize-width={512}
                    shadow-mapSize-height={512}
                    shadow-camera-near={1}
                    shadow-camera-far={36}
                    shadow-camera-left={-9}
                    shadow-camera-right={9}
                    shadow-camera-top={9}
                    shadow-camera-bottom={-9}
                    shadow-bias={-0.0005}
                    shadow-normalBias={0.02}
                  />
                  <directionalLight
                    position={[-7, 6, -7]}
                    intensity={0.55}
                    color={darkMode ? '#d4d4d8' : '#60a5fa'}
                  />

                  {showGrid && (
                    <>
                      <mesh
                        rotation={[-Math.PI / 2, 0, 0]}
                        position={[0, -0.008, 0]}
                        receiveShadow={!webglCap.softwareGl}
                      >
                        <planeGeometry args={[32, 32]} />
                        <shadowMaterial transparent opacity={darkMode ? 0.25 : 0.12} />
                      </mesh>
                      <gridHelper
                        args={[
                          24,
                          24,
                          darkMode ? '#3f3f46' : '#94a3b8',
                          darkMode ? '#222226' : '#cbd5e1',
                        ]}
                        position={[0, 0.002, 0]}
                      />
                    </>
                  )}

                  {children}

                  <CameraRig
                    posX={cameraPosition[0]}
                    posY={cameraPosition[1]}
                    posZ={cameraPosition[2]}
                    targetX={cameraTarget[0]}
                    targetY={cameraTarget[1]}
                    targetZ={cameraTarget[2]}
                    command={camCommand}
                    enableDamping={!webglCap.softwareGl}
                  />
                </Canvas>
              </CanvasErrorBoundary>

              {/* React-native 2D overlay layer for KaTeX-rendered pinned equations */}
              <div
                className={`pointer-events-none absolute inset-0 overflow-hidden z-10 transition-opacity duration-150 ${
                  showPins ? 'opacity-100' : 'opacity-0'
                }`}
              >
                {pins.map((pin) => (
                  <div
                    key={pin.id}
                    ref={pin.onCardMount}
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      opacity: 0,
                      willChange: 'transform',
                    }}
                    className={`rounded-xl border-2 ${pin.accentClass} bg-neutral-950/92 px-2.5 py-1.5 text-left shadow-md whitespace-nowrap select-none`}
                  >
                    <div className="text-[11px] font-semibold text-blue-300 leading-tight mb-0.5">
                      <MathInline text={pin.title} />
                    </div>
                    {pin.textRef ? (
                      <div
                        ref={(node) => {
                          if (pin.textRef) {
                            (pin.textRef as React.MutableRefObject<HTMLDivElement | null>).current =
                              node;
                          }
                          if (node && pin.valueText && !node.hasChildNodes()) {
                            setPinDisplay(node, pin.valueText, true);
                          }
                        }}
                        className="text-[11px] font-semibold text-white tabular-nums leading-snug whitespace-pre"
                      />
                    ) : (
                      <div className="text-[11px] font-semibold text-white tabular-nums leading-snug whitespace-pre">
                        <MathInline text={pin.valueText} />
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {contextLost && (
                <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2.5 p-6 text-center bg-stone-100/95 dark:bg-[#0d0d0f]/95">
                  <AlertTriangle className="h-6 w-6 text-amber-600" aria-hidden="true" />
                  <p className="text-sm font-semibold text-slate-900 dark:text-neutral-100">
                    3D graphics context paused on this device
                  </p>
                  <p className="text-xs text-slate-600 dark:text-neutral-400 max-w-xs">
                    Switch to 2D Interactive Simulation for lag-free motion or reset the 3D scene.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => {
                        setContextLost(false);
                        setRenderMode('2d');
                      }}
                    >
                      Use 2D Interactive Mode
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setContextLost(false);
                        handleResetAll();
                      }}
                      icon={<RotateCcw className="h-4 w-4" aria-hidden="true" />}
                    >
                      Reset 3D
                    </Button>
                  </div>
                </div>
              )}
            </PinOverlayContext.Provider>
          )}
        </div>

        <div className="border-t border-stone-200 dark:border-neutral-800 px-3 sm:px-4 py-3 flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-[#141416]">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant={playing ? 'secondary' : 'primary'}
              size="sm"
              onClick={onTogglePlay}
              icon={
                playing ? (
                  <Pause className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Play className="h-4 w-4" aria-hidden="true" />
                )
              }
            >
              {playing ? 'Pause' : 'Play'}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleResetAll}
              icon={<RotateCcw className="h-4 w-4" aria-hidden="true" />}
            >
              Reset Sim
            </Button>

            {/* Camera view presets & Zoom assist (for 3D WebGL mode) */}
            {!show2DMode && (
              <div
                className="inline-flex items-center rounded-xl border border-stone-200 dark:border-neutral-700 bg-[#FAF9F6] dark:bg-neutral-950 p-0.5"
                role="group"
                aria-label="Camera views"
              >
                <Camera className="h-3.5 w-3.5 text-slate-500 dark:text-neutral-400 mx-1.5" aria-hidden="true" />
                {(
                  [
                    { id: 'iso', label: 'Iso' },
                    { id: 'front', label: 'Front' },
                    { id: 'top', label: 'Top' },
                  ] as const
                ).map((view) => (
                  <button
                    key={view.id}
                    type="button"
                    onClick={() => sendCameraCommand(view.id)}
                    className={`min-h-[32px] px-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      activePreset === view.id
                        ? 'bg-blue-700 text-white dark:bg-blue-600'
                        : 'text-slate-600 dark:text-neutral-300 hover:text-slate-950 dark:hover:text-white'
                    }`}
                  >
                    {view.label}
                  </button>
                ))}
                <button
                  type="button"
                  aria-label="Zoom in"
                  title="Zoom in"
                  onClick={() => sendCameraCommand('zoomIn')}
                  className="min-h-[32px] px-2 rounded-lg text-slate-600 dark:text-neutral-300 hover:text-slate-950 dark:hover:text-white cursor-pointer"
                >
                  <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Zoom out"
                  title="Zoom out"
                  onClick={() => sendCameraCommand('zoomOut')}
                  className="min-h-[32px] px-2 rounded-lg text-slate-600 dark:text-neutral-300 hover:text-slate-950 dark:hover:text-white cursor-pointer"
                >
                  <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Reliable 3D / 2D Interactive Switch */}
            {webglCap.supported && !webglError && (
              <div
                className="inline-flex items-center rounded-full border border-stone-200 dark:border-neutral-700 bg-[#FAF9F6] dark:bg-neutral-950 p-0.5"
                role="group"
                aria-label="Simulation display mode"
              >
                <button
                  type="button"
                  data-sound="tab"
                  onClick={() => setRenderMode('3d')}
                  className={`min-h-[30px] px-2.5 rounded-full text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                    !show2DMode
                      ? 'bg-[#007AFF] text-white'
                      : 'text-slate-600 dark:text-neutral-300'
                  }`}
                >
                  <Box className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>3D</span>
                </button>
                <button
                  type="button"
                  data-sound="tab"
                  onClick={() => setRenderMode('2d')}
                  className={`min-h-[30px] px-2.5 rounded-full text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                    show2DMode
                      ? 'bg-[#007AFF] text-white'
                      : 'text-slate-600 dark:text-neutral-300'
                  }`}
                >
                  <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>2D Fallback</span>
                </button>
              </div>
            )}

            {!show2DMode && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowPins((v) => !v)}
                icon={
                  showPins ? (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  )
                }
              >
                {showPins ? 'Hide Pins' : 'Show Pins'}
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setExpanded((v) => !v)}
              icon={
                expanded ? (
                  <Minimize2 className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Maximize2 className="h-4 w-4" aria-hidden="true" />
                )
              }
            >
              {expanded ? 'Compact' : 'Expand'}
            </Button>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-w-0">
        <Card className="lg:col-span-7 space-y-4 min-w-0">
          <h3 className="text-sm font-bold text-slate-900 dark:text-neutral-100">
            Simulation Parameters
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 min-w-0">{controls}</div>
        </Card>

        {readout && (
          <Card className="lg:col-span-5 space-y-3 min-w-0">
            <h3 className="text-sm font-bold text-slate-900 dark:text-neutral-100">
              Live Calculated Values
            </h3>
            {readout}
          </Card>
        )}
      </div>

      {sceneId && paramValues && onApplyParams && (
        <SceneScenarioStudio
          sceneId={sceneId}
          paramValues={paramValues}
          onApplyParams={onApplyParams}
        />
      )}
    </div>
  );
};
