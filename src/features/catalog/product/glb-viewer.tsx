"use client";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  FiMaximize2,
  FiMinimize2,
  FiPause,
  FiPlay,
  FiRefreshCw,
  FiSun,
} from "react-icons/fi";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

import type { ProductSpecsDTO } from "@/lib/core/types";

import { cn } from "@/lib/core/util";

export type CameraPresetKey = "full" | "face" | "edge" | "grip";

const CAMERA_PRESETS: Record<
  CameraPresetKey,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  full: { pos: [0.2, 0.55, 4.4], target: [0, 0.15, 0] },
  face: { pos: [0.0, 0.9, 2.7], target: [0, 0.85, 0] },
  edge: { pos: [3.1, 0.7, 0.6], target: [0, 0.6, 0] },
  grip: { pos: [0.8, -0.75, 2.4], target: [0, -0.8, 0] },
};

export type GlbViewerProps = {
  url: string;
  accentHex?: string;
  specs?: ProductSpecsDTO | null;
  showHotspots?: boolean;
  compact?: boolean;
  className?: string;
};

export default function GlbViewer({
  url,
  accentHex = "#00B8FF",
  specs,
  showHotspots = true,
  compact = false,
  className,
}: GlbViewerProps) {
  const t = useTranslations("viewer3d");
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasHostRef = useRef<HTMLDivElement>(null);

  const [progress, setProgress] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [autoRotate, setAutoRotate] = useState(true);
  const [studioLight, setStudioLight] = useState<"dark" | "light">("dark");
  const [activePreset, setActivePreset] = useState<CameraPresetKey>("full");
  const [isFullscreen, setIsFullscreen] = useState(false);

  const controlsRef = useRef<OrbitControls | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const targetCamPosRef = useRef<THREE.Vector3 | null>(null);
  const targetLookAtRef = useRef<THREE.Vector3 | null>(null);
  const autoRotateRef = useRef(true);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
    if (controlsRef.current) {
      controlsRef.current.autoRotate = autoRotate;
    }
  }, [autoRotate]);

  useEffect(() => {
    if (sceneRef.current) {
      sceneRef.current.background = new THREE.Color(
        studioLight === "dark" ? "#0c0f16" : "#f2f2f0",
      );
    }
  }, [studioLight]);

  const applyPreset = useCallback((key: CameraPresetKey) => {
    setActivePreset(key);
    const p = CAMERA_PRESETS[key];
    targetCamPosRef.current = new THREE.Vector3(...p.pos);
    targetLookAtRef.current = new THREE.Vector3(...p.target);
    if (key !== "full") {
      setAutoRotate(false);
    }
  }, []);

  const resetCamera = useCallback(() => {
    applyPreset("full");
    setAutoRotate(true);
  }, [applyPreset]);

  const toggleFullscreen = useCallback(async () => {
    const el = wrapperRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {}
  }, []);

  useEffect(() => {
    const onFsChange = () =>
      setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  useEffect(() => {
    const container = canvasHostRef.current;
    if (!container || !url) return;

    setLoading(true);
    setError(null);
    setProgress(5);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(
      studioLight === "dark" ? "#0c0f16" : "#f2f2f0",
    );
    sceneRef.current = scene;

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 460;

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(...CAMERA_PRESETS.full.pos);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
      alpha: false,
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    // Studio PBR Environment via PMREMGenerator + RoomEnvironment
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 1.8;
    controls.maxDistance = 8.5;
    controls.target.set(...CAMERA_PRESETS.full.target);
    controls.autoRotate = autoRotateRef.current;
    controls.autoRotateSpeed = 1.15;
    controlsRef.current = controls;

    // Cancel camera tween if user grabs the model manually
    const onControlStart = () => {
      targetCamPosRef.current = null;
      targetLookAtRef.current = null;
    };
    controls.addEventListener("start", onControlStart);

    // Three-point Studio Lighting + Sport Rim Light
    const ambient = new THREE.AmbientLight(0xffffff, 0.45);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.45);
    keyLight.position.set(5, 9, 6);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(new THREE.Color(accentHex), 3.2, 14);
    rimLight.position.set(-3.2, 1.8, -2.5);
    scene.add(rimLight);

    const fillLight = new THREE.PointLight(0xff5a26, 1.6, 12);
    fillLight.position.set(3.2, -0.5, 2.2);
    scene.add(fillLight);

    // Subtle illuminated studio pedestal & court grid
    const pedGeo = new THREE.CylinderGeometry(1.55, 1.75, 0.08, 48);
    const pedMat = new THREE.MeshStandardMaterial({
      color: 0x161a24,
      metalness: 0.65,
      roughness: 0.35,
    });
    const pedestal = new THREE.Mesh(pedGeo, pedMat);
    pedestal.position.y = -1.62;
    pedestal.receiveShadow = true;
    scene.add(pedestal);

    const ringGeo = new THREE.RingGeometry(1.56, 1.62, 64);
    const ringMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(accentHex),
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.55,
    });
    const pedRing = new THREE.Mesh(ringGeo, ringMat);
    pedRing.rotation.x = -Math.PI / 2;
    pedRing.position.y = -1.575;
    scene.add(pedRing);

    const gridHelper = new THREE.GridHelper(12, 18, 0x222938, 0x171c26);
    gridHelper.position.y = -1.66;
    scene.add(gridHelper);

    // DRACOLoader + GLTFLoader
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath(
      "https://www.gstatic.com/draco/versioned/decoders/1.5.7/",
    );
    const loader = new GLTFLoader();
    loader.setDRACOLoader(dracoLoader);

    let loadedModel: THREE.Object3D | null = null;
    let isMounted = true;
    let isVisible = true;

    loader.load(
      url,
      (gltf) => {
        if (!isMounted) return;
        const model = gltf.scene;
        const box = new THREE.Box3().setFromObject(model);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const scale = 2.9 / maxDim;

        model.scale.setScalar(scale);
        model.position.sub(center.multiplyScalar(scale));
        model.position.y += 0.1;

        model.traverse((child: any) => {
          if (child.isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
          }
        });

        loadedModel = model;
        scene.add(model);
        setProgress(100);
        setLoading(false);
      },
      (evt) => {
        if (!isMounted) return;
        if (evt.total > 0) {
          setProgress(Math.min(95, Math.round((evt.loaded / evt.total) * 100)));
        }
      },
      () => {
        if (!isMounted) return;
        setError("Failed to load 3D model.");
        setLoading(false);
      },
    );

    // Handle WebGL Context Loss gracefully
    const onContextLost = (e: Event) => {
      e.preventDefault();
      if (isMounted) setError("WebGL context paused — click reset to restore.");
    };
    renderer.domElement.addEventListener("webglcontextlost", onContextLost);

    // Pause animation loop when scrolled off-screen
    const io = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 },
    );
    io.observe(container);

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w > 0 && h > 0) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    let frameId = 0;
    const animate = () => {
      frameId = requestAnimationFrame(animate);
      if (!isVisible) return;

      if (targetCamPosRef.current && targetLookAtRef.current) {
        camera.position.lerp(targetCamPosRef.current, 0.08);
        controls.target.lerp(targetLookAtRef.current, 0.08);
        if (camera.position.distanceTo(targetCamPosRef.current) < 0.03) {
          targetCamPosRef.current = null;
          targetLookAtRef.current = null;
        }
      }

      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      isMounted = false;
      cancelAnimationFrame(frameId);
      io.disconnect();
      resizeObserver.disconnect();
      controls.removeEventListener("start", onControlStart);
      renderer.domElement.removeEventListener("webglcontextlost", onContextLost);
      controls.dispose();
      dracoLoader.dispose();
      envTarget.dispose();
      roomEnv.dispose();
      pmremGenerator.dispose();
      pedGeo.dispose();
      pedMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();

      if (loadedModel) {
        loadedModel.traverse((node: any) => {
          if (node.geometry) node.geometry.dispose();
          if (node.material) {
            const mats = Array.isArray(node.material)
              ? node.material
              : [node.material];
            for (const mat of mats) {
              for (const key of Object.keys(mat)) {
                const val = mat[key];
                if (val && typeof val === "object" && "isTexture" in val) {
                  val.dispose();
                }
              }
              mat.dispose();
            }
          }
        });
      }

      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneRef.current = null;
      controlsRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, accentHex]);

  const hotspots = useMemo(
    () => [
      {
        id: "face" as const,
        label: specs?.surface
          ? `${specs.surface.replace("_", " ").toUpperCase()} — ${t("hotspotFace")}`
          : t("hotspotFace"),
        posClass: "top-[24%] start-[8%]",
      },
      {
        id: "edge" as const,
        label: specs?.core
          ? `EVA ${specs.core.toUpperCase()} — ${t("hotspotCore")}`
          : t("hotspotCore"),
        posClass: "top-[54%] start-[6%]",
      },
      {
        id: "grip" as const,
        label: t("hotspotGrip"),
        posClass: "bottom-[22%] start-[9%]",
      },
    ],
    [specs, t],
  );

  const presets: Array<{ key: CameraPresetKey; label: string }> = [
    { key: "full", label: t("presetFull") },
    { key: "face", label: t("presetFace") },
    { key: "edge", label: t("presetEdge") },
    { key: "grip", label: t("presetGrip") },
  ];

  return (
    <div
      ref={wrapperRef}
      className={cn(
        "relative w-full overflow-hidden rounded-2xl border border-white/10 bg-[#0c0f16]",
        compact ? "h-[360px] sm:h-[420px]" : "h-[450px] sm:h-[540px]",
        isFullscreen && "h-screen rounded-none border-none",
        className,
      )}
    >
      <div ref={canvasHostRef} className="h-full w-full cursor-grab active:cursor-grabbing" />

      {/* Interactive Spec Hotspots (matching Product Inspection mockup) */}
      {showHotspots && !loading && !error ? (
        <div className="pointer-events-none absolute inset-0 hidden sm:block">
          {hotspots.map((spot) => (
            <button
              key={spot.id}
              type="button"
              onClick={() => applyPreset(spot.id)}
              className={cn(
                "pointer-events-auto absolute flex items-center gap-2 rounded-xl px-3 py-1.5 text-[11px] font-semibold text-white transition hover:border-accent-padel ace-glass-hud",
                spot.posClass,
                activePreset === spot.id && "border-accent-padel bg-[#00b8ff]/20",
              )}
            >
              <span className="relative flex h-2.5 w-2.5 shrink-0">
                <span className="ace-hotspot-pulse absolute inline-flex h-full w-full rounded-full bg-accent-padel" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-accent-padel" />
              </span>
              <span className="max-w-[200px] truncate">{spot.label}</span>
            </button>
          ))}
        </div>
      ) : null}

      {/* Loading Progress Overlay */}
      {loading ? (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-[#0c0f16]/90 backdrop-blur-sm">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-accent-padel border-t-transparent" />
          <div className="text-xs font-semibold text-white/85">
            {t("loadingModel")} <span className="num-tabular">{progress}%</span>
          </div>
          <div className="h-1.5 w-44 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-accent-padel transition-all duration-200"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      ) : null}

      {error ? (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-[#0c0f16]/95 p-6 text-center text-sm text-error">
          <p>{error}</p>
          <button
            type="button"
            onClick={resetCamera}
            className="rounded-lg border border-white/15 px-4 py-1.5 text-xs font-semibold text-white"
          >
            {t("resetCamera")}
          </button>
        </div>
      ) : null}

      {/* Bottom Camera Preset & Studio Controls HUD */}
      <div className="pointer-events-none absolute inset-x-3 bottom-3 z-10 flex flex-col items-center gap-2">
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 rounded-2xl px-2.5 py-2 ace-glass-hud">
          {presets.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => applyPreset(p.key)}
              className={cn(
                "rounded-lg px-2.5 py-1 text-[11px] font-semibold transition",
                activePreset === p.key
                  ? "bg-accent-padel text-[#07090e]"
                  : "text-white/80 hover:bg-white/10 hover:text-white",
              )}
            >
              {p.label}
            </button>
          ))}

          <span className="mx-1 h-4 w-px bg-white/15" />

          <button
            type="button"
            onClick={() => setAutoRotate((v) => !v)}
            aria-label={t("toggleRotate")}
            title={t("toggleRotate")}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-white/80 hover:bg-white/10 hover:text-white"
          >
            {autoRotate ? <FiPause className="h-3.5 w-3.5" /> : <FiPlay className="h-3.5 w-3.5" />}
          </button>

          <button
            type="button"
            onClick={() =>
              setStudioLight((s) => (s === "dark" ? "light" : "dark"))
            }
            aria-label={t("toggleLight")}
            title={t("toggleLight")}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-white/80 hover:bg-white/10 hover:text-white"
          >
            <FiSun className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={resetCamera}
            aria-label={t("resetCamera")}
            title={t("resetCamera")}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-white/80 hover:bg-white/10 hover:text-white"
          >
            <FiRefreshCw className="h-3.5 w-3.5" />
          </button>

          {!compact ? (
            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label={t("fullscreen")}
              title={t("fullscreen")}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-white/80 hover:bg-white/10 hover:text-white"
            >
              {isFullscreen ? (
                <FiMinimize2 className="h-3.5 w-3.5" />
              ) : (
                <FiMaximize2 className="h-3.5 w-3.5" />
              )}
            </button>
          ) : null}
        </div>

        <p className="text-[10px] font-medium text-white/60">{t("dragHint")}</p>
      </div>
    </div>
  );
}
