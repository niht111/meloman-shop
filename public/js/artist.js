(async function () {
  await renderHeader('');
  const name = getParam('name');
  const content = document.getElementById('content');
  const data = await fetch(`/api/artist/${encodeURIComponent(name)}`).then(r => r.json());

  content.innerHTML = `
    <div class="song-hero">
      <div class="artist-card" style="cursor:default">
        <div class="avatar" style="font-size:6rem">${name.charAt(0).toUpperCase()}</div>
      </div>
      <div class="song-info">
        <h1>${name}</h1>
        <p class="meta">${t('topTracks')} · ${data.top.length} ${t('songs')}</p>
      </div>
    </div>
    <h2>${t('topTracks')}</h2>
    <div class="grid" id="top"></div>
    <h2>${t('discography')}</h2>
    <div class="grid" id="albums"></div>
  `;

  document.getElementById('top').innerHTML = data.top.map(s => `
    <a class="track-card" href="/song.html?id=${s.itunesId}">
      <img class="artwork" src="${s.artworkUrl}" alt="">
      <div class="title">${s.title}</div>
      <div class="sub">${s.albumName || ''}</div>
    </a>`).join('');

  document.getElementById('albums').innerHTML = data.albums.map(a => `
    <a class="album-card" href="/album.html?id=${a.albumId}">
      <img class="artwork" src="${a.artworkUrl}" alt="">
      <div class="title">${a.albumName}</div>
      <div class="sub">${a.releaseDate ? new Date(a.releaseDate).getFullYear() : ''}</div>
    </a>`).join('');
})();