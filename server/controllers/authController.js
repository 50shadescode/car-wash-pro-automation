const { authRequest, dbRequest } = require('../lib/supabase');
function publicUser(profile) { return { id: profile.id, name: profile.name, email: profile.email, role: profile.role }; }
async function profileFor(authUser) {
  const rows = await dbRequest(`profiles?id=eq.${encodeURIComponent(authUser.id)}&select=id,name,email,role&limit=1`);
  return rows?.[0] || null;
}
exports.register = async (req, res) => {
  let createdUserId;
  try {
    const { name, email, password } = req.body || {};
    if (![name, email, password].every(v => typeof v === 'string' && v.trim())) return res.status(400).json({ msg: 'Name, email and password are required.' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return res.status(400).json({ msg: 'Enter a valid email address.' });
    if (password.length < 10) return res.status(400).json({ msg: 'Password must be at least 10 characters.' });
    const created = await authRequest('admin/users', { method: 'POST', admin: true, body: { email: email.trim().toLowerCase(), password, email_confirm: true, user_metadata: { name: name.trim() } } });
    createdUserId = created.id;
    const rows = await dbRequest('profiles', { method: 'POST', body: { id: created.id, name: name.trim(), email: email.trim().toLowerCase(), role: 'staff' } });
    return res.status(201).json({ msg: 'Staff account created.', user: publicUser(rows[0]) });
  } catch (error) {
    if (createdUserId) { try { await authRequest(`admin/users/${createdUserId}`, { method: 'DELETE', admin: true }); } catch {} }
    if (error.code === '23505' || error.status === 422) return res.status(409).json({ msg: 'An account with this email already exists.' });
    console.error('Staff account creation failed:', error.message);
    return res.status(500).json({ msg: 'Unable to create staff account.' });
  }
};
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) return res.status(400).json({ msg: 'Email and password are required.' });
    const session = await authRequest('token?grant_type=password', { method: 'POST', body: { email: email.trim().toLowerCase(), password } });
    const profile = await profileFor(session.user);
    if (!profile || !['admin', 'staff'].includes(profile.role)) return res.status(403).json({ msg: 'This account is not authorised for staff access.' });
    return res.json({ token: session.access_token, refreshToken: session.refresh_token, expiresIn: session.expires_in, user: publicUser(profile) });
  } catch (error) {
    if (error.status === 400 || error.status === 401) return res.status(401).json({ msg: 'Invalid email or password.' });
    console.error('Staff login failed:', error.message);
    return res.status(503).json({ msg: 'Unable to sign in right now.' });
  }
};
exports.refresh = async (req, res) => {
  try {
    const { refreshToken } = req.body || {};
    if (typeof refreshToken !== 'string' || !refreshToken) return res.status(400).json({ msg: 'Refresh token is required.' });
    const session = await authRequest('token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: refreshToken } });
    const profile = await profileFor(session.user);
    if (!profile) return res.status(403).json({ msg: 'This account is not authorised for staff access.' });
    return res.json({ token: session.access_token, refreshToken: session.refresh_token, expiresIn: session.expires_in, user: publicUser(profile) });
  } catch { return res.status(401).json({ msg: 'Session expired. Please sign in again.' }); }
};
exports.me = async (req, res) => res.json({ user: publicUser(req.user) });
