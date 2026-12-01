(async function () {
  await renderHeader('');
  document.getElementById('loginForm').addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target;
    const msg = document.getElementById('msg');
    msg.innerHTML = '';

    const res = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ login: f.login.value, password: f.password.value })
    });
    const d = await res.json();

    if (d.ok) {
      location.href = '/';
      return;
    }

    if (d.needsVerification) {
      msg.innerHTML = `
        <div class="msg error">
          ${d.error}
          <button onclick="resendCode('${d.login}')"
            style="margin-left:8px;background:none;border:none;color:var(--accent);cursor:pointer;text-decoration:underline">
            Resend code
          </button>
        </div>`;
    } else {
      msg.innerHTML = `<div class="msg error">${d.error || t('invalidCreds')}</div>`;
    }
  });
})();

async function resendCode(login) {
  const res = await fetch('/api/register/resend', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ login })
  });
  const d = await res.json();
  const msg = document.getElementById('msg');
  if (d.ok) {
    let extra = d.previewUrl
      ? ` <a href="${d.previewUrl}" target="_blank" style="color:var(--accent)">Open email</a>`
      : '';
    msg.innerHTML = `<div class="msg success">New code sent!${extra}</div>`;
  }
}