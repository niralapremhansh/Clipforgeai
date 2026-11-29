/* Nostalgia Universe v4.1 - Search, Memory, Profile, Settings, Ambient, and Taxonomy */

const UNIVERSE_TAXONOMY = {
  lofi: { mood: 'Focused', genres: ['lofi', 'chillhop', 'study', 'cafe'], energy: 34, tempo: 'slow', time: ['night', 'late night'], environment: 'study desk', tags: ['coffee', 'rain', 'instrumental'] },
  sad: { mood: 'Sad', genres: ['heartbreak', 'emotional', 'acoustic'], energy: 20, tempo: 'slow', time: ['evening', 'night'], environment: 'rainy window', tags: ['lonely', 'melancholy', 'piano'] },
  alone: { mood: 'Lonely', genres: ['ambient', 'slow', 'reflective'], energy: 18, tempo: 'slow', time: ['midnight'], environment: 'empty road', tags: ['solitude', 'moon', 'fog'] },
  love: { mood: 'Romantic', genres: ['romantic', 'acoustic', 'duet'], energy: 42, tempo: 'medium', time: ['sunset'], environment: 'rooftop', tags: ['soft', 'golden', 'flowers'] },
  motivation: { mood: 'Motivated', genres: ['workout', 'cinematic', 'success'], energy: 88, tempo: 'fast', time: ['morning'], environment: 'sunrise path', tags: ['energetic', 'inspirational'] },
  nightdrive: { mood: 'Night', genres: ['synthwave', 'electronic', 'city pop'], energy: 68, tempo: 'medium', time: ['night'], environment: 'neon highway', tags: ['drive', 'wet roads', 'midnight'] },
  rain: { mood: 'Rainy', genres: ['rain', 'piano', 'ambient'], energy: 26, tempo: 'slow', time: ['monsoon', 'evening'], environment: 'rainy city', tags: ['puddles', 'thunder', 'window'] },
  retro: { mood: 'Nostalgic', genres: ['90s', '2000s', 'classic'], energy: 48, tempo: 'medium', time: ['anytime'], environment: 'cyber cafe', tags: ['CRT', 'cassette', 'VHS'] },
  instrumental: { mood: 'Peaceful', genres: ['instrumental', 'piano', 'strings'], energy: 24, tempo: 'slow', time: ['anytime'], environment: 'concert room', tags: ['cinematic', 'acoustic'] },
  focus: { mood: 'Focused', genres: ['study', 'minimal', 'alpha waves'], energy: 32, tempo: 'steady', time: ['morning', 'late night'], environment: 'clean study desk', tags: ['pomodoro', 'deep work'] },
  discover: { mood: 'Dreamy', genres: ['curated', 'fresh', 'cinematic'], energy: 55, tempo: 'varied', time: ['anytime'], environment: 'cosmic archive', tags: ['worlds', 'new discoveries'] }
};

const SEARCH_INTENTS = [
  { match: ['rain', 'monsoon', 'barsaat', 'puddle'], mood: 'rain', label: 'Rain / Monsoon' },
  { match: ['padhai', 'study', 'focus', 'peaceful', '2 am', '2am', 'deep work'], mood: 'focus', label: 'Focus / Study' },
  { match: ['lofi', 'coffee', 'chill', 'cafe'], mood: 'lofi', label: 'Lofi' },
  { match: ['dil udaas', 'udaas', 'breakup', 'heartbreak', 'sad', 'emotional'], mood: 'sad', label: 'Sad' },
  { match: ['alone', 'solitude', 'lonely', 'midnight'], mood: 'alone', label: 'Alone' },
  { match: ['love', 'romantic', 'shaadi', 'wedding', 'couple'], mood: 'love', label: 'Love' },
  { match: ['drive', 'highway', 'car', 'synthwave', 'neon'], mood: 'nightdrive', label: 'Night Drive' },
  { match: ['retro', 'nostalgia', '2000s', '90s', 'old hindi', 'old english'], mood: 'retro', label: 'Retro / Nostalgia' },
  { match: ['motivation', 'workout', 'success', 'gym', 'energetic'], mood: 'motivation', label: 'Motivation' },
  { match: ['piano', 'violin', 'instrumental', 'strings'], mood: 'instrumental', label: 'Instrumental' }
];

class NostalgiaUniverse {
  constructor() {
    if (window.__nostalgiaUniverse) return window.__nostalgiaUniverse;
    this.memories = this.load('nostalgia-memories', []);
    this.profile = this.load('nostalgia-profile', { worldVisits: {}, minutes: 0, savedPlaylists: [], unlocked: [] });
    this.ambient = this.load('nostalgia-ambient-mix', { rain: 20, wind: 0, coffee: 10, keyboard: 0, city: 0, ocean: 0 });
    this.timer = { remaining: 25 * 60, interval: null, running: false };
    window.__nostalgiaUniverse = this;
  }

  init(mood) {
    this.boundGlobalEvents();
    this.refresh(mood);
  }

  refresh(mood = this.getMood()) {
    this.currentMood = mood;
    this.applyTimeAndWeatherState();
    this.ensurePrimaryNav();
    this.ensureMobileNav();
    this.ensureSearchOverlay();
    this.ensureAssistant();
    this.recordWorldVisit(mood);
    this.renderPageTools();
    this.updateTasteFingerprint();
  }

  getMood() {
    const match = (document.body.className || '').match(/theme-([a-z]+)/);
    return match ? match[1] : 'home';
  }

  boundGlobalEvents() {
    if (this.eventsBound) return;
    this.eventsBound = true;

    window.addEventListener('keydown', (event) => {
      if (event.key === '/' && !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
        event.preventDefault();
        this.openSearch();
      }
      if (event.key === 'Escape') this.closeSearch();
    });

    document.addEventListener('click', (event) => {
      if (event.target.closest('[data-open-search]')) this.openSearch();
      if (event.target.closest('[data-close-search]')) this.closeSearch();
      const surprise = event.target.closest('[data-surprise-me]');
      if (surprise) this.surpriseMe();
      const saveMemory = event.target.closest('[data-save-memory]');
      if (saveMemory) this.saveCurrentMemory();
      const focusToggle = event.target.closest('[data-focus-toggle]');
      if (focusToggle) this.toggleFocusTimer();
      const ambientInput = event.target.closest('[data-ambient]');
      if (ambientInput) {
        this.ambient[ambientInput.dataset.ambient] = Number(ambientInput.value);
        localStorage.setItem('nostalgia-ambient-mix', JSON.stringify(this.ambient));
      }
    });

    window.addEventListener('nostalgia:trackchange', (event) => {
      this.currentTrack = event.detail?.track;
      this.bumpCategory(event.detail?.category);
      this.updateBecauseYouListened();
    });
  }

  ensurePrimaryNav() {
    const nav = document.querySelector('.nav-links');
    if (!nav || nav.dataset.universeNav === 'true') return;
    const links = [
      ['search.html', 'Search'],
      ['memory.html', 'Memory'],
      ['profile.html', 'Profile'],
      ['settings.html', 'Settings']
    ];
    links.forEach(([href, label]) => {
      if (nav.querySelector(`a[href="${href}"]`)) return;
      const li = document.createElement('li');
      li.innerHTML = `<a href="${href}" class="nav-link">${label}</a>`;
      nav.appendChild(li);
    });
    nav.dataset.universeNav = 'true';
  }

  ensureMobileNav() {
    if (document.querySelector('.bottom-nav')) return;
    const nav = document.createElement('nav');
    nav.className = 'bottom-nav';
    nav.setAttribute('aria-label', 'Mobile navigation');
    nav.innerHTML = `
      <a href="index.html">Home</a>
      <a href="discover.html">Discover</a>
      <button type="button" data-open-search>Search</button>
      <a href="memory.html">Memory</a>
      <button type="button" id="mobile-player-jump">Player</button>
    `;
    document.body.appendChild(nav);
    nav.querySelector('#mobile-player-jump')?.addEventListener('click', () => {
      document.querySelector('.player-dock')?.scrollIntoView({ behavior: 'smooth', block: 'end' });
      window.playerInstance?.toggleDrawer?.();
    });
  }

  ensureSearchOverlay() {
    if (document.getElementById('global-search-overlay')) return;
    const overlay = document.createElement('div');
    overlay.id = 'global-search-overlay';
    overlay.className = 'search-overlay';
    overlay.setAttribute('aria-hidden', 'true');
    overlay.innerHTML = `
      <div class="search-panel" role="dialog" aria-modal="true" aria-label="Universal music search">
        <button class="drawer-close search-close" type="button" data-close-search aria-label="Close search">x</button>
        <label class="search-label" for="global-search-input">Search a song, a mood, or a memory...</label>
        <div class="search-row">
          <input id="global-search-input" type="search" placeholder="rain, 2 AM padhai, Arijit, breakup, 2000s..." autocomplete="off">
          <button class="btn-primary" type="button" id="voice-search-btn">Voice</button>
        </div>
        <div class="search-tabs" role="tablist">
          <button class="active" type="button">Songs</button><button type="button">Playlists</button><button type="button">Artists</button><button type="button">Moods</button><button type="button">Worlds</button><button type="button">Memories</button>
        </div>
        <div class="search-results" id="global-search-results"></div>
      </div>
    `;
    document.body.appendChild(overlay);
    const input = overlay.querySelector('#global-search-input');
    input.addEventListener('input', () => this.renderSearch(input.value));
    overlay.querySelector('#voice-search-btn')?.addEventListener('click', () => this.startVoiceSearch(input));
    this.renderSearch('');
  }

  openSearch() {
    const overlay = document.getElementById('global-search-overlay');
    overlay?.classList.add('open');
    overlay?.setAttribute('aria-hidden', 'false');
    window.setTimeout(() => document.getElementById('global-search-input')?.focus(), 80);
  }

  closeSearch() {
    const overlay = document.getElementById('global-search-overlay');
    overlay?.classList.remove('open');
    overlay?.setAttribute('aria-hidden', 'true');
  }

  renderSearch(query) {
    const target = document.getElementById('global-search-results');
    if (!target) return;
    const normalized = query.trim().toLowerCase();
    const intent = this.resolveIntent(normalized);
    const mood = intent?.mood || this.currentMood || 'discover';
    const taxonomy = UNIVERSE_TAXONOMY[mood] || UNIVERSE_TAXONOMY.discover;
    const tracks = window.MOOD_RECOMMENDATION_PROFILES?.[mood]?.seeds || window.MOOD_RECOMMENDATION_PROFILES?.discover?.seeds || [];
    const memories = this.memories.filter((memory) => `${memory.note} ${memory.song} ${memory.mood}`.toLowerCase().includes(normalized));
    target.innerHTML = `
      <div class="intent-card">
        <span>Intent</span>
        <strong>${intent?.label || 'Discovery'}</strong>
        <p>${taxonomy.mood} mood - ${taxonomy.genres.join(', ')} - ${taxonomy.environment}</p>
        <button class="btn-primary" type="button" onclick="window.routerInstance?.navigateTo('${mood === 'home' ? 'index' : mood}.html')">Enter world</button>
      </div>
      ${tracks.map((track) => `
        <button class="search-result-row" type="button" onclick="window.playerInstance?.loadPlaylistForMood('${mood}'); window.playerInstance?.togglePlay();">
          <span><strong>${this.escape(track.title)}</strong><small>${this.escape(track.artist)} - ${this.escape(track.genre)}</small></span>
          <em>${mood}</em>
        </button>`).join('')}
      ${memories.map((memory) => `<article class="search-result-row"><span><strong>${this.escape(memory.song)}</strong><small>${this.escape(memory.note)}</small></span><em>Memory</em></article>`).join('')}
    `;
  }

  resolveIntent(query) {
    if (!query) return SEARCH_INTENTS.find((intent) => intent.mood === this.currentMood) || SEARCH_INTENTS[0];
    return SEARCH_INTENTS.find((intent) => intent.match.some((term) => query.includes(term)));
  }

  startVoiceSearch(input) {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      input.value = 'Voice search is not available in this browser';
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = 'en-IN';
    recognition.onresult = (event) => {
      input.value = event.results[0][0].transcript;
      this.renderSearch(input.value);
    };
    recognition.start();
  }

  ensureAssistant() {
    if (document.querySelector('.mood-assistant')) return;
    const assistant = document.createElement('div');
    assistant.className = 'mood-assistant';
    assistant.innerHTML = `
      <button type="button" data-open-search>Ask mood DJ</button>
      <button type="button" data-surprise-me>Surprise me</button>
      <button type="button" data-save-memory>Save memory</button>
    `;
    document.body.appendChild(assistant);
  }

  renderPageTools() {
    const main = document.getElementById('main-content');
    if (!main || main.dataset.universeTools === 'true') return;
    const mood = this.currentMood;
    if (mood === 'focus') this.injectFocusTools(main);
    if (mood === 'memory') this.renderMemoryVault(main);
    if (mood === 'profile') this.renderProfile(main);
    if (mood === 'settings') this.renderSettings(main);
    if (mood === 'search') this.renderSearchPage(main);
    if (!['memory', 'profile', 'settings', 'search'].includes(mood)) this.injectContextSections(main);
    main.dataset.universeTools = 'true';
  }

  injectContextSections(main) {
    const section = document.createElement('section');
    section.className = 'section-margin universe-context';
    const taxonomy = UNIVERSE_TAXONOMY[this.currentMood] || UNIVERSE_TAXONOMY.discover;
    section.innerHTML = `
      <div class="section-header">
        <div>
          <h2 class="section-title">World Context</h2>
          <p class="section-subtitle">Taxonomy-locked discovery keeps this page inside ${taxonomy.mood} music.</p>
        </div>
        <button class="btn-secondary" type="button" data-surprise-me>Give me something I haven't heard</button>
      </div>
      <div class="tool-grid">
        <article class="glass-card"><h3 class="card-title">Featured Playlist</h3><p class="card-desc">${taxonomy.genres.join(', ')} tuned for ${taxonomy.environment}. The verified Lofi playlist is isolated to Lofi only.</p></article>
        <article class="glass-card"><h3 class="card-title">Because You Listened</h3><p class="card-desc" id="because-copy">Start playback and this section adapts to the current track without leaving this mood.</p></article>
        <article class="glass-card"><h3 class="card-title">Hidden Gems</h3><p class="card-desc">${taxonomy.tags.join(', ')} discoveries ranked by time, history, popularity, and mood fit.</p></article>
      </div>
    `;
    main.appendChild(section);
  }

  injectFocusTools(main) {
    const section = document.createElement('section');
    section.className = 'section-margin focus-tools';
    section.innerHTML = `
      <div class="section-header"><div><h2 class="section-title">Focus Console</h2><p class="section-subtitle">Pomodoro, focus mode, ambient mix, and local session tracking.</p></div></div>
      <div class="tool-grid">
        <article class="glass-card"><h3 class="card-title">Pomodoro</h3><div class="timer-face" id="focus-timer">25:00</div><button class="btn-primary" type="button" data-focus-toggle>Start / Pause</button></article>
        ${this.ambientMixerMarkup()}
      </div>
    `;
    main.appendChild(section);
    this.updateTimerFace();
  }

  renderMemoryVault(main) {
    const section = document.createElement('section');
    section.className = 'section-margin';
    section.innerHTML = `
      <div class="section-header"><div><h2 class="section-title">Private Memory Vault</h2><p class="section-subtitle">Saved songs, notes, worlds, and timestamps stay in this browser.</p></div></div>
      <div class="cards-grid" id="memory-grid">${this.memoryCards()}</div>
    `;
    main.appendChild(section);
  }

  renderProfile(main) {
    const section = document.createElement('section');
    section.className = 'section-margin';
    section.innerHTML = `
      <div class="section-header"><div><h2 class="section-title">Listening Journey</h2><p class="section-subtitle">Anonymous local taste fingerprint and world history.</p></div></div>
      <div class="tool-grid">
        <article class="glass-card"><h3 class="card-title">Taste Fingerprint</h3><div id="taste-fingerprint"></div></article>
        <article class="glass-card"><h3 class="card-title">Stats</h3><p class="card-desc">${this.profile.minutes || 0} minutes tracked - ${this.memories.length} memories - ${Object.keys(this.profile.worldVisits || {}).length} worlds explored.</p></article>
        <article class="glass-card"><h3 class="card-title">Unlocks</h3><p class="card-desc">${this.unlockedWorlds().join(', ') || 'Explore more worlds to reveal visual experiences.'}</p></article>
      </div>
    `;
    main.appendChild(section);
    this.updateTasteFingerprint();
  }

  renderSettings(main) {
    const section = document.createElement('section');
    section.className = 'section-margin';
    section.innerHTML = `
      <div class="section-header"><div><h2 class="section-title">Settings</h2><p class="section-subtitle">API setup states, weather permission, reduced motion, and ambient mix.</p></div></div>
      <div class="tool-grid">
        <article class="glass-card"><h3 class="card-title">API Status</h3><p class="card-desc">YouTube Data API key: ${localStorage.getItem('nostalgia-youtube-api-key') ? 'configured' : 'not configured'}. Spotify token endpoint: ${localStorage.getItem('nostalgia-spotify-token-endpoint') ? 'configured' : 'not configured'}.</p></article>
        <article class="glass-card"><h3 class="card-title">Weather Mode</h3><p class="card-desc">Optional. Uses browser geolocation only after permission, and never stores exact location.</p><button class="btn-secondary" type="button" onclick="window.universeInstance?.requestWeather()">Enable weather mood</button></article>
        ${this.ambientMixerMarkup()}
      </div>
    `;
    main.appendChild(section);
  }

  renderSearchPage(main) {
    const section = document.createElement('section');
    section.className = 'section-margin';
    section.innerHTML = `
      <div class="section-header"><div><h2 class="section-title">Universal Search</h2><p class="section-subtitle">Search songs, artists, moods, playlists, memories, and natural language intent.</p></div></div>
      <button class="btn-primary" type="button" data-open-search>Open full-screen search</button>
    `;
    main.appendChild(section);
    this.openSearch();
  }

  ambientMixerMarkup() {
    const layers = ['rain', 'wind', 'coffee', 'keyboard', 'city', 'ocean'];
    return `<article class="glass-card"><h3 class="card-title">Ambient Mixer</h3><div class="mixer-list">${layers.map((layer) => `<label><span>${layer}</span><input type="range" min="0" max="100" value="${this.ambient[layer] || 0}" data-ambient="${layer}"></label>`).join('')}</div></article>`;
  }

  toggleFocusTimer() {
    if (this.timer.running) {
      clearInterval(this.timer.interval);
      this.timer.running = false;
      return;
    }
    this.timer.running = true;
    this.timer.interval = setInterval(() => {
      this.timer.remaining = Math.max(0, this.timer.remaining - 1);
      this.updateTimerFace();
      if (this.timer.remaining === 0) this.toggleFocusTimer();
    }, 1000);
  }

  updateTimerFace() {
    const face = document.getElementById('focus-timer');
    if (!face) return;
    const minutes = Math.floor(this.timer.remaining / 60);
    const seconds = this.timer.remaining % 60;
    face.textContent = `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
  }

  saveCurrentMemory() {
    const note = prompt('What does this song remind you of?');
    if (!note) return;
    const track = this.currentTrack || window.playerInstance?.playlistQueue?.[window.playerInstance.currentIndex] || { title: 'Unknown song', artist: 'Unknown artist' };
    this.memories = [{ id: crypto.randomUUID?.() || String(Date.now()), note, song: track.title, artist: track.artist, mood: this.currentMood, date: new Date().toLocaleString() }, ...this.memories].slice(0, 50);
    localStorage.setItem('nostalgia-memories', JSON.stringify(this.memories));
    this.refresh(this.currentMood);
  }

  memoryCards() {
    if (!this.memories.length) return '<article class="glass-card"><h3 class="card-title">No memories yet</h3><p class="card-desc">Play a song, then use Save memory to attach a private note.</p></article>';
    return this.memories.map((memory) => `<article class="glass-card memory-card"><span class="card-badge">${this.escape(memory.mood)}</span><h3 class="card-title">${this.escape(memory.song)}</h3><p class="card-desc">${this.escape(memory.note)}</p><div class="card-footer"><span>${this.escape(memory.artist)}</span><span>${this.escape(memory.date)}</span></div></article>`).join('');
  }

  surpriseMe() {
    const profile = window.MOOD_RECOMMENDATION_PROFILES?.[this.currentMood] || window.MOOD_RECOMMENDATION_PROFILES?.discover;
    const heard = new Set((window.musicApiInstance?.history || []).map((track) => track.title));
    const candidate = (profile?.seeds || []).find((track) => !heard.has(track.title)) || profile?.seeds?.[0];
    if (candidate) {
      window.playerInstance?.loadPlaylistForMood(this.currentMood);
      window.playerInstance?.togglePlay();
      alert(`Try ${candidate.title} by ${candidate.artist}. It fits ${this.currentMood} without category drift.`);
    }
  }

  updateBecauseYouListened() {
    const label = document.getElementById('recommendation-copy');
    if (label && this.currentTrack) {
      label.textContent = `Because you listened to ${this.currentTrack.title}, this world is staying inside ${this.currentMood} recommendations.`;
    }
    const context = document.getElementById('because-copy');
    if (context && this.currentTrack) {
      context.textContent = `Because you listened to ${this.currentTrack.title}, try adjacent ${this.currentMood} picks ranked by history, time of day, and mood fit.`;
    }
  }

  applyTimeAndWeatherState() {
    const hour = new Date().getHours();
    const phase = hour < 6 ? 'late-night' : hour < 12 ? 'morning' : hour < 18 ? 'day' : hour < 21 ? 'evening' : 'night';
    document.body.dataset.timePhase = phase;
  }

  requestWeather() {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(() => {
      document.body.dataset.weatherMode = 'permission-granted';
      alert('Weather permission granted. Connect a weather endpoint in production to drive rain, fog, clear night, and thunder states.');
    });
  }

  recordWorldVisit(mood) {
    if (!mood) return;
    this.profile.worldVisits[mood] = (this.profile.worldVisits[mood] || 0) + 1;
    localStorage.setItem('nostalgia-profile', JSON.stringify(this.profile));
  }

  bumpCategory(category) {
    if (!category) return;
    this.profile.worldVisits[category] = (this.profile.worldVisits[category] || 0) + 2;
    localStorage.setItem('nostalgia-profile', JSON.stringify(this.profile));
  }

  updateTasteFingerprint() {
    const root = document.getElementById('taste-fingerprint');
    if (!root) return;
    const entries = Object.entries(this.profile.worldVisits || {}).sort((a, b) => b[1] - a[1]).slice(0, 6);
    const total = entries.reduce((sum, [, value]) => sum + value, 0) || 1;
    root.innerHTML = entries.map(([mood, value]) => `<div class="fingerprint-row"><span>${mood}</span><i style="width:${Math.round((value / total) * 100)}%"></i><b>${Math.round((value / total) * 100)}%</b></div>`).join('') || '<p class="card-desc">Explore worlds to build your taste fingerprint.</p>';
  }

  unlockedWorlds() {
    const visits = this.profile.worldVisits || {};
    const unlocks = [];
    if ((visits.rain || 0) >= 3) unlocks.push('Storm window');
    if ((visits.retro || 0) >= 3) unlocks.push('Mystery cassette');
    if ((visits.lofi || 0) >= 3) unlocks.push('Late-night desk mode');
    return unlocks;
  }

  load(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem(key) || 'null') || fallback;
    } catch {
      return fallback;
    }
  }

  escape(value) {
    return String(value || '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  }
}

window.UNIVERSE_TAXONOMY = UNIVERSE_TAXONOMY;
window.NostalgiaUniverse = NostalgiaUniverse;
