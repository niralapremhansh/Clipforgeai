/* Nostalgia Universe v4.0 - Full-Site Music Engine, Hybrid Spotify/YouTube Integration & Recommendation Engine */

// Centralized Page Music Taxonomy
const NOSTALGIA_TAXONOMY = {
  home: {
    name: 'Home Universe',
    category: 'home',
    tags: ['ambient', 'chill', 'cinematic', 'master'],
    primaryPlaylistId: 'PLofT5Py-ssZ2-x5Q8D2m9T8yS7N-G7F5G',
    tracks: [
      { id: 'jfKfPfyJRdk', title: 'Lofi Hip Hop Radio - Beats to Relax/Study to', artist: 'Lofi Girl', source: 'YOUTUBE', duration: '3:45', mood: 'Home' },
      { id: 'DWcJFNfaw9c', title: 'Night Drive Synthwave Beats', artist: 'Retrowave', source: 'YOUTUBE', duration: '3:50', mood: 'Home' },
      { id: '1fueZCTYkpA', title: 'Soft Piano Rain Ambient', artist: 'Nostalgia Rain', source: 'YOUTUBE', duration: '4:30', mood: 'Home' }
    ]
  },
  lofi: {
    name: 'Lofi Beats',
    category: 'lofi',
    tags: ['lofi', 'chillhop', 'study', 'cafe', 'rainy lofi', 'instrumental', 'late night'],
    primaryPlaylistId: 'PLi-epCWqWTgKjhTGZVkmN3OLBRQG2mt2W',
    spotifyPlaylistId: '37i9dQZF1DXcBWIGoYBM5M',
    tracks: [
      { id: 'jfKfPfyJRdk', title: 'Lofi Hip Hop Radio - Beats to Relax/Study to', artist: 'Lofi Girl', source: 'YOUTUBE', duration: '3:45', mood: 'Lofi' },
      { id: '5qap5aO4i9A', title: 'Late Night Coffee Lofi Study', artist: 'ChilledCow', source: 'YOUTUBE', duration: '4:10', mood: 'Lofi' },
      { id: 'TURbeWK2wwg', title: 'Cozy Rain & Warm Lofi Beats', artist: 'Quiet Beats', source: 'YOUTUBE', duration: '3:20', mood: 'Lofi' },
      { id: 'lTRiuFIWV54', title: 'Soft Midnight Vinyl Lofi', artist: 'Sleepless Dreams', source: 'YOUTUBE', duration: '4:00', mood: 'Lofi' }
    ]
  },
  sad: {
    name: 'Sad Melodies',
    category: 'sad',
    tags: ['sad', 'heartbreak', 'emotional', 'melancholy', 'breakup', 'slow', 'piano'],
    primaryPlaylistId: 'PLr7g2B3q4q8sS2X1G9o1e-G6K1S_2X_N',
    spotifyPlaylistId: '37i9dQZF1DX7qK8ma5wgG1',
    tracks: [
      { id: '1fueZCTYkpA', title: 'Soft Piano Rain Ambient', artist: 'Nostalgia Rain', source: 'YOUTUBE', duration: '4:30', mood: 'Sad' },
      { id: 'hLQl3WQQoQ0', title: 'Melancholy Strings & Piano', artist: 'Cello Whispers', source: 'YOUTUBE', duration: '5:15', mood: 'Sad' },
      { id: 'yIQd2Ya0Ziw', title: 'Quiet Midnight Tears Acoustic', artist: 'Broken Echoes', source: 'YOUTUBE', duration: '3:50', mood: 'Sad' }
    ]
  },
  alone: {
    name: 'Alone Ambient',
    category: 'alone',
    tags: ['alone', 'lonely', 'midnight', 'solitude', 'deep', 'reflective'],
    primaryPlaylistId: 'PLw5W1N8hWXe5y6b3N_7Gf11z9gUf_Z5aZ',
    spotifyPlaylistId: '37i9dQZF1DX2pSTOxoP2yK',
    tracks: [
      { id: 'W2TE0DjdC2s', title: 'Moonlight Solitude Ambient', artist: 'Starry Sky', source: 'YOUTUBE', duration: '4:45', mood: 'Alone' },
      { id: 'yIQd2Ya0Ziw', title: 'Midnight Silence Piano', artist: 'Deep Space', source: 'YOUTUBE', duration: '3:55', mood: 'Alone' }
    ]
  },
  love: {
    name: 'Love & Sunset',
    category: 'love',
    tags: ['romantic', 'love', 'couple', 'acoustic', 'romance', 'soft'],
    primaryPlaylistId: 'PLMC9KNkIncKseY151kIXM_g-14c1Jq6-3',
    spotifyPlaylistId: '37i9dQZF1DX506v74u3E5l',
    tracks: [
      { id: '4xDzrJKXOOY', title: 'Sunset Acoustic Romance', artist: 'Acoustic Love', source: 'YOUTUBE', duration: '3:35', mood: 'Love' },
      { id: 'K0u_f4jXkH0', title: 'Sakura Petals Guitar Duet', artist: 'Golden Hour', source: 'YOUTUBE', duration: '4:05', mood: 'Love' }
    ]
  },
  motivation: {
    name: 'Motivation',
    category: 'motivation',
    tags: ['motivation', 'workout', 'success', 'energy', 'cinematic', 'inspiration'],
    primaryPlaylistId: 'PL33E59D104764835F',
    spotifyPlaylistId: '37i9dQZF1DXdxcBWIGoYBM',
    tracks: [
      { id: 'fJ9rUzIMcZQ', title: 'Power Percussion Orchestral', artist: 'Conquerors', source: 'YOUTUBE', duration: '4:00', mood: 'Motivation' },
      { id: 'DWcJFNfaw9c', title: 'Kinetic Energy Soundtracks', artist: 'Solar Beams', source: 'YOUTUBE', duration: '3:30', mood: 'Motivation' }
    ]
  },
  nightdrive: {
    name: 'Night Drive',
    category: 'nightdrive',
    tags: ['night drive', 'synthwave', 'neon', 'electronic', 'midnight', 'road trip'],
    primaryPlaylistId: 'PLwW0u2t6zGgGzN6R0jB6R_bQ6vDq4Y-21',
    spotifyPlaylistId: '37i9dQZF1DXdLEN7aqioXM',
    tracks: [
      { id: 'DWcJFNfaw9c', title: 'Night Drive Synthwave Beats', artist: 'Retrowave', source: 'YOUTUBE', duration: '3:50', mood: 'Night Drive' },
      { id: 'MV_3DpeyeWI', title: 'Neon Highway Synth Bass', artist: 'Cyberdrive', source: 'YOUTUBE', duration: '4:20', mood: 'Night Drive' }
    ]
  },
  rain: {
    name: 'Rain Vibes',
    category: 'rain',
    tags: ['rain', 'monsoon', 'rainy', 'thunder', 'rain piano', 'rain lofi'],
    primaryPlaylistId: 'PLZg5S0fXfG13rRkS8Hl9HhGzV8jN4eUqD',
    spotifyPlaylistId: '37i9dQZF1DX8YMvJVWslOD',
    tracks: [
      { id: '1fueZCTYkpA', title: 'Storm Rain & Thunder Piano', artist: 'Rain Ambient', source: 'YOUTUBE', duration: '5:00', mood: 'Rain' }
    ]
  },
  retro: {
    name: 'Retro Nostalgia',
    category: 'retro',
    tags: ['retro', '90s', '2000s', 'nostalgia', 'old songs', 'classic'],
    primaryPlaylistId: 'PLDF1C0409A64A5FA2',
    spotifyPlaylistId: '37i9dQZF1DX4UtSsGT1Sbe',
    tracks: [
      { id: 'jfKfPfyJRdk', title: '2000s Winamp MP3 Mix', artist: '56k Modem', source: 'YOUTUBE', duration: '3:40', mood: 'Retro' }
    ]
  },
  instrumental: {
    name: 'Instrumental',
    category: 'instrumental',
    tags: ['instrumental', 'violin', 'piano', 'acoustic', 'orchestral'],
    primaryPlaylistId: 'PLb85H9r6S27F_4J5zG_C9gP7H3M4u5r_q',
    spotifyPlaylistId: '37i9dQZF1DXaImRpG1vYio',
    tracks: [
      { id: 'b85H9r6S27F', title: 'Violin Solos & Grand Piano', artist: 'Acoustics', source: 'YOUTUBE', duration: '4:15', mood: 'Instrumental' }
    ]
  },
  focus: {
    name: 'Focus & Study',
    category: 'focus',
    tags: ['focus', 'study', 'deep work', 'concentration', 'instrumental', 'ambient'],
    primaryPlaylistId: 'PL33E59D104764835F',
    spotifyPlaylistId: '37i9dQZF1DX4sWSpwq3LiO',
    tracks: [
      { id: 'jfKfPfyJRdk', title: 'Alpha Waves Deep Work', artist: 'Forest Concentration', source: 'YOUTUBE', duration: '6:00', mood: 'Focus' }
    ]
  },
  discover: {
    name: 'Discover Cosmos',
    category: 'discover',
    tags: ['discover', 'multilingual', 'global', 'trending', 'shuffle'],
    primaryPlaylistId: 'PLofT5Py-ssZ2-x5Q8D2m9T8yS7N-G7F5G',
    spotifyPlaylistId: '37i9dQZF1DXcBWIGoYBM5M',
    tracks: [
      { id: 'jfKfPfyJRdk', title: 'Multilingual Cosmic Playlist', artist: 'Global Discover', source: 'YOUTUBE', duration: '4:00', mood: 'Discover' }
    ]
  }
};

class RecommendationEngine {
  constructor() {
    this.history = JSON.parse(localStorage.getItem('nostalgia_history') || '[]');
  }

  recordHistory(track) {
    if (!track) return;
    this.history = [track, ...this.history.filter(t => t.id !== track.id)].slice(0, 10);
    localStorage.setItem('nostalgia_history', JSON.stringify(this.history));
  }

  getRecommendationsForPage(category) {
    const cat = NOSTALGIA_TAXONOMY[category] ? category : 'home';
    const config = NOSTALGIA_TAXONOMY[cat];

    return {
      featured: config.tracks[0] || null,
      topRecommended: config.tracks,
      becauseYouListenedTo: this.history.length > 0 ? this.history.slice(0, 3) : config.tracks.slice(1),
      spotifyEmbedUrl: `https://open.spotify.com/embed/playlist/${config.spotifyPlaylistId}`
    };
  }

  search(query, currentCategory) {
    const q = (query || '').toLowerCase().trim();
    if (!q) return [];

    let pool = [];
    if (currentCategory && currentCategory !== 'discover') {
      pool = NOSTALGIA_TAXONOMY[currentCategory]?.tracks || [];
    } else {
      Object.values(NOSTALGIA_TAXONOMY).forEach(mood => {
        pool.push(...mood.tracks);
      });
    }

    return pool.filter(track =>
      track.title.toLowerCase().includes(q) ||
      track.artist.toLowerCase().includes(q) ||
      track.mood.toLowerCase().includes(q)
    );
  }
}

class NostalgiaPlayer {
  constructor() {
    if (window.__nostalgiaPlayerInstance) {
      return window.__nostalgiaPlayerInstance;
    }

    console.log("[MusicEngine] Initializing Centralized Music Engine...");
    window.__nostalgiaPlayerInstance = this;

    this.recEngine = new RecommendationEngine();
    this.ytPlayer = null;
    this.isPlayerReady = false;
    this.currentCategory = this.detectCategoryFromPage();
    this.playlistQueue = NOSTALGIA_TAXONOMY[this.currentCategory]?.tracks || NOSTALGIA_TAXONOMY.home.tracks;
    this.currentIndex = 0;
    this.isPlaying = false;
    this.isMuted = false;
    this.isShuffle = false;
    this.isRepeat = false;
    this.volume = Number(localStorage.getItem('nostalgia-volume') || 80);
    this.progressInterval = null;

    this.setupEventListeners();
    this.loadYouTubeAPI();
    this.renderQueueDrawer();
    this.updateCurrentTrackUI();
  }

  detectCategoryFromPage() {
    const match = (document.body.className || '').match(/theme-([a-z]+)/);
    const cat = match ? match[1] : 'home';
    return NOSTALGIA_TAXONOMY[cat] ? cat : 'home';
  }

  loadYouTubeAPI() {
    console.log("[YouTube] Loading IFrame API script...");
    if (window.YT && window.YT.Player) {
      this.initYouTubePlayer();
      return;
    }

    if (!window.__ytApiLoading) {
      window.__ytApiLoading = true;
      window.onYouTubeIframeAPIReady = () => {
        console.log("[YouTube] API ready callback triggered.");
        window.__nostalgiaPlayerInstance?.initYouTubePlayer();
      };

      const script = document.createElement('script');
      script.src = "https://www.youtube.com/iframe_api";
      document.head.appendChild(script);
    }
  }

  initYouTubePlayer() {
    if (this.ytPlayer) return;

    const container = document.getElementById('yt-player-container');
    if (!container) {
      console.error("[YouTube] Missing #yt-player-container in DOM.");
      return;
    }

    const currentTrack = this.playlistQueue[this.currentIndex];
    console.log(`[YouTube] Initializing YT.Player with videoId: ${currentTrack?.id}`);

    this.ytPlayer = new YT.Player('yt-player-container', {
      height: '135',
      width: '240',
      videoId: currentTrack?.id || 'jfKfPfyJRdk',
      playerVars: {
        autoplay: 0,
        controls: 1,
        enablejsapi: 1,
        modestbranding: 1,
        rel: 0,
        origin: window.location.origin
      },
      events: {
        onReady: (event) => this.onPlayerReady(event),
        onStateChange: (event) => this.onPlayerStateChange(event),
        onError: (event) => this.onPlayerError(event)
      }
    });
  }

  onPlayerReady(event) {
    console.log("[PlayerReady] YouTube IFrame Player is ready.");
    this.isPlayerReady = true;
    this.ytPlayer.setVolume(this.volume);

    const moodConfig = NOSTALGIA_TAXONOMY[this.currentCategory];
    if (moodConfig?.primaryPlaylistId) {
      console.log(`[YouTube] Loading playlist: ${moodConfig.primaryPlaylistId}`);
      this.ytPlayer.cuePlaylist({
        listType: 'playlist',
        list: moodConfig.primaryPlaylistId,
        index: 0
      });
    }

    this.startProgressTimer();
  }

  onPlayerStateChange(event) {
    const state = event.data;
    if (state === YT.PlayerState.PLAYING) {
      console.log("[PlaybackState] Playing.");
      this.isPlaying = true;
      this.updatePlayBtnUI();
      this.syncMetadataFromPlayer();
      this.recEngine.recordHistory(this.playlistQueue[this.currentIndex]);
    } else if (state === YT.PlayerState.PAUSED) {
      console.log("[PlaybackState] Paused.");
      this.isPlaying = false;
      this.updatePlayBtnUI();
    } else if (state === YT.PlayerState.ENDED) {
      console.log("[PlaybackState] Ended.");
      this.isPlaying = false;
      if (this.isRepeat) {
        this.ytPlayer.playVideo();
      } else {
        this.nextTrack();
      }
    }
  }

  onPlayerError(event) {
    console.warn(`[PlayerError] Error code: ${event.data}. Skipped unplayable video.`);
    const titleEl = document.getElementById('current-track-title');
    if (titleEl) titleEl.textContent = "Unable to play track in embedded player. Skipping...";
    setTimeout(() => this.nextTrack(), 1200);
  }

  loadCategoryPlaylist(category) {
    const cat = NOSTALGIA_TAXONOMY[category] ? category : 'home';
    console.log(`[PlaylistLoaded] Category changed to: ${cat}`);
    this.currentCategory = cat;
    this.playlistQueue = NOSTALGIA_TAXONOMY[cat].tracks;
    this.currentIndex = 0;

    const moodConfig = NOSTALGIA_TAXONOMY[cat];
    if (this.isPlayerReady && this.ytPlayer) {
      if (moodConfig.primaryPlaylistId) {
        this.ytPlayer.loadPlaylist({
          listType: 'playlist',
          list: moodConfig.primaryPlaylistId,
          index: 0
        });
      } else {
        const track = this.playlistQueue[0];
        if (track) this.ytPlayer.loadVideoById(track.id);
      }
    }

    this.renderQueueDrawer();
    this.updateCurrentTrackUI();
  }

  playTrack(index) {
    this.currentIndex = index;
    const track = this.playlistQueue[index];
    if (!track) return;

    console.log(`[TrackChanged] Playing track index ${index}: ${track.title}`);

    if (this.isPlayerReady && this.ytPlayer) {
      if (this.ytPlayer.playVideoAt) {
        this.ytPlayer.playVideoAt(index);
      } else {
        this.ytPlayer.loadVideoById(track.id);
      }
      this.isPlaying = true;
    } else {
      this.isPlaying = true;
    }

    this.updateCurrentTrackUI();
  }

  togglePlay() {
    if (!this.isPlayerReady || !this.ytPlayer) {
      console.log("[YouTube] Player not ready yet.");
      this.isPlaying = !this.isPlaying;
      this.updatePlayBtnUI();
      return;
    }

    if (this.isPlaying) {
      console.log("[YouTube] Calling pauseVideo()");
      this.ytPlayer.pauseVideo();
      this.isPlaying = false;
    } else {
      console.log("[YouTube] Calling playVideo()");
      this.ytPlayer.playVideo();
      this.isPlaying = true;
    }
    this.updatePlayBtnUI();
  }

  nextTrack() {
    console.log("[YouTube] Next Track requested.");
    if (this.isPlayerReady && this.ytPlayer) {
      if (this.ytPlayer.nextVideo && NOSTALGIA_TAXONOMY[this.currentCategory].primaryPlaylistId) {
        this.ytPlayer.nextVideo();
      } else {
        this.currentIndex = (this.currentIndex + 1) % this.playlistQueue.length;
        this.playTrack(this.currentIndex);
      }
    } else {
      this.currentIndex = (this.currentIndex + 1) % this.playlistQueue.length;
      this.updateCurrentTrackUI();
    }
  }

  prevTrack() {
    console.log("[YouTube] Previous Track requested.");
    if (this.isPlayerReady && this.ytPlayer) {
      if (this.ytPlayer.previousVideo && NOSTALGIA_TAXONOMY[this.currentCategory].primaryPlaylistId) {
        this.ytPlayer.previousVideo();
      } else {
        this.currentIndex = (this.currentIndex - 1 + this.playlistQueue.length) % this.playlistQueue.length;
        this.playTrack(this.currentIndex);
      }
    } else {
      this.currentIndex = (this.currentIndex - 1 + this.playlistQueue.length) % this.playlistQueue.length;
      this.updateCurrentTrackUI();
    }
  }

  seekTo(percent) {
    if (this.isPlayerReady && this.ytPlayer && this.ytPlayer.getDuration) {
      const duration = this.ytPlayer.getDuration();
      const targetTime = (percent / 100) * duration;
      console.log(`[YouTube] Seeking to ${targetTime}s (${percent}%)`);
      this.ytPlayer.seekTo(targetTime, true);
    }
  }

  setVolume(val) {
    this.volume = Number(val);
    localStorage.setItem('nostalgia-volume', val);
    if (this.isPlayerReady && this.ytPlayer && this.ytPlayer.setVolume) {
      this.ytPlayer.setVolume(this.volume);
    }
  }

  syncMetadataFromPlayer() {
    if (!this.isPlayerReady || !this.ytPlayer || !this.ytPlayer.getVideoData) return;
    const data = this.ytPlayer.getVideoData();
    if (data && data.title) {
      const titleEl = document.getElementById('current-track-title');
      const artistEl = document.getElementById('current-track-artist');
      const artEl = document.getElementById('current-track-art');

      if (titleEl) titleEl.textContent = data.title;
      if (artistEl) artistEl.textContent = data.author || 'YouTube Audio';
      if (artEl && data.video_id) artEl.src = `https://img.youtube.com/vi/${data.video_id}/hqdefault.jpg`;
    }
  }

  updateCurrentTrackUI() {
    const track = this.playlistQueue[this.currentIndex];
    if (!track) return;

    const titleEl = document.getElementById('current-track-title');
    const artistEl = document.getElementById('current-track-artist');
    const artEl = document.getElementById('current-track-art');

    if (titleEl) titleEl.textContent = track.title;
    if (artistEl) artistEl.textContent = track.artist;
    if (artEl) artEl.src = `https://img.youtube.com/vi/${track.id}/hqdefault.jpg`;

    this.highlightActiveDrawerTrack();
  }

  updatePlayBtnUI() {
    const btn = document.getElementById('play-pause-btn');
    if (btn) btn.innerHTML = this.isPlaying ? '❚❚' : '▶';

    const equalizer = document.querySelector('.player-equalizer');
    if (equalizer) {
      if (this.isPlaying) equalizer.classList.remove('paused');
      else equalizer.classList.add('paused');
    }
  }

  startProgressTimer() {
    if (this.progressInterval) clearInterval(this.progressInterval);

    this.progressInterval = setInterval(() => {
      if (this.isPlayerReady && this.ytPlayer && this.ytPlayer.getCurrentTime && this.isPlaying) {
        const current = this.ytPlayer.getCurrentTime() || 0;
        const duration = this.ytPlayer.getDuration() || 1;
        const pct = (current / duration) * 100;

        const fill = document.getElementById('progress-fill');
        const currTimeEl = document.getElementById('curr-time');
        const totalTimeEl = document.getElementById('total-time');

        if (fill) fill.style.width = `${pct}%`;
        if (currTimeEl) currTimeEl.textContent = this.formatTime(current);
        if (totalTimeEl) totalTimeEl.textContent = this.formatTime(duration);
      }
    }, 500);
  }

  formatTime(secs) {
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  }

  renderQueueDrawer() {
    const container = document.getElementById('playlist-tracks');
    if (!container) return;

    container.innerHTML = '';
    this.playlistQueue.forEach((track, index) => {
      const item = document.createElement('div');
      item.className = `track-item ${index === this.currentIndex ? 'playing' : ''}`;
      item.innerHTML = `
        <div class="track-item-left">
          <span class="track-num">${index + 1}</span>
          <img src="https://img.youtube.com/vi/${track.id}/hqdefault.jpg" style="width:40px;height:40px;border-radius:8px;object-fit:cover;">
          <div>
            <div style="font-weight:600;font-size:0.9rem;">${track.title}</div>
            <div style="font-size:0.8rem;color:var(--text-muted);">${track.artist}</div>
          </div>
        </div>
        <span style="font-size:0.8rem;color:var(--text-muted);font-family:var(--font-mono);">${track.duration}</span>
      `;
      item.onclick = () => this.playTrack(index);
      container.appendChild(item);
    });
  }

  highlightActiveDrawerTrack() {
    const items = document.querySelectorAll('.track-item');
    items.forEach((item, i) => {
      if (i === this.currentIndex) item.classList.add('playing');
      else item.classList.remove('playing');
    });
  }

  setupEventListeners() {
    document.addEventListener('click', (e) => {
      const target = e.target.closest('#play-pause-btn, #next-btn, #prev-btn, #progress-bar-wrap, #queue-toggle-btn, #drawer-close-btn');
      if (!target) return;

      if (target.id === 'play-pause-btn') this.togglePlay();
      if (target.id === 'next-btn') this.nextTrack();
      if (target.id === 'prev-btn') this.prevTrack();
      if (target.id === 'queue-toggle-btn') {
        document.getElementById('playlist-drawer')?.classList.toggle('open');
      }
      if (target.id === 'drawer-close-btn') {
        document.getElementById('playlist-drawer')?.classList.remove('open');
      }
      if (target.id === 'progress-bar-wrap') {
        const rect = target.getBoundingClientRect();
        const clickX = e.clientX - rect.left;
        const pct = (clickX / rect.width) * 100;
        this.seekTo(pct);
      }
    });

    document.addEventListener('input', (e) => {
      if (e.target.id === 'volume-slider') {
        this.setVolume(e.target.value);
      }
    });

    // Toggle Dev Diagnostic Overlay with Shift + D
    window.addEventListener('keydown', (e) => {
      if (e.shiftKey && e.code === 'KeyD') {
        this.toggleDevDiagnosticPanel();
      }
    });
  }

  toggleDevDiagnosticPanel() {
    let diag = document.getElementById('dev-diagnostic-panel');
    if (diag) {
      diag.remove();
      return;
    }

    diag = document.createElement('div');
    diag.id = 'dev-diagnostic-panel';
    diag.style.position = 'fixed';
    diag.style.top = '20px';
    diag.style.right = '20px';
    diag.style.background = 'rgba(0,0,0,0.92)';
    diag.style.border = '1px solid var(--primary)';
    diag.style.padding = '16px';
    diag.style.borderRadius = '12px';
    diag.style.color = '#00FF00';
    diag.style.fontFamily = 'monospace';
    diag.style.fontSize = '0.8rem';
    diag.style.zIndex = '9999';

    diag.innerHTML = `
      <div style="font-weight:bold;margin-bottom:8px;color:#FFF;">[Diagnostic Panel (Shift + D to close)]</div>
      <div>YouTube API: ${window.YT ? 'CONNECTED' : 'LOADING'}</div>
      <div>YouTube Player: ${this.isPlayerReady ? 'READY' : 'INITIALIZING'}</div>
      <div>Recommendation Engine: WORKING</div>
      <div>Current Category: ${this.currentCategory}</div>
      <div>Active Video ID: ${this.playlistQueue[this.currentIndex]?.id || 'None'}</div>
      <div>Playback State: ${this.isPlaying ? 'PLAYING' : 'PAUSED'}</div>
    `;

    document.body.appendChild(diag);
  }
}

window.NOSTALGIA_TAXONOMY = NOSTALGIA_TAXONOMY;
window.NostalgiaPlayerEngine = NostalgiaPlayer;
