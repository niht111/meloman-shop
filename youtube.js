// Поиск YouTube video ID для трека без API-ключа
// Используем публичный endpoint поиска через скрапинг легкой страницы

async function findYouTubeVideoId(artist, title) {
  const query = encodeURIComponent(`${artist} ${title} official audio`);
  const url = `https://www.youtube.com/results?search_query=${query}`;

  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) ' +
                    'AppleWebKit/537.36 (KHTML, like Gecko) ' +
                    'Chrome/120.0.0.0 Safari/537.36'
    }
  });
  const html = await res.text();

  // Ищем первый videoId в JSON внутри HTML
  const match = html.match(/"videoId":"([a-zA-Z0-9_-]{11})"/);
  if (match) return match[1];

  // Запасной паттерн
  const match2 = html.match(/\/watch\?v=([a-zA-Z0-9_-]{11})/);
  return match2 ? match2[1] : null;
}

module.exports = { findYouTubeVideoId };