/* Nostalgia Universe - Interactive Memory Timeline (1998–2026) */

class MemoryTimeline {
  constructor() {
    this.container = document.querySelector('.timeline-wrapper');
    this.track = document.querySelector('.timeline-track');
    this.isMouseDown = false;
    this.startX = 0;
    this.scrollLeft = 0;

    this.memories = [
      { year: 1998, title: 'Dial-up Whispers & Cassettes', text: 'The whir of floppy drives and the sound of 56k dial-up connecting under warm yellow bedroom lights.', mood: 'Retro', page: 'retro.html' },
      { year: 2002, title: 'Windows XP & MP3 Players', text: 'Bliss desktop wallpaper, Winamp skins, burning custom CD mixes for late night walks.', mood: 'Retro', page: 'retro.html' },
      { year: 2006, title: 'Yahoo Messenger Era', text: 'BUZZ! status messages in 2000s font, neon chat bubbles, and downloading 128kbps tracks.', mood: 'Lofi', page: 'lofi.html' },
      { year: 2010, title: 'Rainy Bus Rides & iPod Nano', text: 'Click-wheel playlists with wired headphones resting against cold glass windows.', mood: 'Rain', page: 'rain.html' },
      { year: 2014, title: 'Midnight City Drives', text: 'Synthwave basslines, street lamps blurring in reverse, long talks on quiet ring roads.', mood: 'Night Drive', page: 'nightdrive.html' },
      { year: 2018, title: 'Late Night Study Sessions', text: 'Lofi Girl streams playing continuously, steaming mugs of black coffee, handwritten notebooks.', mood: 'Focus', page: 'focus.html' },
      { year: 2022, title: 'Lost in Nostalgia', text: 'Looking back at childhood photos, wondering when "the good old days" turned into memories.', mood: 'Sad', page: 'sad.html' },
      { year: 2026, title: 'The Living Universe', text: 'Here we are now. Every song is a time machine returning us to the moments we cherished.', mood: 'Home', page: 'index.html' }
    ];

    this.init();
  }

  init() {
    if (!this.track) return;
    this.renderNodes();
    this.setupDragToScroll();
  }

  renderNodes() {
    this.track.innerHTML = '';
    this.memories.forEach(m => {
      const node = document.createElement('div');
      node.className = 'timeline-node';
      node.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
          <span class="timeline-year">${m.year}</span>
          <span class="card-badge">${m.mood}</span>
        </div>
        <div style="font-weight:700;font-size:1.1rem;margin-bottom:6px;color:var(--text-main);">${m.title}</div>
        <p class="timeline-text">${m.text}</p>
      `;
      node.onclick = () => {
        if (window.routerInstance) {
          window.routerInstance.navigateTo(m.page);
        } else {
          window.location.href = m.page;
        }
      };
      this.track.appendChild(node);
    });
  }

  setupDragToScroll() {
    if (!this.container) return;

    this.container.addEventListener('mousedown', (e) => {
      this.isMouseDown = true;
      this.startX = e.pageX - this.container.offsetLeft;
      this.scrollLeft = this.container.scrollLeft;
    });

    this.container.addEventListener('mouseleave', () => this.isMouseDown = false);
    this.container.addEventListener('mouseup', () => this.isMouseDown = false);

    this.container.addEventListener('mousemove', (e) => {
      if (!this.isMouseDown) return;
      e.preventDefault();
      const x = e.pageX - this.container.offsetLeft;
      const walk = (x - this.startX) * 2;
      this.container.scrollLeft = this.scrollLeft - walk;
    });
  }
}

window.MemoryTimelineEngine = MemoryTimeline;
