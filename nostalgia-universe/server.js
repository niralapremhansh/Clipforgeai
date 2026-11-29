/* Nostalgia Universe v4.5 - Full Backend API & Dynamic Wallpaper Server */

const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 8085;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname)));

// Curated High-Resolution Cinematic Wallpaper Registry per Mood
const WALLPAPER_REGISTRY = {
  lofi: {
    mood: 'lofi',
    title: 'Cozy Late-Night Study Room',
    url: 'https://images.unsplash.com/photo-1518495973542-4542c06a5843?auto=format&fit=crop&w=1920&q=80',
    fallbackUrl: 'https://images.unsplash.com/photo-1501386761578-eac5c94b800a?auto=format&fit=crop&w=1920&q=80',
    color: '#FFAD60'
  },
  sad: {
    mood: 'sad',
    title: 'Melancholy Rain Window',
    url: 'https://images.unsplash.com/photo-1515694346937-94d85e41e6f0?auto=format&fit=crop&w=1920&q=80',
    fallbackUrl: 'https://images.unsplash.com/photo-1428592953211-077101b2021b?auto=format&fit=crop&w=1920&q=80',
    color: '#6495ED'
  },
  alone: {
    mood: 'alone',
    title: 'Midnight Fog & Solitude Road',
    url: 'https://images.unsplash.com/photo-1499346030926-9a72daac6c63?auto=format&fit=crop&w=1920&q=80',
    fallbackUrl: 'https://images.unsplash.com/photo-1509114397022-ed747cca3f65?auto=format&fit=crop&w=1920&q=80',
    color: '#E0E0E0'
  },
  love: {
    mood: 'love',
    title: 'Golden Hour Sunset Bokeh',
    url: 'https://images.unsplash.com/photo-1518199266791-5375a83190b7?auto=format&fit=crop&w=1920&q=80',
    fallbackUrl: 'https://images.unsplash.com/photo-1490750967868-88aa4486c946?auto=format&fit=crop&w=1920&q=80',
    color: '#FF7597'
  },
  motivation: {
    mood: 'motivation',
    title: 'Sunrise Mountain Light Beams',
    url: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1920&q=80',
    fallbackUrl: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1920&q=80',
    color: '#FFD700'
  },
  nightdrive: {
    mood: 'nightdrive',
    title: 'Neon Synthwave Highway',
    url: 'https://images.unsplash.com/photo-1508739773434-c26b3d09e071?auto=format&fit=crop&w=1920&q=80',
    fallbackUrl: 'https://images.unsplash.com/photo-1519501025264-65ba15a82390?auto=format&fit=crop&w=1920&q=80',
    color: '#FF007F'
  },
  rain: {
    mood: 'rain',
    title: 'Monsoon City Streetlights',
    url: 'https://images.unsplash.com/photo-1519692933481-e162a57d6721?auto=format&fit=crop&w=1920&q=80',
    fallbackUrl: 'https://images.unsplash.com/photo-1438449805896-28a666819a20?auto=format&fit=crop&w=1920&q=80',
    color: '#8090A0'
  },
  retro: {
    mood: 'retro',
    title: 'Cyber Cafe & CRT Monitor',
    url: 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?auto=format&fit=crop&w=1920&q=80',
    fallbackUrl: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=1920&q=80',
    color: '#00FF00'
  },
  instrumental: {
    mood: 'instrumental',
    title: 'Acoustic Concert Hall Stage',
    url: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=1920&q=80',
    fallbackUrl: 'https://images.unsplash.com/photo-1465847899084-d164df4dedc6?auto=format&fit=crop&w=1920&q=80',
    color: '#A890E3'
  },
  focus: {
    mood: 'focus',
    title: 'Quiet Minimalist Study Desk',
    url: 'https://images.unsplash.com/photo-1499750310107-5fef28a66643?auto=format&fit=crop&w=1920&q=80',
    fallbackUrl: 'https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=1920&q=80',
    color: '#52B788'
  },
  discover: {
    mood: 'discover',
    title: 'Cosmic Nebula Exploration',
    url: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=1920&q=80',
    fallbackUrl: 'https://images.unsplash.com/photo-1506703719100-a0f3a48c0f86?auto=format&fit=crop&w=1920&q=80',
    color: '#E29578'
  },
  home: {
    mood: 'home',
    title: 'Cinematic Universe Gateway',
    url: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1920&q=80',
    fallbackUrl: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=1920&q=80',
    color: '#F5B942'
  }
};

// API Route 1: Dynamic Wallpaper Service
app.get('/api/wallpaper', (req, res) => {
  const mood = (req.query.mood || 'home').toLowerCase().replace(/[^a-z]/g, '');
  const wallpaper = WALLPAPER_REGISTRY[mood] || WALLPAPER_REGISTRY.home;

  console.log(`[Backend API] /api/wallpaper requested for mood: "${mood}"`);
  res.json({
    success: true,
    mood: wallpaper.mood,
    title: wallpaper.title,
    url: wallpaper.url,
    fallbackUrl: wallpaper.fallbackUrl,
    color: wallpaper.color,
    timestamp: new Date().toISOString()
  });
});

// API Route 2: Health Check Endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'OK',
    server: 'Nostalgia Universe Express Backend v4.5',
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
    wallpaperSystem: 'CONNECTED',
    youtubeApi: process.env.YOUTUBE_API_KEY ? 'CONFIGURED' : 'EMBED_MODE',
    spotifyApi: process.env.SPOTIFY_CLIENT_ID ? 'CONFIGURED' : 'EMBED_MODE'
  });
});

// API Route 3: YouTube Playlist Proxy
app.get('/api/youtube/playlist', (req, res) => {
  const playlistId = req.query.id || 'PLi-epCWqWTgKjhTGZVkmN3OLBRQG2mt2W';
  res.json({
    success: true,
    playlistId,
    verifiedPrimary: playlistId === 'PLi-epCWqWTgKjhTGZVkmN3OLBRQG2mt2W',
    category: playlistId === 'PLi-epCWqWTgKjhTGZVkmN3OLBRQG2mt2W' ? 'lofi' : 'general'
  });
});

// Serve Single Page Application Routes / Fallback
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`=======================================================`);
  console.log(`🚀 Nostalgia Backend v4.5 active on port ${PORT}`);
  console.log(`🖼 Wallpaper API: http://localhost:${PORT}/api/wallpaper?mood=lofi`);
  console.log(`📡 Health Check:  http://localhost:${PORT}/api/health`);
  console.log(`=======================================================`);
});
