(async function () {
  await renderHeader('');
  const id = getParam('id');
  const content = document.getElementById('content');

  try {
    const data = await fetch(`/api/track/${id}`).then(r => r.json());
    if (data.error) {
      content.innerHTML = `<div class="empty"><div class="icon">😢</div><h3>${data.error}</h3></div>`;
      return;
    }

    const { track, similar, isFavorite, playCount, youtubeId } = data;
    const releaseYear = track.ReleaseDate ? new Date(track.ReleaseDate).getFullYear() : '';
    const duration = formatTime(track.DurationMs / 1000);

    content.innerHTML = `
      <div class="song-hero">
        <div class="vinyl-wrap">
          <div class="vinyl" id="vinyl">
            <img class="vinyl-artwork" src="${track.ArtworkUrl}" alt="">
            <div class="vinyl-label"></div>
          </div>
        </div>
        <div class="song-info">
          <h1>${track.Title}</h1>
          <p class="artist-line">
            ${t('by')} <a href="/artist.html?name=${encodeURIComponent(track.ArtistName)}">${track.ArtistName}</a>
            · <a href="/album.html?id=${track.AlbumId}">${track.AlbumName || ''}</a>
          </p>
          <div class="meta-chips">
            <span class="chip">📅 ${releaseYear || '—'}</span>
            <span class="chip">🎵 ${track.Genre || '—'}</span>
            <span class="chip">⏱ ${duration}</span>
            <span class="chip">▶ ${playCount} ${t('plays')}</span>
          </div>
          <div class="song-actions">
            ${track.PreviewUrl ? `
              <button class="btn-primary" id="playBtn">
                <span>▶</span> Preview (30s)
              </button>` : ''}
            <button class="btn-primary" id="ytBtn" style="background:#ff0000"
                    ${!youtubeId ? 'disabled title="' + t('videoNotFound') + '"' : ''}>
              <span>🎬</span> ${youtubeId ? t('fullTrack') : t('videoNotFound')}
            </button>
            <button class="btn-icon ${isFavorite ? 'fav' : ''}" id="favBtn" title="${t('addFav')}">
              ${isFavorite ? '❤' : '♡'}
            </button>
            ${track.PreviewUrl ? `
              <a class="btn-secondary" href="/api/download/${track.TrackId}" download>
                ⬇ ${t('download')}
              </a>` : ''}
            <button class="btn-secondary" onclick="openAddToPlaylist(${track.TrackId})">
              + ${t('addToPlaylist')}
            </button>
          </div>
        </div>
      </div>

      <!-- YouTube full track player -->
      <div id="ytWrap" style="display:none;margin:20px 0">
        <h2>🎬 Full track (YouTube)</h2>
        <div style="aspect-ratio:16/9;border-radius:12px;overflow:hidden;background:#000">
          <iframe id="ytFrame" width="100%" height="100%" frameborder="0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowfullscreen></iframe>
        </div>
      </div>

      <h2>${t('similar')}</h2>
      <div id="similarBlock" class="grid"></div>
    `;

    // ===== Similar tracks =====
    const similarBlock = document.getElementById('similarBlock');
    if (similar.length) {
      similarBlock.innerHTML = similar.map(s => `
        <a class="track-card" href="/song.html?id=${s.TrackId}">
          <img class="artwork" src="${s.ArtworkUrl}" alt="">
          <div class="title">${s.Title}</div>
          <div class="sub">${s.ArtistName}</div>
        </a>`).join('');
    } else {
      similarBlock.innerHTML = `<p class="meta">—</p>`;
    }

    // ===== Preview play =====
    if (track.PreviewUrl) {
      document.getElementById('playBtn').addEventListener('click', () => {
        playTrack(track);
      });
    }

    // ===== YouTube full track =====
    if (youtubeId) {
      document.getElementById('ytBtn').addEventListener('click', () => {
        const wrap = document.getElementById('ytWrap');
        const frame = document.getElementById('ytFrame');
        frame.src = `https://www.youtube.com/embed/${youtubeId}?autoplay=1&rel=0`;
        wrap.style.display = 'block';
        wrap.scrollIntoView({ behavior: 'smooth' });
      });
    }

    // ===== Favorite toggle =====
    document.getElementById('favBtn').addEventListener('click', async () => {
      const res = await fetch(`/api/favorite/${track.TrackId}`, { method: 'POST' });
      if (res.status === 401) {
        alert(t('mustLoginForFav'));
        location.href = '/login.html';
        return;
      }
      const d = await res.json();
      const btn = document.getElementById('favBtn');
      btn.textContent = d.isFavorite ? '❤' : '♡';
      btn.classList.toggle('fav', d.isFavorite);
    });

    // ===== Vinyl spinning if currently playing this track =====
    if (player.current && player.current.TrackId === track.TrackId && player.isPlaying) {
      document.getElementById('vinyl').classList.add('spinning');
    }

  } catch (e) {
    content.innerHTML = `<div class="empty"><h3>Error: ${e.message}</h3></div>`;
  }
})();

async function openAddToPlaylist(trackId) {
  const me = await fetch('/api/me').then(r => r.json());
  if (!me.loggedIn) { showToast('⚠ ' + t('needLogin')); return; }

  const data = await fetch('/api/playlists').then(r => r.json());
  const list = (data.playlists || []).map(p => `• ${p.Name}`).join('\n') || '(none yet)';
  const name = prompt(`${t('playlistName')}:\n${list}\n\nEnter playlist name:`);
  if (!name) return;

  let pl = (data.playlists || []).find(p => p.Name === name);
  if (!pl) {
    const res = await fetch('/api/playlists', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name })
    });
    const d = await res.json();
    pl = { PlaylistId: d.PlaylistId };
  }

  await fetch(`/api/playlists/${pl.PlaylistId}/track/${trackId}`, { method: 'POST' });
  showToast('✓ Added to playlist');
}