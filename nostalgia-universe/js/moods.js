/* Nostalgia Universe v4.5 - Three.js WebGL, Audio-Reactive Rhythm & Dynamic Backend Wallpaper Client */

class MoodVisualizer {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    if (!this.canvas) return;

    this.currentMood = 'home';
    this.mouseX = window.innerWidth / 2;
    this.mouseY = window.innerHeight / 2;
    this.targetMouseX = 0;
    this.targetMouseY = 0;
    this.time = 0;

    this.ctx = this.canvas.getContext('2d');
    this.particles = [];

    this.hasThree = typeof THREE !== 'undefined';
    if (this.hasThree) {
      this.initThreeJS();
    }

    this.init();
  }

  initThreeJS() {
    this.threeCanvas = document.createElement('canvas');
    this.threeCanvas.id = 'three-canvas';
    this.threeCanvas.style.position = 'fixed';
    this.threeCanvas.style.top = '0';
    this.threeCanvas.style.left = '0';
    this.threeCanvas.style.width = '100vw';
    this.threeCanvas.style.height = '100vh';
    this.threeCanvas.style.zIndex = '0';
    this.threeCanvas.style.pointerEvents = 'none';

    document.body.prepend(this.threeCanvas);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    this.camera.position.z = 5;

    this.renderer = new THREE.WebGLRenderer({ canvas: this.threeCanvas, alpha: true, antialias: true });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    this.create3DMesh('home');
  }

  create3DMesh(mood) {
    if (!this.hasThree || !this.scene) return;

    while(this.scene.children.length > 0){ 
      this.scene.remove(this.scene.children[0]); 
    }

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.8);
    this.pointLight = new THREE.PointLight(this.getMoodColorHex(mood), 2, 100);
    this.pointLight.position.set(5, 5, 5);
    this.scene.add(ambientLight, this.pointLight);

    if (mood === 'nightdrive') {
      const gridGeo = new THREE.PlaneGeometry(60, 60, 40, 40);
      const gridMat = new THREE.MeshBasicMaterial({ color: 0xFF007F, wireframe: true });
      this.gridMesh = new THREE.Mesh(gridGeo, gridMat);
      this.gridMesh.rotation.x = -Math.PI / 2 + 0.2;
      this.gridMesh.position.y = -2;
      this.scene.add(this.gridMesh);
    } else {
      const geometry = new THREE.IcosahedronGeometry(1.8, 2);
      const material = new THREE.MeshStandardMaterial({
        color: this.getMoodColorHex(mood),
        wireframe: true,
        transparent: true,
        opacity: 0.35,
        roughness: 0.2
      });
      this.activeMesh = new THREE.Mesh(geometry, material);
      this.scene.add(this.activeMesh);
    }
  }

  getMoodColorHex(mood) {
    switch(mood) {
      case 'lofi': return 0xFFAD60;
      case 'sad': return 0x6495ED;
      case 'alone': return 0xE0E0E0;
      case 'love': return 0xFF7597;
      case 'motivation': return 0xFFD700;
      case 'nightdrive': return 0xFF007F;
      case 'rain': return 0x8090A0;
      case 'retro': return 0x00FF00;
      case 'instrumental': return 0xA890E3;
      case 'focus': return 0x52B788;
      case 'discover': return 0xE29578;
      default: return 0xF5B942;
    }
  }

  init() {
    this.resize();
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('mousemove', (e) => {
      this.targetMouseX = (e.clientX / window.innerWidth) * 2 - 1;
      this.targetMouseY = -(e.clientY / window.innerHeight) * 2 + 1;
    });

    const match = (document.body.className || '').match(/theme-([a-z]+)/);
    const initialMood = match ? match[1] : 'home';
    this.setMood(initialMood);
    this.loop();
  }

  resize() {
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;

    if (this.hasThree && this.renderer) {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    }
  }

  async setMood(mood) {
    this.currentMood = mood;
    this.particles = [];
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    if (this.hasThree) {
      this.create3DMesh(mood);
    }

    // Fetch dynamic backend wallpaper
    this.fetchBackendWallpaper(mood);

    const count = mood === 'rain' || mood === 'sad' ? 140 : (mood === 'alone' ? 160 : 70);
    for (let i = 0; i < count; i++) {
      this.particles.push(this.createParticle(mood));
    }
  }

  async fetchBackendWallpaper(mood) {
    console.log(`[WallpaperSystem] Requesting backend wallpaper for mood: ${mood}`);
    try {
      const response = await fetch(`/api/wallpaper?mood=${mood}`);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();

      if (data.success && data.url) {
        this.applyBackgroundImage(data.url, data.fallbackUrl);
      }
    } catch (err) {
      console.warn(`[WallpaperSystem] Backend API unavailable. Using fallback wallpaper.`, err);
      this.applyFallbackBackground(mood);
    }
  }

  applyBackgroundImage(primaryUrl, fallbackUrl) {
    const img = new Image();
    img.src = primaryUrl;
    img.onload = () => {
      console.log(`[WallpaperSystem] Primary wallpaper loaded successfully: ${primaryUrl}`);
      document.body.style.backgroundImage = `linear-gradient(rgba(15, 17, 21, 0.78), rgba(15, 17, 21, 0.88)), url('${primaryUrl}')`;
      document.body.style.backgroundSize = 'cover';
      document.body.style.backgroundPosition = 'center';
      document.body.style.backgroundAttachment = 'fixed';
    };
    img.onerror = () => {
      console.warn(`[WallpaperSystem] Primary wallpaper failed. Trying tier-2 fallback: ${fallbackUrl}`);
      if (fallbackUrl) {
        document.body.style.backgroundImage = `linear-gradient(rgba(15, 17, 21, 0.78), rgba(15, 17, 21, 0.88)), url('${fallbackUrl}')`;
      }
    };
  }

  applyFallbackBackground(mood) {
    const hex = this.getMoodColorHex(mood).toString(16);
    document.body.style.backgroundImage = `radial-gradient(circle at 50% 30%, #${hex}22 0%, #0F1115 80%)`;
  }

  createParticle(mood) {
    const w = this.canvas.width;
    const h = this.canvas.height;

    switch (mood) {
      case 'rain':
      case 'sad':
        return {
          x: Math.random() * w,
          y: Math.random() * h,
          length: Math.random() * 22 + 12,
          speed: Math.random() * 14 + 10,
          opacity: Math.random() * 0.45 + 0.2
        };
      case 'alone':
        return {
          x: Math.random() * w,
          y: Math.random() * h,
          radius: Math.random() * 2.2 + 0.5,
          alpha: Math.random(),
          speed: Math.random() * 0.02 + 0.005
        };
      default:
        return {
          x: Math.random() * w,
          y: Math.random() * h,
          radius: Math.random() * 3 + 1,
          vx: (Math.random() - 0.5) * 0.6,
          vy: (Math.random() - 0.5) * 0.6,
          opacity: Math.random() * 0.4 + 0.1
        };
    }
  }

  drawRain(audioPulse) {
    this.ctx.strokeStyle = '#8090A0';
    this.ctx.lineWidth = 1.5;
    this.particles.forEach(p => {
      this.ctx.beginPath();
      this.ctx.moveTo(p.x, p.y);
      this.ctx.lineTo(p.x - 2, p.y + p.length * audioPulse);
      this.ctx.globalAlpha = p.opacity;
      this.ctx.stroke();

      p.y += p.speed * audioPulse;
      p.x -= 0.5;
      if (p.y > this.canvas.height) {
        p.y = -p.length;
        p.x = Math.random() * this.canvas.width;
      }
    });
  }

  drawStars(audioPulse) {
    this.particles.forEach(p => {
      this.ctx.beginPath();
      this.ctx.arc(p.x, p.y, p.radius * audioPulse, 0, Math.PI * 2);
      p.alpha += p.speed * audioPulse;
      const currentAlpha = Math.abs(Math.sin(p.alpha));
      this.ctx.fillStyle = `rgba(255, 255, 255, ${currentAlpha})`;
      this.ctx.fill();
    });
  }

  drawDust(audioPulse) {
    this.particles.forEach(p => {
      this.ctx.beginPath();
      this.ctx.arc(p.x, p.y, p.radius * audioPulse, 0, Math.PI * 2);
      this.ctx.fillStyle = `rgba(245, 185, 66, ${p.opacity})`;
      this.ctx.fill();

      p.x += p.vx * audioPulse;
      p.y += p.vy * audioPulse;

      if (p.x < 0 || p.x > this.canvas.width) p.vx *= -1;
      if (p.y < 0 || p.y > this.canvas.height) p.vy *= -1;
    });
  }

  loop() {
    this.time += 0.02;
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    const isPlaying = window.playerInstance?.isPlaying || false;
    const audioPulse = isPlaying ? 1.0 + Math.sin(this.time * 6) * 0.25 : 1.0;

    this.mouseX += (this.targetMouseX - this.mouseX) * 0.05;
    this.mouseY += (this.targetMouseY - this.mouseY) * 0.05;

    if (this.hasThree && this.renderer) {
      if (this.activeMesh) {
        this.activeMesh.rotation.x += 0.005 * audioPulse;
        this.activeMesh.rotation.y += 0.008 * audioPulse;
        this.activeMesh.position.x = this.mouseX * 0.5;
        this.activeMesh.position.y = this.mouseY * 0.5;
      }
      if (this.gridMesh) {
        this.gridMesh.position.z = (this.time * 2 * audioPulse) % 2;
      }
      if (this.pointLight) {
        this.pointLight.intensity = 1.5 * audioPulse;
      }
      this.renderer.render(this.scene, this.camera);
    }

    switch (this.currentMood) {
      case 'rain':
      case 'sad':
        this.drawRain(audioPulse);
        break;
      case 'alone':
        this.drawStars(audioPulse);
        break;
      default:
        this.drawDust(audioPulse);
        break;
    }

    requestAnimationFrame(() => this.loop());
  }
}

window.MoodEngine = MoodVisualizer;
