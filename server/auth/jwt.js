const jwt = require('jsonwebtoken');

const SECRET = process.env.JWT_SECRET;
const EXPIRES_IN = process.env.JWT_EXPIRES_IN || '15m';
const ALGORITHM = 'HS256';

if (!SECRET || SECRET.length < 32) {
  throw new Error('JWT_SECRET must be set and contain at least 32 characters');
}

const signToken = (payload) => jwt.sign(payload, SECRET, {
  expiresIn: EXPIRES_IN,
  algorithm: ALGORITHM,
});

const verifyToken = (token) => jwt.verify(token, SECRET, {
  algorithms: [ALGORITHM],
});

module.exports = { signToken, verifyToken, SECRET, EXPIRES_IN };
