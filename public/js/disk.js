(async function () {
  const id = getParam('id');
  const el = document.getElementById('content');
  el.innerHTML = `<p>⏳ ${t('loading')}</p>`;

  try {
    const data = await fetch(`/api/release/${id}`).then(r => r.json());
    if (data.error) {
      el.innerHTML = `<p class="error">${data.error}</p>`;
      return;
    }
    const sourceLabel = data.source === 'cache' ? t('fromCache') : t('fromMB');
    el.innerHTML = `
      <h1>💿 ${data.release.Title}</h1>
      <p class="meta">
        ${data.release.ReleaseYear || ''} · ${data.release.Format || ''}
        ${data.release.Label ? '· ' + data.release.Label : ''}
      </p>
      <p class="meta">${t('source')}: ${sourceLabel}</p>
      <h2>🎵 ${t('tracks')} (${data.tracks.length})</h2>
      ${data.tracks.length === 0
        ? `<p class="empty">${t('nothingFound')}</p>`
        : `<table>
            <tr>
              <th>#</th><th>${t('song')}</th>
              <th>${t('duration')}</th><th>${t('file')}</th>
            </tr>
            ${data.tracks.map(tr => `
              <tr>
                <td>${tr.TrackNumber}</td>
                <td><a href="/song.html?id=${tr.RecordingId}" style="color:#ffc857">${tr.Title}</a></td>
                <td>${formatDuration(tr.DurationSec)}</td>
                <td class="file-link">${tr.FileLink || ''}</td>
              </tr>`).join('')}
          </table>`}`;
  } catch (e) {
    el.innerHTML = `<p class="error">${e.message}</p>`;
  }
})();