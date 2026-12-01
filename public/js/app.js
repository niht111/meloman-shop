// ============ GLOBAL PLAYER ============
const player = {
  audio: new Audio(),
  current: null,
  isPlaying: false,
  historyTracked: false
};

player.audio.addEventListener('timeupdate', () => {
  const pct = (player.audio.currentTime / player.audio.duration) * 100 || 0;
  const slider = document.getElementById('progressBar');
  if (slider) slider.value = pct;
  const cur = document.getElementById('curTime');
  if (cur) cur.textContent = formatTime(player.audio.currentTime);
});
player.audio.addEventListener('loadedmetadata', () => {
  const dur = document.getElementById('durTime');
  if (dur) dur.textContent = formatTime(player.audio.duration);
});
player.audio.addEventListener('ended', () => {
  player.isPlaying = false;
  updatePlayButtons();
});
player.audio.addEventListener('play', () => {
  player.isPlaying = true;
  updatePlayButtons();
  document.querySelectorAll('.vinyl').forEach(v => v.classList.add('spinning'));
});
player.audio.addEventListener('pause', () => {
  player.isPlaying = false;
  updatePlayButtons();
  document.querySelectorAll('.vinyl').forEach(v => v.classList.remove('spinning'));
});

function formatTime(sec) {
  if (!sec || isNaN(sec)) return '0:00';
  return `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
}

async function playTrack(track) {
  if (!track.PreviewUrl) {
    console.warn('No preview for track', track);
    // Показать тост вместо alert
    showToast('⚠ This track has no audio preview');
    return;
  }
  if (player.current && player.current.TrackId === track.TrackId) {
    if (player.isPlaying) player.audio.pause();
    else player.audio.play();
    return;
  }
  player.audio.pause();
  player.audio.src = track.PreviewUrl;
  player.current = track;

  try {
    await player.audio.play();
    if (track.TrackId) {
      fetch(`/api/history/${track.TrackId}`, { method: 'POST' });
    }
    updatePlayerBar(track);
  } catch (e) {
    console.error('Play failed', e);
    showToast('⚠ Playback failed — check your connection');
  }
}

// Простой toast
function showToast(msg) {
  const t = document.createElement('div');
  t.textContent = msg;
  t.style.cssText = `
    position:fixed;bottom:110px;left:50%;transform:translateX(-50%);
    background:#282828;color:#fff;padding:12px 24px;border-radius:999px;
    z-index:9999;font-weight:600;box-shadow:0 8px 24px rgba(0,0,0,0.5);
    animation:fadeIn 0.3s ease;
  `;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 3000);
}

function updatePlayerBar(track) {
  const bar = document.getElementById('player');
  if (!bar) return;
  bar.classList.add('visible');
  document.getElementById('pArtwork').src = track.ArtworkUrl || track.artworkUrl || '';
  document.getElementById('pTitle').textContent = track.Title || track.title || '';
  document.getElementById('pArtist').textContent = track.ArtistName || track.artistName || '';
  document.getElementById('durTime').textContent = formatTime(
    (track.DurationMs || track.durationMs || 0) / 1000
  );
  updatePlayButtons();
}

function togglePlay() {
  if (!player.current) return;
  if (player.isPlaying) player.audio.pause();
  else player.audio.play();
}

function updatePlayButtons() {
  const btn = document.getElementById('mainPlayBtn');
  if (btn) btn.textContent = player.isPlaying ? '⏸' : '▶';
  document.querySelectorAll('[data-play-btn]').forEach(b => {
    const id = b.getAttribute('data-track-id');
    if (player.current && String(player.current.TrackId) === id) {
      b.textContent = player.isPlaying ? '⏸' : '▶';
    } else {
      b.textContent = '▶';
    }
  });
}

function seekTo(val) {
  if (!player.audio.duration) return;
  player.audio.currentTime = (val / 100) * player.audio.duration;
}

// ============ HEADER ============
async function renderHeader(activePage) {
  const lang = getLang();
  const me = await fetch('/api/me').then(r => r.json());

  const userBlock = me.loggedIn
    ? `<div class="user-block">
         <a href="/profile.html" style="display:flex;align-items:center;gap:10px;margin-bottom:8px">
           <div style="width:32px;height:32px;border-radius:50%;
                       background:${me.user.AvatarColor};display:flex;
                       align-items:center;justify-content:center;font-weight:800;color:#fff">
             ${me.user.DisplayName.charAt(0).toUpperCase()}
           </div>
           <div style="min-width:0;flex:1">
             <div class="name" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">
               ${me.user.DisplayName}
             </div>
             <div class="stats">${me.favCount} ❤ · ${me.playCount} ▶</div>
           </div>
         </a>
         <a href="#" onclick="logout();return false;"
            style="font-size:0.8rem;color:var(--text-1)">${t('logout')}</a>
       </div>`
    : `<div class="user-block">
         <a href="/login.html" style="display:block;padding:8px 0;font-weight:700">${t('login')}</a>
         <a href="/register.html" style="display:block;color:var(--text-1);font-size:0.85rem">${t('register')}</a>
       </div>`;

  // 🎵 SVG-иконки вместо emoji
  const iconVinyl = `<svg viewBox="0 0 24 24" fill="currentColor" width="22" height="22">
    <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="1.5"/>
    <circle cx="12" cy="12" r="6" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.6"/>
    <circle cx="12" cy="12" r="2.5" fill="currentColor"/>
  </svg>`;

  const iconHome = `<svg viewBox="0 0 24 24" fill="currentColor" width="22" height="22">
    <path d="M12 3l9 8h-3v9h-5v-6h-2v6H6v-9H3z"/>
  </svg>`;

  const iconSearch = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="2" stroke-linecap="round" width="22" height="22">
    <circle cx="11" cy="11" r="7"/>
    <line x1="21" y1="21" x2="16.65" y2="16.65"/>
  </svg>`;

  const iconHeart = `<svg viewBox="0 0 24 24" fill="currentColor" width="22" height="22">
    <path d="M12 21s-8-5-8-11a5 5 0 019-3 5 5 0 019 3c0 6-8 11-8 11z"/>
  </svg>`;

  const iconLibrary = `<svg viewBox="0 0 24 24" fill="currentColor" width="22" height="22">
    <rect x="4" y="4" width="4" height="16" rx="1"/>
    <rect x="10" y="4" width="4" height="16" rx="1"/>
    <rect x="16" y="4" width="4" height="16" rx="1"/>
  </svg>`;

  const iconUser = `<svg viewBox="0 0 24 24" fill="currentColor" width="22" height="22">
    <circle cx="12" cy="8" r="4"/>
    <path d="M4 21c0-4 4-7 8-7s8 3 8 7"/>
  </svg>`;

  document.getElementById('sidebar').innerHTML = `
    <div class="logo" style="display:flex;align-items:center;gap:10px">
      <span style="color:#1db954">${iconVinyl}</span>
      Meloman<span style="color:#1db954">.</span>
    </div>
    <nav>
      <a href="/" class="${activePage==='home'?'active':''}">${iconHome} ${t('home')}</a>
      <a href="/search.html" class="${activePage==='search'?'active':''}">${iconSearch} ${t('search')}</a>
      <a href="/favorites.html" class="${activePage==='favorites'?'active':''}">${iconHeart} ${t('favTracks')}</a>
      <a href="/library.html" class="${activePage==='library'?'active':''}">${iconLibrary} ${t('library')}</a>
      ${me.loggedIn ? `<a href="/profile.html" class="${activePage==='profile'?'active':''}">${iconUser} ${t('profile')}</a>` : ''}
    </nav>
    ${userBlock}
  `;
}

async function logout() {
  await fetch('/api/logout', { method: 'POST' });
  location.href = '/';
}

function getParam(name) {
  return new URLSearchParams(location.search).get(name);
}

// Player bar HTML (вставляем во все страницы)
function injectPlayerBar() {
  if (document.getElementById('player')) return;
  const div = document.createElement('div');
  div.id = 'player';
  div.className = 'player';
  div.innerHTML = `
    <div class="player-track">
      <img id="pArtwork" class="player-artwork" alt="">
      <div class="player-meta">
        <div id="pTitle" class="player-title">—</div>
        <div id="pArtist" class="player-artist">—</div>
      </div>
    </div>
    <div class="player-controls">
      <div class="player-buttons">
        <button onclick="togglePlay()" id="mainPlayBtn" class="play-btn">▶</button>
      </div>
      <div class="player-progress">
        <span id="curTime">0:00</span>
        <input type="range" id="progressBar" min="0" max="100" value="0"
               oninput="seekTo(this.value)">
        <span id="durTime">0:00</span>
      </div>
    </div>
    <div></div>
  `;
  document.body.appendChild(div);
}

document.addEventListener('DOMContentLoaded', () => {
  applyI18n();
  injectPlayerBar();
});