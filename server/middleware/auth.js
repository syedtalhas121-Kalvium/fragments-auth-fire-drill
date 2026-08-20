const { verifyToken } = require('../auth/jwt');
const { blacklist } = require('../data/store');

const auth = (req, res, next) => {
  const authorization = req.headers.authorization || '';
  const [scheme, token] = authorization.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'Bearer token required' });
  }

  if (blacklist.some((entry) => entry.token === token)) {
    return res.status(401).json({ error: 'Token revoked' });
  }

  try {
    req.user = verifyToken(token);
    req.authToken = token;
    next();
  } catch (err) {
    const error = err.name === 'TokenExpiredError' ? 'Token expired' : 'Invalid token';
    return res.status(401).json({ error });
  }
};

module.exports = auth;
