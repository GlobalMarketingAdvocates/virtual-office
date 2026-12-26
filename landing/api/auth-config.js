// Public OAuth config for the landing signup. A Google OAuth *client ID*
// is a public identifier (it ships in every web page that uses Google
// sign-in) — it is not a secret. The client secret never leaves Google
// Cloud / server env and is never sent to the browser.
module.exports = (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({
    googleClientId:
      process.env.GOOGLE_CLIENT_ID ||
      process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ||
      '',
  });
};
