const jwt = require('jsonwebtoken');
const config = require('../config');

const JWT_ALGORITHM = 'HS256';

function signAuthToken(userId) {
  const { secret, expiresIn } = config.validateJwtConfig();

  return jwt.sign({}, secret, {
    algorithm: JWT_ALGORITHM,
    subject: String(userId),
    expiresIn,
  });
}

function verifyAuthToken(token) {
  const { secret } = config.validateJwtConfig();
  const decoded = jwt.verify(token, secret, {
    algorithms: [JWT_ALGORITHM],
  });

  if (!decoded || typeof decoded.sub !== 'string' || !decoded.sub.trim()) {
    const err = new Error('Invalid token subject');
    err.name = 'JsonWebTokenError';
    throw err;
  }

  return decoded;
}

module.exports = {
  JWT_ALGORITHM,
  signAuthToken,
  verifyAuthToken,
};
