(async function () {
  await renderHeader('');
  const id = getParam('id');
  const content = document.getElementById('content');
  const data = await fetch(`/api/album/${id}`).then(r => r.json());
  if (!data.tracks.length) {
    content.innerHTML = `<div class="empty"><h3>Album not found</h3></div>`;
    return;
  }
  const first = data.tracks[0];
  const year = first.releaseDate ? new Date(first.releaseDate).getFullYear() : '';

  content.innerHTML = `
    <div class="song-hero">
      <div class="vinyl-wrap">
        <div class="vinyl" id="vinyl">
          <img class="vinyl-artwork" src="${first.artworkUrl}" alt="">
          <div class="vinyl-label"></div>
        </div>
      </div>
      <div class="song-info">
        <h1>${first.albumName}</h1>
        <p class="artist-line">
          <a href="/artist.html?name=${encodeURIComponent(first.artistName)}">${first.artistName}</a>
        </p>
        <div class="meta-chips">
          <span class="chip">📅 ${year}</span>
          <span class="chip">🎵 ${data.tracks.length} ${t('songs')}</span>
        </div>
      </div>
    </div>
    <h2>${t('tracks')}</h2>
    <div id="tracks" class="grid"></div>
  `;

  document.getElementById('tracks').innerHTML = data.tracks.map(s => `
    <a class="track-card" href="/song.html?id=${s.itunesId}">
      <img class="artwork" src="${s.artworkUrl}" alt="">
      <div class="title">${s.title}</div>
      <div class="sub">${formatTime(s.durationMs / 1000)}</div>
    </a>`).join('');
})();