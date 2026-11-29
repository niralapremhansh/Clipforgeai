/* Nostalgia Universe - PJAX Router and Playlist-Safe Page Morphing */

class PJAXRouter {
  constructor() {
    if (window.__nostalgiaRouterInstance) {
      return window.__nostalgiaRouterInstance;
    }

    this.overlay = document.querySelector('.page-morph-overlay');
    window.__nostalgiaRouterInstance = this;
    this.init();
  }

  init() {
    this.bindLinks();
    window.addEventListener('popstate', () => this.loadPage(location.pathname.split('/').pop() || 'index.html', false));
  }

  bindLinks() {
    document.body.addEventListener('click', (event) => {
      const link = event.target.closest('a[href$=".html"]');
      if (!link) return;

      const targetUrl = link.getAttribute('href');
      if (!targetUrl || targetUrl.startsWith('http') || targetUrl.startsWith('#')) return;

      event.preventDefault();
      this.navigateTo(targetUrl);
    });
  }

  async navigateTo(url) {
    const pageName = url.split('/').pop() || 'index.html';
    const currentPage = window.location.pathname.split('/').pop() || 'index.html';
    if (pageName === currentPage) return;
    await this.loadPage(pageName, true);
  }

  async loadPage(url, pushState = true) {
    this.overlay?.classList.add('active');

    try {
      const response = await fetch(url, { cache: 'no-store' });
      if (!response.ok) throw new Error(`Navigation failed: ${response.status}`);

      const htmlText = await response.text();
      const parser = new DOMParser();
      const nextDoc = parser.parseFromString(htmlText, 'text/html');
      const nextContent = nextDoc.getElementById('main-content');
      const currentContent = document.getElementById('main-content');

      if (!nextContent || !currentContent) throw new Error('Missing page content container');

      window.setTimeout(() => {
        currentContent.innerHTML = nextContent.innerHTML;
        document.title = nextDoc.title;
        document.body.className = nextDoc.body.className;

        const mood = this.getMoodFromBody();
        document.body.dataset.currentMood = mood;

        window.visualizerInstance?.setMood(mood);
        window.playerInstance?.loadPlaylistForMood(mood);
        if (window.MemoryTimelineEngine) {
          window.timelineInstance = new window.MemoryTimelineEngine();
        }
        window.interactionInstance?.refresh?.();
        window.musicApiInstance?.init?.(mood);
        window.universeInstance?.refresh?.(mood);
        if (typeof setupAtmospherePill === 'function') setupAtmospherePill(mood);

        this.updateNavLinks(url);

        if (pushState) {
          history.pushState(null, '', url);
        }

        window.scrollTo({ top: 0, behavior: 'smooth' });
        window.setTimeout(() => this.overlay?.classList.remove('active'), 220);
      }, 260);
    } catch (error) {
      console.error('PJAX navigation failed; using normal navigation.', error);
      window.location.href = url;
    }
  }

  getMoodFromBody() {
    const match = (document.body.className || '').match(/theme-([a-z]+)/);
    return match ? match[1] : 'home';
  }

  updateNavLinks(url) {
    const pageName = url.split('/').pop() || 'index.html';
    document.querySelectorAll('.nav-link').forEach((link) => {
      link.classList.toggle('active', link.getAttribute('href') === pageName);
    });
  }
}

window.PJAXRouterClass = PJAXRouter;
