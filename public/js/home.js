(async function () {
  await renderHeader('home');
  document.getElementById('lang' + (getLang() === 'en' ? 'En' : 'Ru')).classList.add('active');

  // Track of the day
  const randomBlock = document.getElementById('randomBlock');
  randomBlock.innerHTML = `<div class="loading"><div class="spinner"></div></div>`;
  try {
    const r = await fetch('/api/random').then(r => r.json());
    if (r.track) {
      const tr = r.track;
      randomBlock.innerHTML = `
        <a class="track-card" href="/song.html?id=${tr.TrackId}" style="max-width:240px">
          <img class="artwork" src="${tr.ArtworkUrl}" alt="">
          <div class="title">${tr.Title}</div>
          <div class="sub">${tr.ArtistName} · ${tr.AlbumName}</div>
        </a>`;
    } else {
      randomBlock.innerHTML = '';
    }
  } catch { randomBlock.innerHTML = ''; }

  // Popular (search for top artists)
  const popularBlock = document.getElementById('popular');
  popularBlock.innerHTML = `<div class="loading"><div class="spinner"></div></div>`;
  const seeds = ['The Weeknd', 'Taylor Swift', 'Drake', 'Billie Eilish', 'Ed Sheeran', 'Dua Lipa'];
  try {
    const results = await Promise.all(seeds.map(s =>
      fetch(`/api/search?q=${encodeURIComponent(s)}`).then(r => r.json())
    ));
    const all = results.flatMap(r => r.songs.slice(0, 1));
    popularBlock.innerHTML = all.map(tr => `
      <a class="track-card" href="/song.html?id=${tr.trackId}">
        <img class="artwork" src="${tr.artworkUrl}" alt="">
        <div class="title">${tr.title}</div>
        <div class="sub">${tr.artistName}</div>
        <button class="play-overlay" onclick="event.preventDefault(); playTrackFromSearch(event, ${JSON.stringify(tr).replace(/"/g,'&quot;')})" data-play-btn data-track-id="${tr.trackId}">▶</button>
      </a>`).join('');
  } catch { popularBlock.innerHTML = ''; }
})();

function playTrackFromSearch(event, track) {
  event.stopPropagation();
  event.preventDefault();
  // Convert camelCase -> PascalCase for consistency
  playTrack({
    TrackId: track.trackId,
    Title: track.title,
    ArtistName: track.artistName,
    ArtworkUrl: track.artworkUrl,
    PreviewUrl: track.previewUrl,
    DurationMs: track.durationMs
  });(async function () {
  await renderHeader('home');
  document.getElementById('lang' + (getLang() === 'en' ? 'En' : 'Ru')).classList.add('active');

  // Track of the day
  const randomBlock = document.getElementById('randomBlock');
  randomBlock.innerHTML = `<div class="loading"><div class="spinner"></div></div>`;
  try {
    const r = await fetch('/api/random').then(r => r.json());
    if (r.track) {
      const tr = r.track;
      randomBlock.innerHTML = `
        <div class="song-hero" style="margin-bottom:0">
          <div class="vinyl-wrap" style="width:240px;height:240px">
            <div class="vinyl" id="homeVinyl">
              <img class="vinyl-artwork" src="${tr.ArtworkUrl}" alt="">
              <div class="vinyl-label"></div>
            </div>
          </div>
          <div class="song-info">
            <h1 style="font-size:2rem"><a href="/song.html?id=${tr.TrackId}" style="color:inherit">${tr.Title}</a></h1>
            <p class="artist-line">${tr.ArtistName} · ${tr.AlbumName || ''}</p>
            <div class="song-actions">
              <button class="btn-primary" onclick='playHomeTrack(${JSON.stringify(tr).replace(/'/g, "\\'")})'>
                <span>▶</span> ${t('playNow')}
              </button>
              <a class="btn-secondary" href="/song.html?id=${tr.TrackId}">${t('song')} →</a>
            </div>
          </div>
        </div>`;
    } else randomBlock.innerHTML = '';
  } catch { randomBlock.innerHTML = ''; }

  // Genres
  const colors = {
    'Pop':'#e13300','Rock':'#ba5d07','Hip-Hop':'#8d67ab',
    'Jazz':'#777777','Electronic':'#27856a','Classical':'#7d4b32',
    'R&B':'#dc148c'
  };
  const genres = await fetch('/api/genres').then(r => r.json());
  document.getElementById('genres').innerHTML = genres.genres.map(g => `
    <a class="genre-card" href="/search.html?q=${encodeURIComponent(g)}"
       style="background:${colors[g] || '#333'}">
      ${g}
    </a>`).join('');

  // Popular
  const popularBlock = document.getElementById('popular');
  popularBlock.innerHTML = `<div class="loading"><div class="spinner"></div></div>`;
  const seeds = ['The Weeknd', 'Taylor Swift', 'Drake', 'Billie Eilish', 'Ed Sheeran', 'Dua Lipa'];
  try {
    const results = await Promise.all(seeds.map(s =>
      fetch(`/api/search?q=${encodeURIComponent(s)}`).then(r => r.json())
    ));
    const all = results.flatMap(r => r.songs.slice(0, 1)).filter(t => t.previewUrl);
    popularBlock.innerHTML = all.map(tr => `
      <a class="track-card" href="/song.html?id=${tr.trackId}">
        <img class="artwork" src="${tr.artworkUrl}" alt="">
        <div class="title">${tr.title}</div>
        <div class="sub">${tr.artistName}</div>
        <button class="play-overlay" data-play-btn data-track-id="${tr.trackId}"
          onclick='event.preventDefault();event.stopPropagation();playHomeTrack(${JSON.stringify({...tr, TrackId: tr.trackId, Title: tr.title, ArtistName: tr.artistName, ArtworkUrl: tr.artworkUrl, PreviewUrl: tr.previewUrl, DurationMs: tr.durationMs}).replace(/'/g,"\\'")})'>▶</button>
      </a>`).join('');
  } catch { popularBlock.innerHTML = ''; }
})();

function playHomeTrack(track) {
  playTrack({
    TrackId: track.TrackId || track.trackId,
    Title: track.Title || track.title,
    ArtistName: track.ArtistName || track.artistName,
    ArtworkUrl: track.ArtworkUrl || track.artworkUrl,
    PreviewUrl: track.PreviewUrl || track.previewUrl,
    DurationMs: track.DurationMs || track.durationMs
  });
}
}