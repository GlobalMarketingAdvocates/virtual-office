// Verify a Google sign-in on the server before the signup flow advances.
//
// The browser runs Google Identity Services (real Google account popup)
// and sends the resulting access token here. We never trust the browser's
// word for who signed in:
//   1. tokeninfo must show the token was issued to *our* client ID,
//      is unexpired, and carries the openid/email/profile scopes.
//   2. userinfo must return a verified email for that same token.
// Only then do we hand the profile back and let signup continue to HQ setup.
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, error: 'method_not_allowed' });
    return;
  }
  const clientId =
    process.env.GOOGLE_CLIENT_ID ||
    process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ||
    '';
  if (!clientId) {
    res.status(503).json({ ok: false, error: 'google_not_configured' });
    return;
  }
  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { body = {}; }
  }
  const accessToken = body && body.access_token;
  if (!accessToken || typeof accessToken !== 'string') {
    res.status(400).json({ ok: false, error: 'missing_token' });
    return;
  }
  try {
    const infoRes = await fetch(
      'https://oauth2.googleapis.com/tokeninfo?access_token=' +
        encodeURIComponent(accessToken)
    );
    if (!infoRes.ok) {
      res.status(401).json({ ok: false, error: 'invalid_token' });
      return;
    }
    const info = await infoRes.json();
    const scopes = String(info.scope || '').split(/\s+/);
    const hasScopes = ['openid', 'email', 'profile'].every((s) =>
      scopes.some((x) => x === s || x.endsWith('/' + s))
    );
    if (
      info.aud !== clientId ||
      !(Number(info.expires_in) > 0) ||
      !hasScopes
    ) {
      res.status(401).json({ ok: false, error: 'token_not_for_this_app' });
      return;
    }
    const userRes = await fetch(
      'https://openidconnect.googleapis.com/v1/userinfo',
      { headers: { Authorization: 'Bearer ' + accessToken } }
    );
    if (!userRes.ok) {
      res.status(401).json({ ok: false, error: 'userinfo_failed' });
      return;
    }
    const user = await userRes.json();
    if (!user.email || user.email_verified !== true) {
      res.status(401).json({ ok: false, error: 'email_not_verified' });
      return;
    }
    res.status(200).json({
      ok: true,
      user: {
        sub: user.sub || '',
        name: user.name || '',
        email: user.email,
        picture: user.picture || '',
      },
    });
  } catch (e) {
    res.status(502).json({ ok: false, error: 'google_unreachable' });
  }
};
