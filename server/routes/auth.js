const crypto = require('crypto');
const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const { users, blacklist } = require('../data/store');
const { signToken } = require('../auth/jwt');
const auth = require('../middleware/auth');
const csrfProtection = require('../middleware/csrf');

const ROLES = new Set(['reader', 'contributor', 'curator', 'admin']);

const issueSession = (user) => {
  const csrfToken = crypto.randomBytes(32).toString('hex');
  const token = signToken({ userId: user.id, email: user.email, role: user.role, csrfToken });
  return { token, csrfToken };
};

const publicUser = (user) => ({ id: user.id, email: user.email, role: user.role });

router.post('/signup', async (req, res) => {
  const { email, password, role } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password are required' });
  if (users.find((user) => user.email === email)) return res.status(400).json({ error: 'User exists' });

  const hashedPassword = await bcrypt.hash(password, 10);
  const user = {
    id: Date.now().toString(),
    email,
    password: hashedPassword,
    role: ROLES.has(role) ? role : 'reader',
  };
  users.push(user);

  const session = issueSession(user);
  res.status(201).json({ ...session, user: publicUser(user) });
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  const user = users.find((candidate) => candidate.email === email);
  if (!user || !(await bcrypt.compare(password, user.password))) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  const session = issueSession(user);
  res.json({ ...session, user: publicUser(user) });
});

router.post('/logout', auth, csrfProtection, (req, res) => {
  blacklist.push({ token: req.authToken, expiresAt: req.user.exp * 1000 });
  res.status(204).send();
});

module.exports = router;
