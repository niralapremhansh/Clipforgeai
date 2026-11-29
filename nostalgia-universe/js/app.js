/* Nostalgia Universe - Main Application Bootstrap */

document.addEventListener('DOMContentLoaded', () => {
  bootstrapNostalgiaUniverse();
});

async function bootstrapNostalgiaUniverse() {
  await loadEnhancementLibraries();
  await loadScriptOnce('js/music-api.js', () => Boolean(window.NostalgiaMusicAPI)).catch(() => {});
  await loadScriptOnce('js/universe.js', () => Boolean(window.NostalgiaUniverse)).catch(() => {});

  const currentMood = getCurrentMood();
  document.body.dataset.currentMood = currentMood;

  if (window.MoodEngine) {
    window.visualizerInstance = new window.MoodEngine('ambient-canvas');
    window.visualizerInstance.setMood(currentMood);
  }

  if (window.NostalgiaPlayerEngine) {
    window.playerInstance = new window.NostalgiaPlayerEngine();
  }

  if (window.InteractionEngineClass) {
    window.interactionInstance = new window.InteractionEngineClass();
  }

  if (window.MemoryTimelineEngine) {
    window.timelineInstance = new window.MemoryTimelineEngine();
  }

  if (window.PJAXRouterClass) {
    window.routerInstance = new window.PJAXRouterClass();
  }

  if (window.NostalgiaMusicAPI) {
    window.musicApiInstance = new window.NostalgiaMusicAPI();
    window.musicApiInstance.init(currentMood);
  }

  if (window.NostalgiaUniverse) {
    window.universeInstance = new window.NostalgiaUniverse();
    window.universeInstance.init(currentMood);
  }

  setupAtmospherePill(currentMood);
  setupRotatingQuotes();
}

function getCurrentMood() {
  const match = (document.body.className || '').match(/theme-([a-z]+)/);
  return match ? match[1] : 'home';
}

async function loadEnhancementLibraries() {
  const libraries = [];

  if (!window.THREE) {
    libraries.push(loadScriptOnce('https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js', () => Boolean(window.THREE)));
  }

  if (!window.gsap) {
    libraries.push(loadScriptOnce('https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js', () => Boolean(window.gsap)));
  }

  await Promise.allSettled(libraries);

  if (window.gsap && !window.ScrollTrigger) {
    await loadScriptOnce('https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/ScrollTrigger.min.js', () => Boolean(window.ScrollTrigger)).catch(() => {});
  }
}

function loadScriptOnce(src, isReady) {
  if (isReady()) return Promise.resolve();

  const existing = Array.from(document.scripts).find((script) => script.src === src);
  if (existing) {
    return new Promise((resolve, reject) => {
      const timeout = window.setTimeout(() => reject(new Error(`Timed out loading ${src}`)), 4500);
      existing.addEventListener('load', () => {
        window.clearTimeout(timeout);
        resolve();
      }, { once: true });
      existing.addEventListener('error', reject, { once: true });
    });
  }

  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const timeout = window.setTimeout(() => reject(new Error(`Timed out loading ${src}`)), 4500);
    script.src = src;
    script.async = true;
    script.onload = () => {
      window.clearTimeout(timeout);
      resolve();
    };
    script.onerror = () => {
      window.clearTimeout(timeout);
      reject(new Error(`Failed to load ${src}`));
    };
    document.head.appendChild(script);
  });
}

function setupAtmospherePill(currentMood) {
  const themePill = document.getElementById('atmosphere-pill');
  if (!themePill) return;

  const mood = window.NOSTALGIA_MOODS?.[currentMood];
  const labels = {
    home: 'Cinematic Hub',
    lofi: 'Warm Lofi Beats',
    sad: 'Melancholy Blue',
    alone: 'Moonlit Solitude',
    love: 'Sunset Love',
    motivation: 'Kinetic Gold',
    nightdrive: 'Neon Drive',
    rain: 'Storm Rain',
    retro: 'CRT Nostalgia',
    instrumental: 'Acoustic Light',
    focus: 'Deep Focus',
    discover: 'Discovery Mode',
    search: 'Universal Search',
    memory: 'Memory Vault',
    profile: 'Listening Journey',
    settings: 'Settings'
  };

  const label = labels[currentMood] || mood?.name || 'Nostalgia';
  themePill.innerHTML = '<span class="pill-dot"></span>';
  themePill.append(document.createTextNode(` ${label}`));
}

function setupRotatingQuotes() {
  const quotes = [
    'Some songs remember us better than we remember ourselves.',
    'The nights were longer, but the hearts were lighter.',
    'We never knew those were the good old days until they became memories.',
    'Music became the place we returned to when everything else changed.',
    'Rain always sounded different with headphones on under bedroom blankets.'
  ];

  let currentQuoteIndex = 0;
  const quoteEl = document.getElementById('rotating-quote');
  if (!quoteEl) return;

  window.setInterval(() => {
    quoteEl.style.opacity = '0';
    quoteEl.style.transform = 'translateY(10px)';

    window.setTimeout(() => {
      currentQuoteIndex = (currentQuoteIndex + 1) % quotes.length;
      quoteEl.textContent = quotes[currentQuoteIndex];
      quoteEl.style.opacity = '1';
      quoteEl.style.transform = 'translateY(0)';
    }, 420);
  }, 7000);
}
