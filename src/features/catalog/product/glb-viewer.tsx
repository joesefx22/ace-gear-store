"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

export default function GlbViewer({
  url,
  accentHex = "#FF5A26",
}: {
  url: string;
  accentHex?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !url) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#12141a");

    const width = container.clientWidth || 600;
    const height = container.clientHeight || 460;

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(4.5, 2.6, 4.5);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 1.2;

    const ambient = new THREE.AmbientLight(0xffffff, 0.65);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.25);
    keyLight.position.set(8, 16, 8);
    keyLight.castShadow = true;
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(new THREE.Color(accentHex), 1.8, 16);
    rimLight.position.set(-4, 2, -4);
    scene.add(rimLight);

    const groundGeo = new THREE.CircleGeometry(5, 48);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x181b22,
      metalness: 0.2,
      roughness: 0.7,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -1;
    ground.receiveShadow = true;
    scene.add(ground);

    let loadedModel: THREE.Object3D | null = null;
    let isMounted = true;

    new GLTFLoader().load(
      url,
      (gltf) => {
        if (!isMounted) return;
        const model = gltf.scene;
        const box = new THREE.Box3().setFromObject(model);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z);
        const scale = maxDim > 0 ? 3.6 / maxDim : 1;

        model.scale.setScalar(scale);
        model.position.sub(center.multiplyScalar(scale));
        model.position.y = Math.max(model.position.y, -0.95);
        model.traverse((child: any) => {
          if (child.isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
          }
        });

        loadedModel = model;
        scene.add(model);
        setLoading(false);
      },
      undefined,
      () => {
        if (!isMounted) return;
        setError("Failed to load 3D model.");
        setLoading(false);
      },
    );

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
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      isMounted = false;
      cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      controls.dispose();

      groundGeo.dispose();
      groundMat.dispose();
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
    };
  }, [url, accentHex]);

  return (
    <div
      ref={containerRef}
      className="relative h-[420px] w-full overflow-hidden rounded-2xl bg-[#12141a] sm:h-[500px]"
    >
      {loading ? (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="h-9 w-9 animate-spin rounded-full border-2 border-accent-primary border-t-transparent" />
        </div>
      ) : null}
      {error ? (
        <div className="absolute inset-0 flex items-center justify-center p-4 text-center text-sm text-error">
          {error}
        </div>
      ) : null}
    </div>
  );
}
