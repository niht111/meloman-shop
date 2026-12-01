(async function () {
  await renderHeader('library');
  const content = document.getElementById('content');
  const me = await fetch('/api/me').then(r => r.json());
  if (!me.loggedIn) {
    content.innerHTML = `<div class="empty"><div class="icon">🔒</div><h3>${t('needLogin')}</h3>
      <p style="margin-top:16px"><a href="/login.html" class="btn-primary">${t('login')}</a></p></div>`;
    return;
  }

  let fav = { tracks: [] }, hist = { tracks: [] }, pls = { playlists: [] };
  try {
    const [f, h, p] = await Promise.all([
      fetch('/api/favorites').then(r => r.json()),
      fetch('/api/history').then(r => r.json()),
      fetch('/api/playlists').then(r => r.json())
    ]);
    fav = f; hist = h; pls = p;
  } catch (e) {
    content.innerHTML = `<div class="empty"><h3>Error loading library</h3><p>${e.message}</p></div>`;
    return;
  }

  content.innerHTML = `
    <h1>${t('yourLibrary')}</h1>
    <p class="meta">${me.user.DisplayName}</p>

    <h2>🎶 ${t('playlists')} (${(pls.playlists||[]).length})</h2>
    <div class="grid" id="playlistsBlock"></div>

    <h2>❤ ${t('favTracks')} (${(fav.tracks||[]).length})</h2>
    <div class="grid" id="favs"></div>

    <h2>🕒 ${t('historyTracks')} (${(hist.tracks||[]).length})</h2>
    <div class="grid" id="hist"></div>
  `;

  // Playlists
  const plsBlock = document.getElementById('playlistsBlock');
  plsBlock.innerHTML = `
    <button class="playlist-card" id="newPlBtn" style="text-align:left;color:var(--accent)">
      <div class="pl-name">+ ${t('createPlaylist')}</div>
    </button>
    ${(pls.playlists||[]).map(p => `
      <div class="playlist-card">
        <div class="pl-name">${p.Name}</div>
        <div class="pl-count">${p.TrackCount} ${t('tracks')}</div>
        <button class="pl-del" onclick="deletePlaylist(${p.PlaylistId})">×</button>
      </div>`).join('')}`;

  document.getElementById('newPlBtn').addEventListener('click', async () => {
    const name = prompt(t('playlistName'));
    if (!name) return;
    await fetch('/api/playlists', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name })
    });
    location.reload();
  });

  document.getElementById('favs').innerHTML = (fav.tracks||[]).length
    ? fav.tracks.map(s => `
        <a class="track-card" href="/song.html?id=${s.TrackId}">
          <img class="artwork" src="${s.ArtworkUrl}" alt="">
          <div class="title">${s.Title}</div>
          <div class="sub">${s.ArtistName}</div>
        </a>`).join('')
    : `<div class="empty" style="grid-column:1/-1"><div class="icon">💔</div><h3>${t('noFavorites')}</h3><p>${t('noFavoritesHint')}</p></div>`;

  document.getElementById('hist').innerHTML = (hist.tracks||[]).length
    ? hist.tracks.map(s => `
        <a class="track-card" href="/song.html?id=${s.TrackId}">
          <img class="artwork" src="${s.ArtworkUrl}" alt="">
          <div class="title">${s.Title}</div>
          <div class="sub">${s.ArtistName} · ${s.PlayCount}×</div>
        </a>`).join('')
    : `<div class="empty" style="grid-column:1/-1"><div class="icon">🎧</div><h3>${t('noHistory')}</h3><p>${t('noHistoryHint')}</p></div>`;
})();

async function deletePlaylist(id) {
  if (!confirm('Delete playlist?')) return;
  await fetch(`/api/playlists/${id}`, { method: 'DELETE' });
  location.reload();
}