'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

interface ThreeTimelineCanvasProps {
  duration?: number;
  onScrub?: (timestamp: number) => void;
}

export default function ThreeTimelineCanvas({
  duration = 60,
  onScrub,
}: ThreeTimelineCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [currentSec, setCurrentSec] = useState<number>(14.5);
  const [isScrubbing, setIsScrubbing] = useState<boolean>(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 600;
    const height = container.clientHeight || 180;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 100);
    camera.position.set(0, 1.2, 5.5);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);

    // Audio Waveform Bar Field (48 vertical 3D bars across timeline)
    const barCount = 48;
    const barWidth = 0.08;
    const timelineWidth = 6.0;
    const startX = -timelineWidth / 2;
    const stepX = timelineWidth / barCount;

    const bars: THREE.Mesh[] = [];
    const baseHeights: number[] = [];

    const barGeo = new THREE.BoxGeometry(barWidth, 1, 0.12);

    for (let i = 0; i < barCount; i++) {
      // Procedural waveform profile with simulated speech bursts
      const speechCurve = Math.sin((i / barCount) * Math.PI * 4) * 0.4 + 0.6;
      const noise = Math.sin(i * 1.5) * 0.3 + 0.5;
      const h = Math.max(0.2, speechCurve * noise * 1.8);
      baseHeights.push(h);

      // Color gradient from cyan to electric purple
      const t = i / barCount;
      const color = new THREE.Color().setHSL(0.55 + t * 0.25, 0.9, 0.6);

      const barMat = new THREE.MeshStandardMaterial({
        color,
        roughness: 0.2,
        metalness: 0.7,
        emissive: color,
        emissiveIntensity: 0.2,
      });

      const bar = new THREE.Mesh(barGeo, barMat);
      bar.position.set(startX + i * stepX, 0, 0);
      bar.scale.set(1, h, 1);
      scene.add(bar);
      bars.push(bar);
    }

    // Highlight Zone Bracket (representing AI detected viral clip: e.g. 10s to 35s)
    const clipStartNorm = 0.2;
    const clipEndNorm = 0.65;
    const highlightWidth = (clipEndNorm - clipStartNorm) * timelineWidth;
    const highlightCenterX = startX + (clipStartNorm + clipEndNorm) * 0.5 * timelineWidth;

    const highlightGeo = new THREE.BoxGeometry(highlightWidth, 2.2, 0.02);
    const highlightMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.15,
      side: THREE.DoubleSide,
    });
    const highlightMesh = new THREE.Mesh(highlightGeo, highlightMat);
    highlightMesh.position.set(highlightCenterX, 0, -0.05);
    scene.add(highlightMesh);

    // Timeline Scrubber Needle (Red indicator needle)
    const needleGeo = new THREE.CylinderGeometry(0.03, 0.03, 2.4, 16);
    const needleMat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xe11d48,
      emissiveIntensity: 0.8,
    });
    const needleMesh = new THREE.Mesh(needleGeo, needleMat);
    needleMesh.position.set(startX + (currentSec / duration) * timelineWidth, 0, 0.1);
    scene.add(needleMesh);

    // Lights
    const ambient = new THREE.AmbientLight(0xffffff, 0.8);
    scene.add(ambient);

    const dirLight = new THREE.DirectionalLight(0x818cf8, 2.0);
    dirLight.position.set(2, 4, 3);
    scene.add(dirLight);

    // Pointer Scrubbing interaction
    let activePointer = false;

    const handlePointerDown = (e: PointerEvent) => {
      activePointer = true;
      setIsScrubbing(true);
      updateNeedleFromEvent(e);
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (!activePointer) return;
      updateNeedleFromEvent(e);
    };

    const handlePointerUp = () => {
      activePointer = false;
      setIsScrubbing(false);
    };

    const updateNeedleFromEvent = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      const normX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const targetSec = normX * duration;
      setCurrentSec(targetSec);
      needleMesh.position.x = startX + normX * timelineWidth;
      if (onScrub) onScrub(targetSec);
    };

    const domEl = renderer.domElement;
    domEl.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);

    // Resize
    const handleResize = () => {
      if (!container) return;
      const newW = container.clientWidth;
      const newH = container.clientHeight;
      camera.aspect = newW / newH;
      camera.updateProjectionMatrix();
      renderer.setSize(newW, newH);
    };
    window.addEventListener('resize', handleResize);

    // Animation Loop
    let animId: number;
    let clock = new THREE.Clock();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();

      // Subtle dynamic wave breathing
      bars.forEach((bar, idx) => {
        const pulse = Math.sin(elapsed * 4 + idx * 0.3) * 0.15;
        const currentH = baseHeights[idx] + pulse;
        bar.scale.y = Math.max(0.1, currentH);
      });

      // Gently tilt scene on timeline depth
      scene.rotation.x = Math.sin(elapsed * 0.5) * 0.05 + 0.08;

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(animId);
      domEl.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('resize', handleResize);
      if (container && renderer.domElement) {
        container.removeChild(renderer.domElement);
      }
      renderer.dispose();
      barGeo.dispose();
      highlightGeo.dispose();
      highlightMat.dispose();
      needleGeo.dispose();
      needleMat.dispose();
    };
  }, [duration, onScrub]);

  return (
    <div className="relative w-full h-full select-none">
      <div ref={containerRef} className="w-full h-full cursor-col-resize" />
      <div className="absolute top-2 left-4 right-4 flex items-center justify-between text-xs text-slate-300 pointer-events-none">
        <span className="font-mono bg-slate-900/80 px-2 py-0.5 rounded border border-slate-700/60 backdrop-blur">
          3D Waveform Timeline: <span className="text-cyan-400 font-semibold">{currentSec.toFixed(1)}s</span> / {duration}s
        </span>
        <span className="bg-sky-500/20 text-sky-300 px-2 py-0.5 rounded border border-sky-500/30 font-medium">
          Viral Window: 12.0s – 39.0s (94% Score)
        </span>
      </div>
    </div>
  );
}
