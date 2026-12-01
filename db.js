const Database = require('better-sqlite3');
const path = require('path');

const db = new Database(path.join(__dirname, 'meloman.db'));
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS Users (
    UserId INTEGER PRIMARY KEY AUTOINCREMENT,
    Login TEXT NOT NULL UNIQUE,
    Email TEXT UNIQUE,
    PasswordHash TEXT NOT NULL,
    DisplayName TEXT,
    AvatarColor TEXT DEFAULT '#1db954',
    Bio TEXT DEFAULT '',
    IsVerified INTEGER DEFAULT 0,
    VerifyCode TEXT,
    VerifyCodeExpires TEXT,
    CreatedAt TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS Tracks (
    TrackId INTEGER PRIMARY KEY AUTOINCREMENT,
    ITunesId TEXT UNIQUE,
    Title TEXT NOT NULL,
    ArtistName TEXT,
    ArtistId TEXT,
    AlbumName TEXT,
    AlbumId TEXT,
    ReleaseDate TEXT,
    Genre TEXT,
    DurationMs INTEGER,
    ArtworkUrl TEXT,
    PreviewUrl TEXT,
    TrackViewUrl TEXT,
    YouTubeId TEXT,
    CachedAt TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS Favorites (
    UserId INTEGER NOT NULL,
    TrackId INTEGER NOT NULL,
    AddedAt TEXT DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (UserId, TrackId),
    FOREIGN KEY (UserId) REFERENCES Users(UserId),
    FOREIGN KEY (TrackId) REFERENCES Tracks(TrackId)
  );

  CREATE TABLE IF NOT EXISTS History (
    HistoryId INTEGER PRIMARY KEY AUTOINCREMENT,
    UserId INTEGER NOT NULL,
    TrackId INTEGER NOT NULL,
    PlayedAt TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (UserId) REFERENCES Users(UserId),
    FOREIGN KEY (TrackId) REFERENCES Tracks(TrackId)
  );

  CREATE TABLE IF NOT EXISTS Playlists (
    PlaylistId INTEGER PRIMARY KEY AUTOINCREMENT,
    UserId INTEGER NOT NULL,
    Name TEXT NOT NULL,
    CreatedAt TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (UserId) REFERENCES Users(UserId)
  );

  CREATE TABLE IF NOT EXISTS PlaylistTracks (
    PlaylistId INTEGER NOT NULL,
    TrackId INTEGER NOT NULL,
    AddedAt TEXT DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (PlaylistId, TrackId),
    FOREIGN KEY (PlaylistId) REFERENCES Playlists(PlaylistId),
    FOREIGN KEY (TrackId) REFERENCES Tracks(TrackId)
  );

  CREATE INDEX IF NOT EXISTS idx_track_title ON Tracks(Title);
  CREATE INDEX IF NOT EXISTS idx_history_user ON History(UserId);
`);

try {
  const cols = db.prepare("PRAGMA table_info(Users)").all().map(c => c.name);
  if (!cols.includes('Bio')) db.exec("ALTER TABLE Users ADD COLUMN Bio TEXT DEFAULT ''");
  if (!cols.includes('IsVerified')) db.exec("ALTER TABLE Users ADD COLUMN IsVerified INTEGER DEFAULT 0");
  const tcols = db.prepare("PRAGMA table_info(Tracks)").all().map(c => c.name);
  if (!tcols.includes('YouTubeId')) db.exec("ALTER TABLE Tracks ADD COLUMN YouTubeId TEXT");
} catch {}

console.log('✅ Database ready');
module.exports = db;