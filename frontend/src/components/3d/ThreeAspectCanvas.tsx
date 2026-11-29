'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

interface ThreeAspectCanvasProps {
  aspectRatio?: '9:16' | '1:1' | '16:9';
  onAspectChange?: (aspect: '9:16' | '1:1' | '16:9') => void;
}

export default function ThreeAspectCanvas({
  aspectRatio = '9:16',
  onAspectChange,
}: ThreeAspectCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [currentAspect, setCurrentAspect] = useState<'9:16' | '1:1' | '16:9'>(aspectRatio);
  const targetScaleX = useRef<number>(0.9);
  const targetScaleY = useRef<number>(1.6);

  useEffect(() => {
    if (currentAspect === '9:16') {
      targetScaleX.current = 0.9;
      targetScaleY.current = 1.6;
    } else if (currentAspect === '1:1') {
      targetScaleX.current = 1.3;
      targetScaleY.current = 1.3;
    } else {
      targetScaleX.current = 1.8;
      targetScaleY.current = 1.01;
    }
  }, [currentAspect]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 360;
    const height = container.clientHeight || 420;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(0, 0, 4.8);

    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);

    // 3D Phone Chassis / Frame
    const phoneRig = new THREE.Group();
    scene.add(phoneRig);

    // Bezel Box
    const bezelGeo = new THREE.BoxGeometry(1.0, 1.75, 0.08);
    const bezelMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.85,
      roughness: 0.25,
    });
    const bezelMesh = new THREE.Mesh(bezelGeo, bezelMat);
    phoneRig.add(bezelMesh);

    // Glowing Viewport Screen
    const screenGeo = new THREE.PlaneGeometry(0.92, 1.64);
    const screenMat = new THREE.MeshPhysicalMaterial({
      color: 0x0f172a,
      emissive: 0x312e81,
      emissiveIntensity: 0.35,
      roughness: 0.1,
      metalness: 0.2,
      clearcoat: 1.0,
    });
    const screenMesh = new THREE.Mesh(screenGeo, screenMat);
    screenMesh.position.z = 0.045;
    phoneRig.add(screenMesh);

    // Dynamic Aspect Crop Bounds (Wireframe)
    const cropGeo = new THREE.EdgesGeometry(new THREE.PlaneGeometry(1, 1));
    const cropMat = new THREE.LineBasicMaterial({ color: 0x38bdf8, linewidth: 2 });
    const cropMesh = new THREE.LineSegments(cropGeo, cropMat);
    cropMesh.position.z = 0.055;
    phoneRig.add(cropMesh);

    // Safe Zone Guides (Dashed Box)
    const safeGeo = new THREE.EdgesGeometry(new THREE.PlaneGeometry(0.85, 0.85));
    const safeMat = new THREE.LineDashedMaterial({
      color: 0xf59e0b,
      dashSize: 0.05,
      gapSize: 0.03,
    });
    const safeMesh = new THREE.LineSegments(safeGeo, safeMat);
    safeMesh.computeLineDistances();
    safeMesh.position.z = 0.056;
    phoneRig.add(safeMesh);

    // Lighting
    const ambient = new THREE.AmbientLight(0xffffff, 0.8);
    scene.add(ambient);

    const dirLight = new THREE.DirectionalLight(0x6366f1, 2.0);
    dirLight.position.set(3, 4, 3);
    scene.add(dirLight);

    const rimLight = new THREE.PointLight(0xec4899, 1.5, 6);
    rimLight.position.set(-2, -2, 2);
    scene.add(rimLight);

    // Pointer rotation
    let isDragging = false;
    let prevX = 0;
    let prevY = 0;
    let rotY = 0;
    let rotX = 0;

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      prevX = e.clientX;
      prevY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      const dx = e.clientX - prevX;
      const dy = e.clientY - prevY;
      prevX = e.clientX;
      prevY = e.clientY;
      rotY += dx * 0.008;
      rotX += dy * 0.008;
    };
    const onPointerUp = () => {
      isDragging = false;
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    // Resize
    const handleResize = () => {
      if (!container) return;
      const nw = container.clientWidth;
      const nh = container.clientHeight;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', handleResize);

    // Loop
    let animId: number;
    let clock = new THREE.Clock();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();

      // Smoothly morph aspect ratio frame
      cropMesh.scale.x += (targetScaleX.current - cropMesh.scale.x) * 0.1;
      cropMesh.scale.y += (targetScaleY.current - cropMesh.scale.y) * 0.1;
      safeMesh.scale.x += (targetScaleX.current * 0.85 - safeMesh.scale.x) * 0.1;
      safeMesh.scale.y += (targetScaleY.current * 0.85 - safeMesh.scale.y) * 0.1;

      // Gentle floating yaw
      if (!isDragging) {
        phoneRig.rotation.y += (Math.sin(elapsed * 0.8) * 0.25 - phoneRig.rotation.y) * 0.05;
        phoneRig.rotation.x += (Math.cos(elapsed * 0.6) * 0.15 - phoneRig.rotation.x) * 0.05;
      } else {
        phoneRig.rotation.y += (rotY - phoneRig.rotation.y) * 0.15;
        phoneRig.rotation.x += (rotX - phoneRig.rotation.x) * 0.15;
      }

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(animId);
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', handleResize);
      if (container && renderer.domElement) {
        container.removeChild(renderer.domElement);
      }
      renderer.dispose();
      bezelGeo.dispose();
      bezelMat.dispose();
      screenGeo.dispose();
      screenMat.dispose();
      cropGeo.dispose();
      cropMat.dispose();
      safeGeo.dispose();
      safeMat.dispose();
    };
  }, []);

  const selectAspect = (aspect: '9:16' | '1:1' | '16:9') => {
    setCurrentAspect(aspect);
    if (onAspectChange) onAspectChange(aspect);
  };

  return (
    <div className="relative w-full h-full flex flex-col items-center">
      <div ref={containerRef} className="w-full flex-1 cursor-grab active:cursor-grabbing min-h-[300px]" />
      <div className="flex gap-2 p-1.5 rounded-xl bg-slate-900/90 border border-slate-700/70 backdrop-blur-md mb-3 z-10" suppressHydrationWarning>
        <button
          suppressHydrationWarning
          onClick={() => selectAspect('9:16')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
            currentAspect === '9:16'
              ? 'bg-gradient-to-r from-indigo-500 to-purple-600 text-white shadow-lg shadow-indigo-500/30'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          📱 9:16 Vertical
        </button>
        <button
          suppressHydrationWarning
          onClick={() => selectAspect('1:1')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
            currentAspect === '1:1'
              ? 'bg-gradient-to-r from-indigo-500 to-purple-600 text-white shadow-lg shadow-indigo-500/30'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          ⏹️ 1:1 Square
        </button>
        <button
          suppressHydrationWarning
          onClick={() => selectAspect('16:9')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
            currentAspect === '16:9'
              ? 'bg-gradient-to-r from-indigo-500 to-purple-600 text-white shadow-lg shadow-indigo-500/30'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          🖥️ 16:9 Landscape
        </button>
      </div>
    </div>
  );
}
