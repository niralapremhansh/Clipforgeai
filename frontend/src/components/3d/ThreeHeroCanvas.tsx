'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

interface ThreeHeroCanvasProps {
  onInteract?: (info: string) => void;
}

export default function ThreeHeroCanvas({ onInteract }: ThreeHeroCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [hasWebGL, setHasWebGL] = useState<boolean>(true);
  const [isInteracting, setIsInteracting] = useState(false);
  const [activeMode, setActiveMode] = useState<'prism' | 'particles' | 'rings'>('prism');

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Check WebGL availability
    try {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
      if (!gl) {
        setHasWebGL(false);
        return;
      }
    } catch {
      setHasWebGL(false);
      return;
    }

    const width = container.clientWidth || 500;
    const height = container.clientHeight || 500;

    // Scene, Camera, Renderer
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
    camera.position.set(0, 0, 7.5);

    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    container.appendChild(renderer.domElement);

    // Group for the entire interactive 3D hero rig
    const heroRig = new THREE.Group();
    scene.add(heroRig);

    // 1. Central Holographic Prism (Octahedron with glass-like double mesh)
    const prismGeometry = new THREE.OctahedronGeometry(1.6, 0);
    const prismMaterial = new THREE.MeshPhysicalMaterial({
      color: 0x6366f1, // Indigo
      emissive: 0x312e81,
      emissiveIntensity: 0.4,
      roughness: 0.1,
      metalness: 0.1,
      transparent: true,
      opacity: 0.75,
      transmission: 0.85,
      ior: 1.5,
    });
    const prismMesh = new THREE.Mesh(prismGeometry, prismMaterial);
    heroRig.add(prismMesh);

    // Wireframe Cage for the Prism
    const wireGeo = new THREE.OctahedronGeometry(1.62, 0);
    const wireMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8, // Sky Blue
      wireframe: true,
      transparent: true,
      opacity: 0.45,
    });
    const wireMesh = new THREE.Mesh(wireGeo, wireMat);
    heroRig.add(wireMesh);

    // Inner Glowing Core (representing AI Viral Engine)
    const coreGeo = new THREE.IcosahedronGeometry(0.7, 2);
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b, // Amber gold
      emissive: 0xd97706,
      emissiveIntensity: 0.9,
      roughness: 0.3,
      metalness: 0.8,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    heroRig.add(coreMesh);

    // 2. Orbiting Satellite Rings (Representing Video Timeline & Repurposing Channels)
    const ring1Geo = new THREE.TorusGeometry(2.4, 0.03, 16, 100);
    const ring1Mat = new THREE.MeshBasicMaterial({ color: 0x818cf8, transparent: true, opacity: 0.6 });
    const ring1 = new THREE.Mesh(ring1Geo, ring1Mat);
    ring1.rotation.x = Math.PI / 3;
    heroRig.add(ring1);

    const ring2Geo = new THREE.TorusGeometry(2.7, 0.025, 16, 100);
    const ring2Mat = new THREE.MeshBasicMaterial({ color: 0xec4899, transparent: true, opacity: 0.5 });
    const ring2 = new THREE.Mesh(ring2Geo, ring2Mat);
    ring2.rotation.y = Math.PI / 4;
    ring2.rotation.x = -Math.PI / 6;
    heroRig.add(ring2);

    // Floating Feature Nodes on Ring (YouTube Shorts, Reels, TikTok nodes)
    const nodesGroup = new THREE.Group();
    const nodeColors = [0xef4444, 0x8b5cf6, 0x06b6d4]; // Red, Purple, Cyan
    const nodeMeshes: THREE.Mesh[] = [];

    nodeColors.forEach((color, i) => {
      const angle = (i * (2 * Math.PI)) / nodeColors.length;
      const nGeo = new THREE.SphereGeometry(0.18, 16, 16);
      const nMat = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.8,
      });
      const nMesh = new THREE.Mesh(nGeo, nMat);
      nMesh.position.set(Math.cos(angle) * 2.4, Math.sin(angle) * 2.4, 0);
      nodeMeshes.push(nMesh);
      nodesGroup.add(nMesh);
    });
    ring1.add(nodesGroup);

    // 3. Floating Ambient Particle Field (200 particles)
    const particleCount = 200;
    const particleGeo = new THREE.BufferGeometry();
    const particlePositions = new Float32Array(particleCount * 3);
    const particleSpeeds = new Float32Array(particleCount);

    for (let i = 0; i < particleCount; i++) {
      particlePositions[i * 3] = (Math.random() - 0.5) * 12;
      particlePositions[i * 3 + 1] = (Math.random() - 0.5) * 12;
      particlePositions[i * 3 + 2] = (Math.random() - 0.5) * 8;
      particleSpeeds[i] = 0.005 + Math.random() * 0.01;
    }
    particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));

    const particleMat = new THREE.PointsMaterial({
      color: 0x93c5fd,
      size: 0.06,
      transparent: true,
      opacity: 0.65,
    });
    const particleSystem = new THREE.Points(particleGeo, particleMat);
    scene.add(particleSystem);

    // Lights
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.7);
    scene.add(ambientLight);

    const dirLight1 = new THREE.DirectionalLight(0x6366f1, 2.5);
    dirLight1.position.set(5, 5, 5);
    scene.add(dirLight1);

    const dirLight2 = new THREE.DirectionalLight(0xec4899, 1.8);
    dirLight2.position.set(-5, -5, 2);
    scene.add(dirLight2);

    const pointLight = new THREE.PointLight(0xf59e0b, 2, 8);
    pointLight.position.set(0, 0, 0);
    scene.add(pointLight);

    // Mouse / Pointer Interaction with smooth inertia
    let isDragging = false;
    let prevMouseX = 0;
    let prevMouseY = 0;
    let velX = 0;
    let velY = 0;
    let targetRotX = 0.2;
    let targetRotY = 0.4;

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      setIsInteracting(true);
      prevMouseX = e.clientX;
      prevMouseY = e.clientY;
      if (onInteract) onInteract('3D Studio Core active - drag to inspect neural nodes');
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      const deltaX = e.clientX - prevMouseX;
      const deltaY = e.clientY - prevMouseY;
      prevMouseX = e.clientX;
      prevMouseY = e.clientY;

      velX = deltaX * 0.007;
      velY = deltaY * 0.007;
      targetRotY += velX;
      targetRotX += velY;
    };

    const onPointerUp = () => {
      isDragging = false;
      setIsInteracting(false);
    };

    const domEl = renderer.domElement;
    domEl.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    // Window Resize Handler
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
      const elapsedTime = clock.getElapsedTime();

      // Inertia & Auto-spin when not dragged
      if (!isDragging) {
        targetRotY += 0.003;
        targetRotX += Math.sin(elapsedTime * 0.5) * 0.0005;
      }

      heroRig.rotation.y += (targetRotY - heroRig.rotation.y) * 0.08;
      heroRig.rotation.x += (targetRotX - heroRig.rotation.x) * 0.08;

      // Independent rotations for internal elements
      prismMesh.rotation.y = elapsedTime * 0.25;
      wireMesh.rotation.y = -elapsedTime * 0.15;
      coreMesh.rotation.x = elapsedTime * 0.6;
      coreMesh.rotation.z = elapsedTime * 0.4;

      ring1.rotation.z = elapsedTime * 0.35;
      ring2.rotation.z = -elapsedTime * 0.25;

      // Pulse the central light
      pointLight.intensity = 1.6 + Math.sin(elapsedTime * 3) * 0.5;

      // Float particle field
      const posAttr = particleGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < particleCount; i++) {
        let y = posAttr.getY(i) + particleSpeeds[i];
        if (y > 6) y = -6;
        posAttr.setY(i, y);
      }
      posAttr.needsUpdate = true;

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(animId);
      domEl.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', handleResize);
      if (container && renderer.domElement) {
        container.removeChild(renderer.domElement);
      }
      renderer.dispose();
      prismGeometry.dispose();
      prismMaterial.dispose();
      wireGeo.dispose();
      wireMat.dispose();
      coreGeo.dispose();
      coreMat.dispose();
      ring1Geo.dispose();
      ring1Mat.dispose();
      ring2Geo.dispose();
      ring2Mat.dispose();
      particleGeo.dispose();
      particleMat.dispose();
    };
  }, [onInteract]);

  if (!hasWebGL) {
    return (
      <div className="relative w-full h-full flex flex-col items-center justify-center p-8 rounded-2xl bg-gradient-to-br from-indigo-900/40 via-purple-900/20 to-slate-900/60 border border-indigo-500/30 backdrop-blur-xl">
        <div className="w-24 h-24 rounded-2xl bg-gradient-to-tr from-indigo-500 to-amber-500 animate-pulse flex items-center justify-center text-white font-bold text-3xl shadow-2xl shadow-indigo-500/40">
          3D
        </div>
        <p className="mt-4 text-sm text-slate-300 font-medium">ClipForge Holographic Studio</p>
        <p className="text-xs text-slate-400 mt-1">WebGL disabled; running accessible 2.5D hardware mode</p>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full select-none cursor-grab active:cursor-grabbing">
      {/* 3D WebGL Canvas Mount */}
      <div ref={containerRef} className="w-full h-full" />

      {/* Floating 3D Interaction HUD Badge */}
      <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between px-3 py-2 rounded-xl bg-slate-900/80 border border-slate-700/60 backdrop-blur-md text-xs text-slate-300 pointer-events-none">
        <div className="flex items-center gap-2">
          <span className={`w-2 h-2 rounded-full ${isInteracting ? 'bg-amber-400 animate-ping' : 'bg-emerald-400'}`} />
          <span className="font-mono font-medium">3D Hero Prism • {isInteracting ? 'Interactive Orbit' : 'Drag to Rotate 360°'}</span>
        </div>
        <span className="text-[10px] text-slate-400">WebGL 60FPS</span>
      </div>
    </div>
  );
}
