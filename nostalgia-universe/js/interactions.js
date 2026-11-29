/* Nostalgia Universe v3.0 - Cursor, Click Physics, Hover Depth, and Scroll Motion */

class InteractionEngine {
  constructor() {
    if (window.__nostalgiaInteractionInstance) {
      window.__nostalgiaInteractionInstance.refresh();
      return window.__nostalgiaInteractionInstance;
    }

    this.cursorGlow = document.querySelector('.cursor-glow');
    this.hasGSAP = typeof gsap !== 'undefined';
    this.prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.audioCtx = null;
    this.lastTrailAt = 0;
    this.mouse = { x: window.innerWidth / 2, y: window.innerHeight / 2 };

    window.__nostalgiaInteractionInstance = this;
    this.init();
  }

  init() {
    this.setupCursorGlow();
    this.setupClickFeedback();
    this.setupKeyboardShortcuts();
    this.refresh();
  }

  refresh() {
    this.cursorGlow = document.querySelector('.cursor-glow');
    this.setupCardTilts();
    this.setupMagneticElements();
    this.setupInteractiveObjects();
    this.setupGSAPScroll();
    this.updateFocusableControls();
  }

  initAudioContext() {
    if (this.audioCtx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) this.audioCtx = new AudioCtx();
  }

  playSound(type) {
    this.initAudioContext();
    if (!this.audioCtx) return;

    try {
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      const filter = this.audioCtx.createBiquadFilter();
      const now = this.audioCtx.currentTime;

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.audioCtx.destination);

      const presets = {
        click: { wave: 'sine', from: 320, to: 720, gain: 0.08, time: 0.09, filter: 1600 },
        mug: { wave: 'triangle', from: 420, to: 580, gain: 0.1, time: 0.18, filter: 1100 },
        cassette: { wave: 'square', from: 170, to: 90, gain: 0.065, time: 0.13, filter: 800 },
        water: { wave: 'sine', from: 640, to: 260, gain: 0.06, time: 0.16, filter: 900 },
        neon: { wave: 'sawtooth', from: 220, to: 880, gain: 0.05, time: 0.12, filter: 2100 }
      };
      const preset = presets[type] || presets.click;

      osc.type = preset.wave;
      filter.frequency.setValueAtTime(preset.filter, now);
      osc.frequency.setValueAtTime(preset.from, now);
      osc.frequency.exponentialRampToValueAtTime(preset.to, now + preset.time);
      gain.gain.setValueAtTime(preset.gain, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + preset.time);
      osc.start(now);
      osc.stop(now + preset.time);
    } catch (error) {
      console.warn('Interactive audio fallback:', error);
    }
  }

  setupCursorGlow() {
    if (this.cursorBound) return;
    this.cursorBound = true;

    window.addEventListener('mousemove', (event) => {
      this.mouse.x = event.clientX;
      this.mouse.y = event.clientY;
      document.documentElement.style.setProperty('--cursor-x', `${event.clientX}px`);
      document.documentElement.style.setProperty('--cursor-y', `${event.clientY}px`);
      document.documentElement.style.setProperty('--parallax-x', `${(event.clientX / window.innerWidth - 0.5).toFixed(3)}`);
      document.documentElement.style.setProperty('--parallax-y', `${(event.clientY / window.innerHeight - 0.5).toFixed(3)}`);

      if (this.cursorGlow) {
        if (this.hasGSAP && !this.prefersReducedMotion) {
          gsap.to(this.cursorGlow, {
            x: event.clientX,
            y: event.clientY,
            duration: 0.35,
            ease: 'power2.out'
          });
        } else {
          this.cursorGlow.style.left = `${event.clientX}px`;
          this.cursorGlow.style.top = `${event.clientY}px`;
        }
      }

      if (!this.prefersReducedMotion && performance.now() - this.lastTrailAt > 42) {
        this.createTrailParticle(event.clientX, event.clientY);
        this.lastTrailAt = performance.now();
      }
    }, { passive: true });
  }

  createTrailParticle(x, y) {
    const particle = document.createElement('span');
    particle.className = 'cursor-trail';
    particle.style.left = `${x}px`;
    particle.style.top = `${y}px`;
    document.body.appendChild(particle);

    if (this.hasGSAP) {
      gsap.to(particle, {
        x: (Math.random() - 0.5) * 28,
        y: (Math.random() - 0.5) * 28,
        scale: 0,
        opacity: 0,
        duration: 0.65,
        ease: 'power2.out',
        onComplete: () => particle.remove()
      });
    } else {
      window.setTimeout(() => particle.remove(), 650);
    }
  }

  setupCardTilts() {
    const cards = document.querySelectorAll('.glass-card, .hero-visual-card, .timeline-node');

    cards.forEach((card) => {
      if (card.dataset.tiltBound === 'true') return;
      card.dataset.tiltBound = 'true';

      card.addEventListener('mousemove', (event) => {
        const rect = card.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;
        const centerX = rect.width / 2;
        const centerY = rect.height / 2;
        const rotateX = (centerY - y) / 14;
        const rotateY = (x - centerX) / 14;

        card.style.setProperty('--mx', `${(x / rect.width) * 100}%`);
        card.style.setProperty('--my', `${(y / rect.height) * 100}%`);

        if (this.hasGSAP && !this.prefersReducedMotion) {
          gsap.to(card, {
            rotateX,
            rotateY,
            y: -4,
            duration: 0.28,
            ease: 'power2.out',
            transformPerspective: 900
          });
        }
      });

      card.addEventListener('mouseleave', () => {
        if (this.hasGSAP && !this.prefersReducedMotion) {
          gsap.to(card, {
            rotateX: 0,
            rotateY: 0,
            y: 0,
            duration: 0.55,
            ease: 'elastic.out(1, 0.5)'
          });
        } else {
          card.style.transform = '';
        }
      });
    });
  }

  setupMagneticElements() {
    const magnetics = document.querySelectorAll('.btn-primary, .btn-secondary, .brand-logo, .player-btn, .lang-select-btn');

    magnetics.forEach((element) => {
      if (element.dataset.magneticBound === 'true') return;
      element.dataset.magneticBound = 'true';

      element.addEventListener('mousemove', (event) => {
        if (!this.hasGSAP || this.prefersReducedMotion) return;
        const rect = element.getBoundingClientRect();
        const x = event.clientX - rect.left - rect.width / 2;
        const y = event.clientY - rect.top - rect.height / 2;
        gsap.to(element, {
          x: x * 0.22,
          y: y * 0.22,
          scale: 1.03,
          duration: 0.25,
          ease: 'power2.out'
        });
      });

      element.addEventListener('mouseleave', () => {
        if (!this.hasGSAP || this.prefersReducedMotion) return;
        gsap.to(element, { x: 0, y: 0, scale: 1, duration: 0.45, ease: 'elastic.out(1, 0.45)' });
      });
    });
  }

  setupClickFeedback() {
    if (this.clickBound) return;
    this.clickBound = true;

    window.addEventListener('click', (event) => {
      const target = event.target.closest('button, a, .glass-card, .interactive-object, .timeline-node');
      const type = document.body.dataset.playlistInteraction || 'click';
      this.playSound(type === 'water' ? 'water' : type === 'neon' || type === 'crt' ? 'neon' : 'click');

      if (target) {
        this.createRipple(target, event);
        target.classList.add('is-clicked');
        window.setTimeout(() => target.classList.remove('is-clicked'), 260);
      }

      if (this.hasGSAP && !this.prefersReducedMotion) {
        gsap.fromTo('body', { x: 0 }, {
          x: (Math.random() - 0.5) * 3,
          duration: 0.045,
          yoyo: true,
          repeat: 1,
          clearProps: 'x'
        });
      }

      this.createClickParticles(event.clientX, event.clientY);
    });
  }

  createRipple(target, event) {
    if (this.prefersReducedMotion) return;
    const rippleHost = target instanceof SVGElement ? target.parentElement : target;
    if (!rippleHost) return;
    const rect = rippleHost.getBoundingClientRect();
    const ripple = document.createElement('span');
    ripple.className = 'click-ripple';
    ripple.style.left = `${event.clientX - rect.left}px`;
    ripple.style.top = `${event.clientY - rect.top}px`;
    rippleHost.appendChild(ripple);
    window.setTimeout(() => ripple.remove(), 650);
  }

  createClickParticles(x, y) {
    if (this.prefersReducedMotion) return;
    const count = 14;

    for (let i = 0; i < count; i += 1) {
      const particle = document.createElement('span');
      particle.className = 'click-particle';
      particle.style.left = `${x}px`;
      particle.style.top = `${y}px`;
      document.body.appendChild(particle);

      const angle = (Math.PI * 2 / count) * i;
      const distance = 28 + Math.random() * 64;
      const tx = Math.cos(angle) * distance;
      const ty = Math.sin(angle) * distance;

      if (this.hasGSAP) {
        gsap.to(particle, {
          x: tx,
          y: ty,
          opacity: 0,
          scale: 0,
          duration: 0.62,
          ease: 'power2.out',
          onComplete: () => particle.remove()
        });
      } else {
        window.setTimeout(() => particle.remove(), 620);
      }
    }
  }

  setupInteractiveObjects() {
    const objects = document.querySelectorAll('.interactive-object');

    objects.forEach((object) => {
      if (object.dataset.objectBound === 'true') return;
      object.dataset.objectBound = 'true';
      object.setAttribute('tabindex', '0');
      object.setAttribute('role', 'button');
      object.setAttribute('aria-label', 'Interact with visual object');

      const activate = () => {
        const mood = document.body.dataset.currentMood || '';
        this.playSound(mood === 'lofi' ? 'mug' : mood === 'retro' ? 'cassette' : 'click');

        if (this.hasGSAP && !this.prefersReducedMotion) {
          gsap.timeline()
            .to(object, { rotation: '+=18', scale: 1.12, duration: 0.18, ease: 'power2.out' })
            .to(object, { rotation: '+=342', scale: 1, duration: 0.68, ease: 'back.out(1.6)' });
        }

        document.body.classList.add('object-awake');
        window.setTimeout(() => document.body.classList.remove('object-awake'), 900);
      };

      object.addEventListener('click', activate);
      object.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          activate();
        }
      });
    });
  }

  setupGSAPScroll() {
    if (!this.hasGSAP || typeof ScrollTrigger === 'undefined') return;
    gsap.registerPlugin(ScrollTrigger);

    const revealTargets = document.querySelectorAll('.hero-tag, .hero-title, .hero-subtitle, .hero-cta-group, .glass-card, .section-title, .section-subtitle, .timeline-node, .quote-banner');
    revealTargets.forEach((target, index) => {
      if (target.dataset.scrollBound === 'true') return;
      target.dataset.scrollBound = 'true';

      gsap.from(target, {
        scrollTrigger: {
          trigger: target,
          start: 'top 88%',
          once: true
        },
        y: 34,
        opacity: 0,
        duration: 0.75,
        delay: Math.min(index * 0.025, 0.18),
        ease: 'power3.out'
      });
    });

    document.querySelectorAll('.hero-visual-card, .card-image-wrap').forEach((layer) => {
      if (layer.dataset.parallaxBound === 'true') return;
      layer.dataset.parallaxBound = 'true';
      gsap.to(layer, {
        yPercent: -6,
        ease: 'none',
        scrollTrigger: {
          trigger: layer,
          start: 'top bottom',
          end: 'bottom top',
          scrub: true
        }
      });
    });

    ScrollTrigger.refresh();
  }

  setupKeyboardShortcuts() {
    if (this.keyboardBound) return;
    this.keyboardBound = true;

    window.addEventListener('keydown', (event) => {
      const activeTag = document.activeElement?.tagName;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(activeTag)) return;

      if (event.code === 'Space') {
        event.preventDefault();
        window.playerInstance?.togglePlay();
      } else if (event.code === 'ArrowRight') {
        window.playerInstance?.nextTrack();
      } else if (event.code === 'ArrowLeft') {
        window.playerInstance?.prevTrack();
      } else if (event.key === 'Escape') {
        window.playerInstance?.closeDrawer();
      }
    });
  }

  updateFocusableControls() {
    document.querySelectorAll('button, a, input, .interactive-object').forEach((element) => {
      element.classList.add('focusable');
    });
  }
}

window.InteractionEngineClass = InteractionEngine;
