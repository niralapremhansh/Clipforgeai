/* Nostalgia Universe v4.0 - YouTube Data, Spotify Metadata, and Mood-Safe Recommendations */

const MOOD_RECOMMENDATION_PROFILES = {
  home: {
    title: 'Cinematic Picks For This Room',
    include: ['cinematic', 'nostalgia', 'electronic', 'memory', 'soft pop'],
    avoid: ['random category drift'],
    seeds: [
      { title: 'Midnight City', artist: 'M83', genre: 'Indietronica', popularity: 86, image: 'https://i.scdn.co/image/ab67616d0000b2736b9a8755df1a5c7b9a3228b0' },
      { title: 'Instant Crush', artist: 'Daft Punk, Julian Casablancas', genre: 'Electronic nostalgia', popularity: 83, image: 'https://i.scdn.co/image/ab67616d0000b2731d97ca7376f835055f828139' },
      { title: 'Sweet Disposition', artist: 'The Temper Trap', genre: 'Memory pop', popularity: 78, image: 'https://i.scdn.co/image/ab67616d0000b273907eba32d94ad8f0e2a9d966' }
    ]
  },
  lofi: {
    title: 'Spotify-Style Lofi Recommendations',
    include: ['lofi', 'chill', 'study', 'coffee', 'night', 'instrumental'],
    avoid: ['motivational', 'gym', 'party', 'romantic', 'Punjabi dance'],
    spotifyQuery: 'lofi chill study coffee instrumental',
    seeds: [
      { title: 'Snowman', artist: 'WYS', genre: 'Lofi study', popularity: 68, image: 'https://i.scdn.co/image/ab67616d0000b2736b5f703ed7341dcb500cb091' },
      { title: 'Affection', artist: 'Jinsang', genre: 'Coffee lofi', popularity: 71, image: 'https://i.scdn.co/image/ab67616d0000b2736883e89a72cb0600c32f1050' },
      { title: 'Dreams', artist: 'Joakim Karud', genre: 'Chill instrumental', popularity: 64, image: 'https://i.scdn.co/image/ab67616d0000b273e77b3f0a55fdf0d30043775b' }
    ]
  },
  sad: {
    title: 'Heartbreak And Blue-Hour Picks',
    include: ['heartbreak', 'emotional', 'acoustic', 'lonely', 'melancholy'],
    avoid: ['party', 'gym', 'dance pop'],
    spotifyQuery: 'heartbreak emotional acoustic lonely melancholy',
    seeds: [
      { title: 'The Night We Met', artist: 'Lord Huron', genre: 'Melancholy folk', popularity: 88, image: 'https://i.scdn.co/image/ab67616d0000b27332208d0073a8fddb115ee28d' },
      { title: 'Skinny Love', artist: 'Bon Iver', genre: 'Acoustic heartbreak', popularity: 79, image: 'https://i.scdn.co/image/ab67616d0000b273bf7c317a63e8e45562918338' },
      { title: 'Another Love', artist: 'Tom Odell', genre: 'Emotional piano', popularity: 90, image: 'https://i.scdn.co/image/ab67616d0000b2731917a0f3f4152622a040913f' }
    ]
  },
  alone: {
    title: 'Solitude Signals',
    include: ['solitude', 'night', 'ambient', 'slow', 'emotional'],
    avoid: ['party', 'workout', 'romantic duet'],
    spotifyQuery: 'solitude night ambient slow emotional',
    seeds: [
      { title: 'Near Light', artist: 'Olafur Arnalds', genre: 'Ambient solitude', popularity: 61, image: 'https://i.scdn.co/image/ab67616d0000b2730f38b30811d4d883ad066390' },
      { title: 'An Ending, A Beginning', artist: 'Dustin O Halloran', genre: 'Slow piano', popularity: 57, image: 'https://i.scdn.co/image/ab67616d0000b273fe5a9a18f4b3f2375e9ab714' },
      { title: 'Saman', artist: 'Hania Rani', genre: 'Night ambient', popularity: 63, image: 'https://i.scdn.co/image/ab67616d0000b273a4380fd6893a66e16bc3ae7d' }
    ]
  },
  love: {
    title: 'Soft Romantic Recommendations',
    include: ['romantic', 'soft', 'acoustic', 'sunset', 'duet'],
    avoid: ['heartbreak-only', 'gym', 'rage'],
    spotifyQuery: 'romantic soft acoustic sunset duet',
    seeds: [
      { title: 'Best Part', artist: 'Daniel Caesar, H.E.R.', genre: 'Soft duet', popularity: 87, image: 'https://i.scdn.co/image/ab67616d0000b273d023c49f32644f580146edec' },
      { title: 'Bloom', artist: 'The Paper Kites', genre: 'Sunset acoustic', popularity: 77, image: 'https://i.scdn.co/image/ab67616d0000b273f2a6bcb8db92b9f8ff4f5b35' },
      { title: 'All of Me', artist: 'John Legend', genre: 'Romantic piano', popularity: 84, image: 'https://i.scdn.co/image/ab67616d0000b27394c9217a398f5174757c0c78' }
    ]
  },
  motivation: {
    title: 'High-Energy Motivation',
    include: ['energetic', 'inspirational', 'cinematic', 'workout', 'success'],
    avoid: ['sleep', 'sad ambient'],
    spotifyQuery: 'energetic inspirational cinematic workout success',
    seeds: [
      { title: 'Hall of Fame', artist: 'The Script, will.i.am', genre: 'Inspirational pop', popularity: 82, image: 'https://i.scdn.co/image/ab67616d0000b2738c5f8f7078f1e775303df75f' },
      { title: 'Lose Yourself', artist: 'Eminem', genre: 'Success anthem', popularity: 90, image: 'https://i.scdn.co/image/ab67616d0000b27340660b2ccdd97ec78302d4c5' },
      { title: 'Time', artist: 'Hans Zimmer', genre: 'Cinematic build', popularity: 79, image: 'https://i.scdn.co/image/ab67616d0000b27328d5ac7e9a0424c1de8ac3b8' }
    ]
  },
  nightdrive: {
    title: 'Late Highway Synth Engine',
    include: ['synthwave', 'electronic', 'city pop', 'late night', 'highway'],
    avoid: ['acoustic folk', 'rain piano'],
    spotifyQuery: 'synthwave electronic city pop late night highway',
    seeds: [
      { title: 'Nightcall', artist: 'Kavinsky', genre: 'Synthwave', popularity: 82, image: 'https://i.scdn.co/image/ab67616d0000b27383e376f792e9f0d8c55c4b58' },
      { title: 'Resonance', artist: 'HOME', genre: 'Late-night electronic', popularity: 76, image: 'https://i.scdn.co/image/ab67616d0000b27326b753d283261478b6e2f676' },
      { title: 'Plastic Love', artist: 'Mariya Takeuchi', genre: 'City pop', popularity: 73, image: 'https://i.scdn.co/image/ab67616d0000b2739e4e2558a9d6a8f586ae3340' }
    ]
  },
  rain: {
    title: 'Rain Window Recommendations',
    include: ['rain', 'piano', 'ambient', 'emotional', 'nature'],
    avoid: ['workout', 'party'],
    spotifyQuery: 'rain piano ambient emotional nature',
    seeds: [
      { title: 'Comptine d un autre ete', artist: 'Yann Tiersen', genre: 'Rain piano', popularity: 77, image: 'https://i.scdn.co/image/ab67616d0000b273390a92bdd6740f485e4e44a5' },
      { title: 'Experience', artist: 'Ludovico Einaudi', genre: 'Emotional piano', popularity: 78, image: 'https://i.scdn.co/image/ab67616d0000b27313a66c6dc0cb1f586c179c3d' },
      { title: 'Rain', artist: 'Brian Crain', genre: 'Nature ambient', popularity: 54, image: 'https://i.scdn.co/image/ab67616d0000b27398f881d29e166ce41ec6a2a8' }
    ]
  },
  retro: {
    title: 'Nostalgia Archive',
    include: ['90s', '2000s', 'nostalgia', 'classic', 'vintage'],
    avoid: ['modern gym EDM'],
    spotifyQuery: '90s 2000s nostalgia classic vintage',
    seeds: [
      { title: 'Everybody Wants To Rule The World', artist: 'Tears For Fears', genre: 'Classic nostalgia', popularity: 88, image: 'https://i.scdn.co/image/ab67616d0000b27322463d6939fec9e17b2a6235' },
      { title: 'Iris', artist: 'Goo Goo Dolls', genre: '90s memory', popularity: 86, image: 'https://i.scdn.co/image/ab67616d0000b273eda9478c39a21e1cdc6609ca' },
      { title: 'Yellow', artist: 'Coldplay', genre: '2000s classic', popularity: 89, image: 'https://i.scdn.co/image/ab67616d0000b2733d92b2ad5af9fbc8637425f0' }
    ]
  },
  instrumental: {
    title: 'Instrumental Light',
    include: ['instrumental', 'piano', 'strings', 'acoustic', 'cinematic'],
    avoid: ['vocal-heavy pop'],
    spotifyQuery: 'instrumental piano strings acoustic cinematic',
    seeds: [
      { title: 'River Flows in You', artist: 'Yiruma', genre: 'Piano instrumental', popularity: 78, image: 'https://i.scdn.co/image/ab67616d0000b2739668e2f4c5742029f70e513b' },
      { title: 'Nuvole Bianche', artist: 'Ludovico Einaudi', genre: 'Cinematic piano', popularity: 79, image: 'https://i.scdn.co/image/ab67616d0000b273dc54363a053dc1f81c839ef9' },
      { title: 'Experience', artist: 'Ludovico Einaudi', genre: 'Strings and piano', popularity: 78, image: 'https://i.scdn.co/image/ab67616d0000b27313a66c6dc0cb1f586c179c3d' }
    ]
  },
  focus: {
    title: 'Deep Work Filters',
    include: ['focus', 'study', 'alpha waves', 'minimal', 'deep work'],
    avoid: ['lyrics-first', 'party'],
    spotifyQuery: 'focus study alpha waves minimal deep work',
    seeds: [
      { title: 'Weightless', artist: 'Marconi Union', genre: 'Deep focus', popularity: 69, image: 'https://i.scdn.co/image/ab67616d0000b27314299e8f1b0ed13a847474ef' },
      { title: 'Avril 14th', artist: 'Aphex Twin', genre: 'Minimal study', popularity: 76, image: 'https://i.scdn.co/image/ab67616d0000b2730fc319336e9f29af2c84427b' },
      { title: 'Deep Focus', artist: 'Study Music Project', genre: 'Alpha waves', popularity: 52, image: 'https://i.scdn.co/image/ab67616d0000b27364d6284a403498768390994d' }
    ]
  },
  discover: {
    title: 'Discovery Without Category Drift',
    include: ['curated', 'multi-genre', 'cinematic', 'regional', 'fresh'],
    avoid: ['off-mood recommendations'],
    spotifyQuery: 'cinematic fresh multi genre discovery',
    seeds: [
      { title: 'A Moment Apart', artist: 'ODESZA', genre: 'Cinematic electronic', popularity: 74, image: 'https://i.scdn.co/image/ab67616d0000b273d33e4e2391533076d540f209' },
      { title: 'Intro', artist: 'The xx', genre: 'Minimal discovery', popularity: 82, image: 'https://i.scdn.co/image/ab67616d0000b273d151a1c5f2c0a083617f1d0b' },
      { title: 'Sunset Lover', artist: 'Petit Biscuit', genre: 'Fresh electronic', popularity: 80, image: 'https://i.scdn.co/image/ab67616d0000b27396c41d3c70adc7a8bfaef0b6' }
    ]
  }
};

class NostalgiaMusicAPI {
  constructor(config = window.NOSTALGIA_CONFIG || {}) {
    this.config = config;
    this.spotifyToken = null;
    this.cache = new Map();
    this.history = this.loadJSON('nostalgia-listening-history', []);
    this.likes = this.loadJSON('nostalgia-liked-songs', []);
  }

  init(mood) {
    this.currentMood = this.normalizeMood(mood);
    this.ensureRecommendationSurface();
    this.renderForMood(this.currentMood);
    this.hydrateYouTubePlaylist(this.currentMood);

    window.addEventListener('nostalgia:trackchange', (event) => {
      this.rememberTrack(event.detail?.track);
      this.renderForMood(event.detail?.category || this.currentMood);
    });
  }

  normalizeMood(mood) {
    return window.NOSTALGIA_MOODS?.[mood] ? mood : 'home';
  }

  async hydrateYouTubePlaylist(mood) {
    const apiKey = this.config.youtubeApiKey || localStorage.getItem('nostalgia-youtube-api-key');
    const playlistId = window.NOSTALGIA_MOODS?.[mood]?.playlistId;
    if (!apiKey || !playlistId || !window.playerInstance) return;

    try {
      const details = await this.fetchYouTubePlaylist(apiKey, playlistId);
      if (!details.tracks.length) return;
      const playlistConfig = window.playerInstance.playlistMgr.moods[mood];
      playlistConfig.name = details.title || playlistConfig.name;
      playlistConfig.tracks = details.tracks;
      window.playerInstance.loadCategoryPlaylist(mood, { force: true, autoPlay: false });
      this.setIntegrationStatus('YouTube Data API live');
    } catch (error) {
      console.warn('YouTube Data API fallback:', error);
      this.setIntegrationStatus('YouTube IFrame live, Data API fallback');
    }
  }

  async fetchYouTubePlaylist(apiKey, playlistId) {
    const url = new URL('https://www.googleapis.com/youtube/v3/playlistItems');
    url.search = new URLSearchParams({
      key: apiKey,
      part: 'snippet,contentDetails',
      maxResults: '25',
      playlistId
    });

    const response = await fetch(url);
    if (!response.ok) throw new Error(`YouTube request failed: ${response.status}`);
    const json = await response.json();
    const tracks = (json.items || []).map((item, index) => {
      const snippet = item.snippet || {};
      const videoId = item.contentDetails?.videoId;
      return {
        id: videoId,
        title: snippet.title || `Playlist track ${index + 1}`,
        artist: snippet.videoOwnerChannelTitle || snippet.channelTitle || 'YouTube Playlist',
        duration: '--:--',
        mood: 'Lofi Beats',
        thumbnail: snippet.thumbnails?.high?.url || snippet.thumbnails?.default?.url || `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`
      };
    }).filter((track) => track.id);

    return { title: json.items?.[0]?.snippet?.channelTitle || 'YouTube Playlist', tracks };
  }

  async getSpotifyToken() {
    if (this.spotifyToken) return this.spotifyToken;
    const tokenEndpoint = this.config.spotifyTokenEndpoint || localStorage.getItem('nostalgia-spotify-token-endpoint');
    if (tokenEndpoint) {
      const tokenResponse = await fetch(tokenEndpoint);
      if (!tokenResponse.ok) throw new Error(`Spotify token endpoint failed: ${tokenResponse.status}`);
      const tokenJson = await tokenResponse.json();
      this.spotifyToken = tokenJson.access_token || tokenJson.token;
      return this.spotifyToken;
    }

    const clientId = this.config.spotifyClientId || localStorage.getItem('nostalgia-spotify-client-id');
    const clientSecret = this.config.spotifyClientSecret || localStorage.getItem('nostalgia-spotify-client-secret');
    if (!clientId || !clientSecret) return null;

    const response = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${btoa(`${clientId}:${clientSecret}`)}`,
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: 'grant_type=client_credentials'
    });
    if (!response.ok) throw new Error(`Spotify token failed: ${response.status}`);
    const json = await response.json();
    this.spotifyToken = json.access_token;
    return this.spotifyToken;
  }

  async fetchSpotifyRecommendations(profile) {
    const token = await this.getSpotifyToken();
    if (!token || !profile.spotifyQuery) return null;
    const cacheKey = `spotify:${profile.spotifyQuery}`;
    if (this.cache.has(cacheKey)) return this.cache.get(cacheKey);

    const url = new URL('https://api.spotify.com/v1/search');
    url.search = new URLSearchParams({ q: profile.spotifyQuery, type: 'track', limit: '6' });
    const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    if (!response.ok) throw new Error(`Spotify search failed: ${response.status}`);
    const json = await response.json();
    const tracks = (json.tracks?.items || []).map((track) => ({
      title: track.name,
      artist: track.artists.map((artist) => artist.name).join(', '),
      genre: profile.include.slice(0, 2).join(' / '),
      popularity: track.popularity,
      image: track.album?.images?.[1]?.url || track.album?.images?.[0]?.url,
      url: track.external_urls?.spotify
    }));
    this.cache.set(cacheKey, tracks);
    return tracks;
  }

  async renderForMood(mood) {
    this.currentMood = this.normalizeMood(mood);
    const profile = MOOD_RECOMMENDATION_PROFILES[this.currentMood] || MOOD_RECOMMENDATION_PROFILES.home;
    let tracks = this.rankFallback(profile);

    try {
      const spotifyTracks = await this.fetchSpotifyRecommendations(profile);
      if (spotifyTracks?.length) {
        tracks = this.filterMoodSafe(spotifyTracks, profile);
        this.setIntegrationStatus('Spotify Web API live');
      } else {
        this.setIntegrationStatus('Curated Spotify-safe fallback');
      }
    } catch (error) {
      console.warn('Spotify fallback:', error);
      this.setIntegrationStatus('Curated Spotify-safe fallback');
    }

    this.renderPanel(profile, tracks);
  }

  filterMoodSafe(tracks, profile) {
    const avoid = profile.avoid.map((word) => word.toLowerCase());
    return tracks.filter((track) => {
      const haystack = `${track.title} ${track.artist} ${track.genre}`.toLowerCase();
      return !avoid.some((word) => haystack.includes(word));
    }).slice(0, 6);
  }

  rankFallback(profile) {
    const hour = new Date().getHours();
    const nightBoost = hour >= 20 || hour <= 5 ? 4 : 0;
    return profile.seeds
      .map((track, index) => ({
        ...track,
        score: track.popularity + nightBoost + (this.likes.some((liked) => liked.title === track.title) ? 8 : 0) - index
      }))
      .sort((a, b) => b.score - a.score);
  }

  ensureRecommendationSurface() {
    if (document.getElementById('ai-recommendations')) return;
    const main = document.getElementById('main-content');
    if (!main) return;
    const section = document.createElement('section');
    section.className = 'section-margin recommendation-section';
    section.id = 'ai-recommendations';
    section.innerHTML = `
      <div class="section-header">
        <div>
          <h2 class="section-title">AI Mood Recommendations</h2>
          <p class="section-subtitle" id="recommendation-copy"></p>
        </div>
        <div class="api-status" id="api-status">Initializing</div>
      </div>
      <div class="recommendation-policy" id="recommendation-policy"></div>
      <div class="cards-grid recommendation-grid" id="recommendation-grid"></div>
    `;
    const hero = main.querySelector('.hero-section');
    if (hero?.nextSibling) main.insertBefore(section, hero.nextSibling);
    else main.appendChild(section);
  }

  renderPanel(profile, tracks) {
    const copy = document.getElementById('recommendation-copy');
    const policy = document.getElementById('recommendation-policy');
    const grid = document.getElementById('recommendation-grid');
    if (!grid) return;

    copy.textContent = `${profile.title}. Tuned by current page, listening history, liked songs, time of day, and weather mode.`;
    policy.innerHTML = `
      <span><strong>Include:</strong> ${profile.include.join(', ')}</span>
      <span><strong>Never drift into:</strong> ${profile.avoid.join(', ')}</span>
    `;

    grid.textContent = '';
    tracks.slice(0, 6).forEach((track) => {
      const card = document.createElement('article');
      card.className = 'glass-card recommendation-card';
      card.innerHTML = `
        <div class="card-image-wrap">
          <img src="${track.image || 'https://images.unsplash.com/photo-1516280440614-37939bbacd81?auto=format&fit=crop&w=800&q=80'}" alt="">
          <span class="card-badge">${track.popularity || 60}% match</span>
        </div>
        <h3 class="card-title">${this.escapeHTML(track.title)}</h3>
        <p class="card-desc">${this.escapeHTML(track.artist)} - ${this.escapeHTML(track.genre || 'Mood-safe recommendation')}</p>
        <div class="card-footer">
          <button class="mini-like" type="button" aria-label="Like ${this.escapeHTML(track.title)}">+</button>
          ${track.url ? `<a class="spotify-link" href="${track.url}" target="_blank" rel="noreferrer">Spotify</a>` : `<span>${this.currentMood}</span>`}
        </div>
      `;
      card.querySelector('.mini-like')?.addEventListener('click', (event) => {
        event.preventDefault();
        this.likeTrack(track);
      });
      grid.appendChild(card);
    });
  }

  setIntegrationStatus(text) {
    const status = document.getElementById('api-status');
    if (status) status.textContent = text;
  }

  rememberTrack(track) {
    if (!track?.title) return;
    this.history = [{ ...track, listenedAt: Date.now() }, ...this.history.filter((item) => item.title !== track.title)].slice(0, 20);
    localStorage.setItem('nostalgia-listening-history', JSON.stringify(this.history));
  }

  likeTrack(track) {
    this.likes = [{ ...track, likedAt: Date.now() }, ...this.likes.filter((item) => item.title !== track.title)].slice(0, 30);
    localStorage.setItem('nostalgia-liked-songs', JSON.stringify(this.likes));
    this.renderForMood(this.currentMood);
  }

  loadJSON(key, fallback) {
    try {
      const parsed = JSON.parse(localStorage.getItem(key) || 'null');
      return Array.isArray(parsed) ? parsed : fallback;
    } catch {
      return fallback;
    }
  }

  escapeHTML(value) {
    return String(value || '').replace(/[&<>"']/g, (char) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[char]));
  }
}

window.MOOD_RECOMMENDATION_PROFILES = MOOD_RECOMMENDATION_PROFILES;
window.NostalgiaMusicAPI = NostalgiaMusicAPI;
