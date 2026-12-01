(async function () {
  await renderHeader('favorites');
  const content = document.getElementById('content');
  const me = await fetch('/api/me').then(r => r.json());
  if (!me.loggedIn) {
    content.innerHTML = `<div class="empty"><div class="icon">🔒</div><h3>${t('needLogin')}</h3>
      <p style="margin-top:16px"><a href="/login.html" class="btn-primary">${t('login')}</a></p></div>`;
    return;
  }
  const fav = await fetch('/api/favorites').then(r => r.json());
  if (!fav.tracks || fav.tracks.length === 0) {
    content.innerHTML = `
      <h1>❤ ${t('favTracks')}</h1>
      <div class="empty">
        <div class="icon">💔</div>
        <h3>${t('noFavorites')}</h3>
        <p>${t('noFavoritesHint')}</p>
      </div>`;
    return;
  }
  content.innerHTML = `
    <h1>❤ ${t('favTracks')} (${fav.tracks.length})</h1>
    <div class="grid">${fav.tracks.map(s => `
      <a class="track-card" href="/song.html?id=${s.TrackId}">
        <img class="artwork" src="${s.ArtworkUrl}" alt="">
        <div class="title">${s.Title}</div>
        <div class="sub">${s.ArtistName}</div>
        <button class="play-overlay" data-play-btn data-track-id="${s.TrackId}"
          onclick='event.preventDefault();event.stopPropagation();playTrack(${JSON.stringify({
            TrackId: s.TrackId, Title: s.Title, ArtistName: s.ArtistName,
            ArtworkUrl: s.ArtworkUrl, PreviewUrl: s.PreviewUrl, DurationMs: s.DurationMs
          }).replace(/'/g,"\\'")})'>▶</button>
      </a>`).join('')}</div>`;
})();