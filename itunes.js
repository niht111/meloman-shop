const BASE = 'https://itunes.apple.com';

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`iTunes HTTP ${res.status}`);
  return res.json();
}

async function searchTracks(query, limit = 30) {
  const url = `${BASE}/search?term=${encodeURIComponent(query)}&media=music&entity=song&limit=${limit}`;
  const data = await fetchJson(url);
  return (data.results || []).filter(t => t.kind === 'song').map(normalizeTrack);
}

async function searchAlbums(query, limit = 12) {
  const url = `${BASE}/search?term=${encodeURIComponent(query)}&media=music&entity=album&limit=${limit}`;
  const data = await fetchJson(url);
  return (data.results || []).map(normalizeAlbum);
}

async function searchArtists(query, limit = 12) {
  const url = `${BASE}/search?term=${encodeURIComponent(query)}&media=music&entity=musicArtist&limit=${limit}`;
  const data = await fetchJson(url);
  return (data.results || []).map(normalizeArtist);
}

async function getArtistTop(artistName, limit = 20) {
  const url = `${BASE}/search?term=${encodeURIComponent(artistName)}&media=music&entity=song&limit=${limit * 2}`;
  const data = await fetchJson(url);
  return (data.results || [])
    .filter(t => t.kind === 'song' && t.artistName?.toLowerCase()
      .includes(artistName.toLowerCase().slice(0, 6)))
    .slice(0, limit).map(normalizeTrack);
}

async function getAlbumTracks(albumId) {
  const url = `${BASE}/lookup?id=${albumId}&entity=song`;
  const data = await fetchJson(url);
  return (data.results || []).filter(r => r.wrapperType === 'track').map(normalizeTrack);
}

function bigArtwork(url) {
  if (!url) return '';
  return url.replace('100x100bb', '600x600bb');
}

function normalizeTrack(t) {
  return {
    itunesId: String(t.trackId),
    title: t.trackName,
    artistName: t.artistName,
    artistId: t.artistId ? String(t.artistId) : null,
    albumName: t.collectionName,
    albumId: t.collectionId ? String(t.collectionId) : null,
    releaseDate: t.releaseDate,
    genre: t.primaryGenreName,
    durationMs: t.trackTimeMillis,
    artworkUrl: bigArtwork(t.artworkUrl100 || t.artworkUrl60 || t.artworkUrl30),
    previewUrl: t.previewUrl || null,
    trackViewUrl: t.trackViewUrl || null
  };
}

function normalizeAlbum(a) {
  return {
    albumId: String(a.collectionId),
    albumName: a.collectionName,
    artistName: a.artistName,
    artistId: a.artistId ? String(a.artistId) : null,
    releaseDate: a.releaseDate,
    genre: a.primaryGenreName,
    trackCount: a.trackCount,
    artworkUrl: bigArtwork(a.artworkUrl100),
    trackViewUrl: a.collectionViewUrl
  };
}

function normalizeArtist(a) {
  return {
    artistId: String(a.artistId),
    artistName: a.artistName,
    genre: a.primaryGenreName,
    artistLinkUrl: a.artistLinkUrl
  };
}

module.exports = {
  searchTracks, searchAlbums, searchArtists,
  getArtistTop, getAlbumTracks
};