require('dotenv').config();
const express = require('express');
const cookieParser = require('cookie-parser');
const crypto = require('crypto');
const path = require('path');
const https = require('https');
const db = require('./db');
const itunes = require('./itunes');
const mailer = require('./mailer');
const { findYouTubeVideoId } = require('./youtube');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

const hash = pwd => crypto.createHash('sha256').update(pwd).digest('hex');
const isEmail = e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

function validatePassword(pwd) {
  if (!pwd || pwd.length < 8) return 'Password must be at least 8 characters';
  if (!/[A-Z]/.test(pwd)) return 'Password must contain an uppercase letter';
  if (!/[a-z]/.test(pwd)) return 'Password must contain a lowercase letter';
  if (!/[0-9]/.test(pwd)) return 'Password must contain a digit';
  if (!/[^A-Za-z0-9]/.test(pwd)) return 'Password must contain a special character';
  return null;
}

function getUid(req) { return req.cookies.uid ? parseInt(req.cookies.uid) : null; }

const COOKIE_OPTS = {
  httpOnly: true,
  sameSite: 'lax',
  maxAge: 30 * 24 * 3600 * 1000
};

// ==================== AUTH ====================

app.post('/api/register/request', async (req, res) => {
  try {
    const { login, email, password, displayName } = req.body;

    if (!login || login.length < 3)
      return res.status(400).json({ error: 'Login must be at least 3 characters' });
    if (!email || !isEmail(email))
      return res.status(400).json({ error: 'Invalid email' });

    const pwdErr = validatePassword(password);
    if (pwdErr) return res.status(400).json({ error: pwdErr });

    const existsLogin = db.prepare('SELECT 1 FROM Users WHERE Login=?').get(login);
    if (existsLogin) return res.status(400).json({ error: 'Login already taken' });
    const existsEmail = db.prepare('SELECT 1 FROM Users WHERE Email=?').get(email);
    if (existsEmail) return res.status(400).json({ error: 'Email already taken' });

    const code = String(Math.floor(100000 + Math.random() * 900000));
    const expires = new Date(Date.now() + 15 * 60 * 1000).toISOString();
    const colors = ['#1db954', '#ffc857', '#ff6b9d', '#6bcfff', '#a67cff'];

    db.prepare(`INSERT INTO Users(Login,Email,PasswordHash,DisplayName,AvatarColor,
                                  IsVerified,VerifyCode,VerifyCodeExpires)
                VALUES (?,?,?,?,?,0,?,?)`)
      .run(login, email, hash(password), displayName || login,
           colors[Math.floor(Math.random() * colors.length)], code, expires);

    await mailer.sendVerificationCode(email, code, login);

    res.json({
      ok: true,
      message: `Verification code sent to ${email}. Check your inbox (and spam folder).`
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({
      error: 'Could not send email. ' +
        (err.message.includes('SMTP') ? 'Check .env SMTP settings.' : err.message)
    });
  }
});

app.post('/api/register/verify', (req, res) => {
  try {
    const { login, code } = req.body;
    const user = db.prepare('SELECT * FROM Users WHERE Login=?').get(login);
    if (!user) return res.status(400).json({ error: 'User not found' });
    if (user.IsVerified) return res.status(400).json({ error: 'Already verified' });
    if (user.VerifyCode !== code)
      return res.status(400).json({ error: 'Invalid code. Check the email again.' });
    if (user.VerifyCodeExpires && new Date(user.VerifyCodeExpires) < new Date())
      return res.status(400).json({ error: 'Code expired. Request a new one.' });

    db.prepare('UPDATE Users SET IsVerified=1, VerifyCode=NULL, VerifyCodeExpires=NULL WHERE UserId=?')
      .run(user.UserId);
    res.cookie('uid', user.UserId, COOKIE_OPTS);
    res.json({
      ok: true,
      message: 'Account verified!',
      user: {
        UserId: user.UserId, Login: user.Login,
        DisplayName: user.DisplayName, AvatarColor: user.AvatarColor
      }
    });
  } catch (err) {
    console.error('Verify error:', err);
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/register/resend', async (req, res) => {
  const { login } = req.body;
  const user = db.prepare('SELECT * FROM Users WHERE Login=? AND IsVerified=0').get(login);
  if (!user) return res.status(400).json({ error: 'User not found or already verified' });
  const code = String(Math.floor(100000 + Math.random() * 900000));
  const expires = new Date(Date.now() + 15 * 60 * 1000).toISOString();
  db.prepare('UPDATE Users SET VerifyCode=?, VerifyCodeExpires=? WHERE UserId=?')
    .run(code, expires, user.UserId);
  try {
    await mailer.sendVerificationCode(user.Email, code, user.Login);
    res.json({ ok: true, message: `New code sent to ${user.Email}` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/login', (req, res) => {
  try {
    const { login, password } = req.body;
    if (!login || !password)
      return res.status(400).json({ error: 'Login and password required' });

    const user = db.prepare(
      'SELECT * FROM Users WHERE (Login=? OR Email=?) AND PasswordHash=?'
    ).get(login, login, hash(password));

    if (!user) return res.status(401).json({ error: 'Invalid credentials' });
    if (!user.IsVerified)
      return res.status(401).json({
        error: 'Please verify your email first',
        needsVerification: true,
        login: user.Login
      });

    res.cookie('uid', user.UserId, COOKIE_OPTS);
    res.json({
      ok: true,
      user: {
        UserId: user.UserId, Login: user.Login,
        DisplayName: user.DisplayName, AvatarColor: user.AvatarColor
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/logout', (req, res) => {
  res.clearCookie('uid', { sameSite: 'lax' });
  res.json({ ok: true });
});

app.get('/api/me', (req, res) => {
  const uid = getUid(req);
  if (!uid) return res.json({ loggedIn: false });
  const user = db.prepare('SELECT * FROM Users WHERE UserId=?').get(uid);
  if (!user) return res.json({ loggedIn: false });
  const favCount = db.prepare('SELECT COUNT(*) c FROM Favorites WHERE UserId=?').get(uid).c;
  const playCount = db.prepare('SELECT COUNT(*) c FROM History WHERE UserId=?').get(uid).c;
  res.json({
    loggedIn: true,
    user: {
      UserId: user.UserId, Login: user.Login, Email: user.Email,
      DisplayName: user.DisplayName, AvatarColor: user.AvatarColor,
      Bio: user.Bio, CreatedAt: user.CreatedAt
    },
    favCount, playCount
  });
});

// ==================== PROFILE ====================
app.put('/api/profile', (req, res) => {
  const uid = getUid(req);
  if (!uid) return res.status(401).json({ error: 'Login required' });
  const { displayName, bio, avatarColor } = req.body;
  db.prepare('UPDATE Users SET DisplayName=?, Bio=?, AvatarColor=? WHERE UserId=?')
    .run(displayName || '', bio || '', avatarColor || '#1db954', uid);
  res.json({ ok: true });
});

app.post('/api/profile/password', (req, res) => {
  const uid = getUid(req);
  if (!uid) return res.status(401).json({ error: 'Login required' });
  const { oldPassword, newPassword } = req.body;
  const user = db.prepare('SELECT PasswordHash FROM Users WHERE UserId=?').get(uid);
  if (user.PasswordHash !== hash(oldPassword))
    return res.status(400).json({ error: 'Current password is incorrect' });
  const pwdErr = validatePassword(newPassword);
  if (pwdErr) return res.status(400).json({ error: pwdErr });
  db.prepare('UPDATE Users SET PasswordHash=? WHERE UserId=?').run(hash(newPassword), uid);
  res.json({ ok: true });
});

app.get('/api/profile/stats', (req, res) => {
  const uid = getUid(req);
  if (!uid) return res.status(401).json({ error: 'Login required' });
  const topArtists = db.prepare(`
    SELECT t.ArtistName, COUNT(*) as plays
    FROM History h JOIN Tracks t ON t.TrackId = h.TrackId
    WHERE h.UserId = ? GROUP BY t.ArtistName ORDER BY plays DESC LIMIT 5
  `).all(uid);
  const topGenres = db.prepare(`
    SELECT t.Genre, COUNT(*) as plays
    FROM History h JOIN Tracks t ON t.TrackId = h.TrackId
    WHERE h.UserId = ? AND t.Genre IS NOT NULL
    GROUP BY t.Genre ORDER BY plays DESC LIMIT 5
  `).all(uid);
  const totalPlays = db.prepare('SELECT COUNT(*) c FROM History WHERE UserId=?').get(uid).c;
  const totalMinutes = Math.round(db.prepare(`
    SELECT COALESCE(SUM(t.DurationMs),0)/60000 as m
    FROM History h JOIN Tracks t ON t.TrackId = h.TrackId WHERE h.UserId = ?
  `).get(uid).m);
  const totalFavs = db.prepare('SELECT COUNT(*) c FROM Favorites WHERE UserId=?').get(uid).c;
  res.json({ topArtists, topGenres, totalPlays, totalMinutes, totalFavs });
});

app.get('/api/profile/export', (req, res) => {
  const uid = getUid(req);
  if (!uid) return res.status(401).json({ error: 'Login required' });
  const user = db.prepare('SELECT Login,Email,DisplayName,Bio,CreatedAt FROM Users WHERE UserId=?').get(uid);
  const favorites = db.prepare(`
    SELECT t.Title, t.ArtistName, t.AlbumName, f.AddedAt
    FROM Favorites f JOIN Tracks t ON t.TrackId = f.TrackId WHERE f.UserId = ?
  `).all(uid);
  const history = db.prepare(`
    SELECT t.Title, t.ArtistName, h.PlayedAt
    FROM History h JOIN Tracks t ON t.TrackId = h.TrackId
    WHERE h.UserId = ? ORDER BY h.PlayedAt DESC
  `).all(uid);
  const playlists = db.prepare('SELECT * FROM Playlists WHERE UserId=?').all(uid);
  res.setHeader('Content-Disposition', `attachment; filename="meloman-${user.Login}.json"`);
  res.json({ user, favorites, history, playlists, exportedAt: new Date().toISOString() });
});

// ==================== SEARCH ====================
app.get('/api/search', async (req, res) => {
  const q = (req.query.q || '').trim();
  if (!q) return res.json({ songs: [], albums: [], artists: [] });
  try {
    const [songs, albums, artists] = await Promise.all([
      itunes.searchTracks(q, 30),
      itunes.searchAlbums(q, 8),
      itunes.searchArtists(q, 6)
    ]);
    const insert = db.prepare(`
      INSERT OR IGNORE INTO Tracks(
        ITunesId,Title,ArtistName,ArtistId,AlbumName,AlbumId,
        ReleaseDate,Genre,DurationMs,ArtworkUrl,PreviewUrl,TrackViewUrl
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
    `);
    const tx = db.transaction(() => {
      for (const s of songs) {
        insert.run(s.itunesId, s.title, s.artistName, s.artistId,
          s.albumName, s.albumId, s.releaseDate, s.genre,
          s.durationMs, s.artworkUrl, s.previewUrl, s.trackViewUrl);
      }
    });
    tx();
    const ids = songs.map(s => s.itunesId);
    if (ids.length === 0) return res.json({ songs: [], albums, artists });
    const ph = ids.map(() => '?').join(',');
    const cached = db.prepare(`SELECT * FROM Tracks WHERE ITunesId IN (${ph})`).all(...ids);
    const map = new Map(cached.map(c => [c.ITunesId, c]));
    const merged = songs.map(s => ({ ...s, trackId: map.get(s.itunesId)?.TrackId }));
    res.json({ songs: merged, albums, artists });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Search failed', detail: err.message });
  }
});

// ==================== TRACK + YOUTUBE ====================
app.get('/api/track/:id', async (req, res) => {
  const track = db.prepare('SELECT * FROM Tracks WHERE TrackId=?').get(req.params.id);
  if (!track) return res.status(404).json({ error: 'Track not found' });

  const similar = db.prepare(`
    SELECT * FROM Tracks WHERE ArtistName = ? AND TrackId != ?
    ORDER BY RANDOM() LIMIT 6
  `).all(track.ArtistName, track.TrackId);

  const uid = getUid(req);
  let isFav = false;
  if (uid) {
    isFav = !!db.prepare('SELECT 1 FROM Favorites WHERE UserId=? AND TrackId=?')
      .get(uid, track.TrackId);
  }
  const playCount = db.prepare('SELECT COUNT(*) c FROM History WHERE TrackId=?')
    .get(track.TrackId).c;

  // Ищем YouTube video ID (с кэшем в БД)
  let youtubeId = track.YouTubeId;
  if (!youtubeId) {
    try {
      youtubeId = await findYouTubeVideoId(track.ArtistName, track.Title);
      if (youtubeId) {
        db.prepare('UPDATE Tracks SET YouTubeId=? WHERE TrackId=?')
          .run(youtubeId, track.TrackId);
      }
    } catch (e) {
      console.warn('YouTube lookup failed:', e.message);
    }
  }

  res.json({ track, similar, isFavorite: isFav, playCount, youtubeId });
});

// ==================== ARTIST / ALBUM ====================
app.get('/api/artist/:name', async (req, res) => {
  try {
    const top = await itunes.getArtistTop(req.params.name, 20);
    const albums = await itunes.searchAlbums(req.params.name, 12);
    res.json({ name: req.params.name, top, albums });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/album/:id', async (req, res) => {
  try {
    const tracks = await itunes.getAlbumTracks(req.params.id);
    res.json({ albumId: req.params.id, tracks });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ==================== FAVORITES ====================
app.post('/api/favorite/:trackId', (req, res) => {
  const uid = getUid(req);
  if (!uid) return res.status(401).json({ error: 'Login required' });
  const { trackId } = req.params;
  const existing = db.prepare('SELECT 1 FROM Favorites WHERE UserId=? AND TrackId=?').get(uid, trackId);
  if (existing) {
    db.prepare('DELETE FROM Favorites WHERE UserId=? AND TrackId=?').run(uid, trackId);
    res.json({ ok: true, isFavorite: false });
  } else {
    db.prepare('INSERT INTO Favorites(UserId,TrackId) VALUES (?,?)').run(uid, trackId);
    res.json({ ok: true, isFavorite: true });
  }
});

app.get('/api/favorites', (req, res) => {
  const uid = getUid(req);
  if (!uid) return res.status(401).json({ error: 'Login required' });
  const rows = db.prepare(`
    SELECT t.*, f.AddedAt FROM Favorites f
    JOIN Tracks t ON t.TrackId = f.TrackId
    WHERE f.UserId = ? ORDER BY f.AddedAt DESC
  `).all(uid);
  res.json({ tracks: rows });
});

// ==================== HISTORY ====================
app.post('/api/history/:trackId', (req, res) => {
  const uid = getUid(req);
  if (!uid) return res.json({ ok: false, reason: 'anonymous' });
  db.prepare('INSERT INTO History(UserId,TrackId) VALUES (?,?)').run(uid, req.params.trackId);
  res.json({ ok: true });
});

app.get('/api/history', (req, res) => {
  const uid = getUid(req);
  if (!uid) return res.status(401).json({ error: 'Login required' });
  const rows = db.prepare(`
    SELECT t.*, h.LastPlayed, h.PlayCount FROM Tracks t
    JOIN (
      SELECT TrackId, MAX(PlayedAt) as LastPlayed, COUNT(*) as PlayCount
      FROM History WHERE UserId = ? GROUP BY TrackId
    ) h ON h.TrackId = t.TrackId
    ORDER BY h.LastPlayed DESC LIMIT 50
  `).all(uid);
  res.json({ tracks: rows });
});

// ==================== PLAYLISTS ====================
app.get('/api/playlists', (req, res) => {
  const uid = getUid(req);
  if (!uid) return res.status(401).json({ error: 'Login required' });
  const rows = db.prepare(`
    SELECT p.*, (SELECT COUNT(*) FROM PlaylistTracks WHERE PlaylistId = p.PlaylistId) as TrackCount
    FROM Playlists p WHERE p.UserId = ? ORDER BY p.CreatedAt DESC
  `).all(uid);
  res.json({ playlists: rows });
});

app.post('/api/playlists', (req, res) => {
  const uid = getUid(req);
  if (!uid) return res.status(401).json({ error: 'Login required' });
  const { name } = req.body;
  if (!name || !name.trim()) return res.status(400).json({ error: 'Name required' });
  const info = db.prepare('INSERT INTO Playlists(UserId,Name) VALUES (?,?)').run(uid, name.trim());
  res.json({ ok: true, PlaylistId: info.lastInsertRowid });
});

app.post('/api/playlists/:id/track/:trackId', (req, res) => {
  const uid = getUid(req);
  if (!uid) return res.status(401).json({ error: 'Login required' });
  const pl = db.prepare('SELECT 1 FROM Playlists WHERE PlaylistId=? AND UserId=?').get(req.params.id, uid);
  if (!pl) return res.status(403).json({ error: 'Not your playlist' });
  db.prepare('INSERT OR IGNORE INTO PlaylistTracks(PlaylistId,TrackId) VALUES (?,?)')
    .run(req.params.id, req.params.trackId);
  res.json({ ok: true });
});

app.delete('/api/playlists/:id', (req, res) => {
  const uid = getUid(req);
  if (!uid) return res.status(401).json({ error: 'Login required' });
  db.prepare('DELETE FROM Playlists WHERE PlaylistId=? AND UserId=?').run(req.params.id, uid);
  res.json({ ok: true });
});

// ==================== DOWNLOAD ====================
app.get('/api/download/:id', (req, res) => {
  const track = db.prepare('SELECT * FROM Tracks WHERE TrackId=?').get(req.params.id);
  if (!track || !track.PreviewUrl)
    return res.status(404).json({ error: 'No audio file available' });

  https.get(track.PreviewUrl, audioStream => {
    const safeName = `${track.ArtistName} - ${track.Title}.m4a`.replace(/[^\w\s\-\.]/g, '_');
    res.setHeader('Content-Type', 'audio/mp4');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
    audioStream.pipe(res);
  }).on('error', err => {
    console.error('Download error', err);
    res.status(500).json({ error: 'Download failed' });
  });
});

// ==================== RANDOM / GENRES ====================
app.get('/api/random', async (req, res) => {
  const seeds = ['Queen', 'The Beatles', 'Michael Jackson', 'Nirvana', 'Coldplay',
                 'Daft Punk', 'Adele', 'Radiohead', 'Billie Eilish', 'The Weeknd'];
  const seed = seeds[Math.floor(Math.random() * seeds.length)];
  try {
    const tracks = await itunes.searchTracks(seed, 25);
    if (!tracks.length) return res.json({ track: null });
    const pick = tracks[Math.floor(Math.random() * tracks.length)];
    db.prepare(`INSERT OR IGNORE INTO Tracks(
      ITunesId,Title,ArtistName,ArtistId,AlbumName,AlbumId,
      ReleaseDate,Genre,DurationMs,ArtworkUrl,PreviewUrl,TrackViewUrl
    ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`)
      .run(pick.itunesId, pick.title, pick.artistName, pick.artistId,
        pick.albumName, pick.albumId, pick.releaseDate, pick.genre,
        pick.durationMs, pick.artworkUrl, pick.previewUrl, pick.trackViewUrl);
    const saved = db.prepare('SELECT * FROM Tracks WHERE ITunesId=?').get(pick.itunesId);
    res.json({ track: saved });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/genres', (req, res) => {
  res.json({ genres: ['Pop', 'Rock', 'Hip-Hop', 'Jazz', 'Electronic', 'Classical', 'R&B'] });
});

// SPA fallback
app.use((req, res, next) => {
  if (req.path.startsWith('/api/')) return next();
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`🎵 Meloman Shop → http://localhost:${PORT}`);
  console.log(`📧 SMTP: ${process.env.SMTP_USER || '❌ NOT CONFIGURED'}`);
});