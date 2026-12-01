(async function () {
  await renderHeader('');
  let pendingLogin = null;

  document.getElementById('pwdInput').addEventListener('input', e => {
    const p = e.target.value;
    const ok = p.length >= 8 && /[A-Z]/.test(p) && /[a-z]/.test(p)
            && /[0-9]/.test(p) && /[^A-Za-z0-9]/.test(p);
    document.getElementById('pwdHint').classList.toggle('ok', ok);
  });

  document.getElementById('step1').addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target;
    const msg = document.getElementById('msg');
    msg.innerHTML = '<div class="msg">⏳ Sending email...</div>';

    const res = await fetch('/api/register/request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        login: f.login.value,
        email: f.email.value,
        password: f.password.value,
        displayName: f.displayName.value || f.login.value
      })
    });
    const d = await res.json();
    if (!d.ok) {
      msg.innerHTML = `<div class="msg error">${d.error}</div>`;
      return;
    }

    pendingLogin = f.login.value;
    document.getElementById('step1').style.display = 'none';
    document.getElementById('step2').style.display = 'block';

    let extra = '';
    if (d.previewUrl) {
      extra = `<p style="margin-top:8px"><a href="${d.previewUrl}" target="_blank"
        style="color:var(--accent)">📧 Open email preview</a></p>`;
    }
    msg.innerHTML = `<div class="msg success">Code sent! ${extra}</div>`;
    document.getElementById('codeMsg').innerHTML =
      `Code sent to <strong>${f.email.value}</strong>`;
  });

  // Step 2: verify → auto-login → redirect
  document.getElementById('step2').addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target;
    const msg = document.getElementById('msg');

    const res = await fetch('/api/register/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ login: pendingLogin, code: f.code.value })
    });
    const d = await res.json();
    if (!d.ok) {
      msg.innerHTML = `<div class="msg error">${d.error}
        <button onclick="resendCode('${pendingLogin}')"
          style="margin-left:8px;background:none;border:none;color:var(--accent);cursor:pointer;text-decoration:underline">
          Resend code
        </button></div>`;
      return;
    }
    msg.innerHTML = `<div class="msg success">✓ Account verified! Redirecting...</div>`;
    // ✅ Авто-логин уже произошёл на сервере через cookie
    setTimeout(() => location.href = '/', 1000);
  });
})();

async function resendCode(login) {
  const res = await fetch('/api/register/resend', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ login })
  });
  const d = await res.json();
  if (d.ok) {
    const msg = document.getElementById('msg');
    let extra = '';
    if (d.previewUrl)
      extra = ` <a href="${d.previewUrl}" target="_blank" style="color:var(--accent)">Open email</a>`;
    msg.innerHTML = `<div class="msg success">New code sent!${extra}</div>`;
  }
}