(async function () {
  await renderHeader('search');
  document.getElementById('lang' + (getLang() === 'en' ? 'En' : 'Ru')).classList.add('active');

  const q = getParam('q') || '';
  document.getElementById('searchInput').value = q;
  const results = document.getElementById('results');

  if (!q) {
    results.innerHTML = `
      <div class="empty">
        <div class="icon">🎵</div>
        <h3>${t('searchHint')}</h3>
      </div>`;
    return;
  }

  results.innerHTML = `<div class="loading"><div class="spinner"></div></div>`;
  const data = await fetch(`/api/search?q=${encodeURIComponent(q)}`).then(r => r.json());

  let html = '';

  if (data.songs.length) {
    html += `<h2>${t('songs')}</h2><div class="grid">`;
    html += data.songs.map(s => trackCard(s)).join('');
    html += `</div>`;
  }
  if (data.albums.length) {
    html += `<h2>${t('albums')}</h2><div class="grid">`;
    html += data.albums.map(a => `
      <a class="album-card" href="/album.html?id=${a.albumId}">
        <img class="artwork" src="${a.artworkUrl}" alt="">
        <div class="title">${a.albumName}</div>
        <div class="sub">${a.artistName}</div>
      </a>`).join('');
    html += `</div>`;
  }
  if (data.artists.length) {
    html += `<h2>${t('artists')}</h2><div class="grid">`;
    html += data.artists.map(a => `
      <a class="artist-card" href="/artist.html?name=${encodeURIComponent(a.artistName)}">
        <div class="avatar">${a.artistName.charAt(0).toUpperCase()}</div>
        <div class="title">${a.artistName}</div>
        <div class="sub">${a.genre || ''}</div>
      </a>`).join('');
    html += `</div>`;
  }

  if (!html) {
    html = `
      <div class="empty">
        <div class="icon">🔍</div>
        <h3>${t('noResults')}</h3>
        <p>${t('noResultsHint')}</p>
      </div>`;
  }
  results.innerHTML = html;
})();

function trackCard(s) {
  return `
    <a class="track-card" href="/song.html?id=${s.trackId || ''}">
      <img class="artwork" src="${s.artworkUrl}" alt="">
      <div class="title">${s.title}</div>
      <div class="sub">${s.artistName}</div>
      <button class="play-overlay" data-play-btn data-track-id="${s.trackId}"
        onclick="playSearchTrack(event, '${s.itunesId}')">▶</button>
    </a>`;
}

function playSearchTrack(event, itunesId) {
  event.preventDefault();
  event.stopPropagation();
  // Найти в уже загруженных (или запросить)
  fetch(`/api/search?q=${encodeURIComponent(document.getElementById('searchInput').value)}`)
    .then(r => r.json())
    .then(data => {
      const s = data.songs.find(x => x.itunesId === itunesId);
      if (s) playTrack({
        TrackId: s.trackId,
        Title: s.title,
        ArtistName: s.artistName,
        ArtworkUrl: s.artworkUrl,
        PreviewUrl: s.previewUrl,
        DurationMs: s.durationMs
      });
    });
}