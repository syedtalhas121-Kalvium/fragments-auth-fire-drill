const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const TRUSTED_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

const trustedOrigin = (req, res, next) => {
  if (SAFE_METHODS.has(req.method)) return next();

  const origin = req.headers.origin;
  if (origin && origin !== TRUSTED_ORIGIN) {
    return res.status(403).json({ error: 'Untrusted request origin' });
  }

  next();
};

module.exports = { trustedOrigin, TRUSTED_ORIGIN };
