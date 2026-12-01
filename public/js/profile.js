(async function () {
  await renderHeader('profile');
  const content = document.getElementById('content');
  const me = await fetch('/api/me').then(r => r.json());
  if (!me.loggedIn) {
    content.innerHTML = `<div class="empty"><div class="icon">🔒</div><h3>${t('needLogin')}</h3></div>`;
    return;
  }
  const u = me.user;
  const stats = await fetch('/api/profile/stats').then(r => r.json());
  const created = u.CreatedAt ? new Date(u.CreatedAt).toLocaleDateString() : '—';

  content.innerHTML = `
    <div class="profile-header">
      <div class="avatar-big" style="background:${u.AvatarColor}">
        ${(u.DisplayName || u.Login).charAt(0).toUpperCase()}
      </div>
      <div class="profile-info">
        <h1>${u.DisplayName || u.Login}</h1>
        <p class="meta">@${u.Login} · ${u.Email || ''}</p>
        <p class="meta">${t('createdAt')}: ${created}</p>
        ${u.Bio ? `<p class="meta" style="margin-top:8px">${u.Bio}</p>` : ''}
      </div>
    </div>

    <h2>📊 Statistics</h2>
    <div class="stats-grid">
      <div class="stat-card"><div class="num">${stats.totalFavs}</div><div class="label">${t('totalFavs')}</div></div>
      <div class="stat-card"><div class="num">${stats.totalPlays}</div><div class="label">${t('totalPlays')}</div></div>
      <div class="stat-card"><div class="num">${stats.totalMinutes}</div><div class="label">${t('totalMinutes')}</div></div>
    </div>

    <div class="two-col">
      <div>
        <h2>🎤 ${t('topArtists')}</h2>
        ${stats.topArtists.length
          ? stats.topArtists.map(a => `
              <div class="stat-card" style="display:flex;justify-content:space-between;text-align:left">
                <span>${a.ArtistName}</span><span style="color:var(--accent)">${a.plays}×</span>
              </div>`).join('')
          : `<p class="meta">—</p>`}
      </div>
      <div>
        <h2>🎵 ${t('topGenres')}</h2>
        ${stats.topGenres.length
          ? stats.topGenres.map(g => `
              <div class="stat-card" style="display:flex;justify-content:space-between;text-align:left">
                <span>${g.Genre}</span><span style="color:var(--accent)">${g.plays}×</span>
              </div>`).join('')
          : `<p class="meta">—</p>`}
      </div>
    </div>

    <h2>✏ ${t('editProfile')}</h2>
    <form class="edit-form" id="editForm">
      <div class="form-group">
        <label data-i18n="displayName">Display name</label>
        <input name="displayName" value="${u.DisplayName || ''}">
      </div>
      <div class="form-group">
        <label data-i18n="bio">Bio</label>
        <input name="bio" value="${u.Bio || ''}">
      </div>
      <div class="form-group">
        <label>Avatar color</label>
        <input name="avatarColor" type="color" value="${u.AvatarColor}" style="height:48px">
      </div>
      <button type="submit" class="btn-block" data-i18n="save">Save</button>
    </form>

    <h2>🔒 ${t('changePassword')}</h2>
    <form class="edit-form" id="pwdForm">
      <div class="form-group">
        <label data-i18n="oldPassword">Current password</label>
        <input name="oldPassword" type="password" required>
      </div>
      <div class="form-group">
        <label data-i18n="newPassword">New password</label>
        <input name="newPassword" type="password" required>
        <div class="pwd-hint" data-i18n="passwordHint">At least 8 chars, uppercase, lowercase, digit, symbol</div>
      </div>
      <button type="submit" class="btn-block">${t('changePassword')}</button>
    </form>

    <h2>⬇ Export data</h2>
    <p class="meta">Download all your Meloman data as JSON</p>
    <a href="/api/profile/export" class="btn-secondary" style="display:inline-block">📦 Export JSON</a>
  `;

  document.getElementById('editForm').addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target;
    const res = await fetch('/api/profile', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        displayName: f.displayName.value,
        bio: f.bio.value,
        avatarColor: f.avatarColor.value
      })
    });
    if (res.ok) {
      showToast('✓ ' + t('saved'));
      setTimeout(() => location.reload(), 800);
    }
  });

  document.getElementById('pwdForm').addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target;
    const res = await fetch('/api/profile/password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        oldPassword: f.oldPassword.value,
        newPassword: f.newPassword.value
      })
    });
    const d = await res.json();
    if (d.ok) showToast('✓ ' + t('saved'));
    else showToast('⚠ ' + d.error);
  });
})();