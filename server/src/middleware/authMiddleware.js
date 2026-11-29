const AppError = require('../utils/AppError');
const { verifyAuthToken } = require('../utils/jwt');

function authenticate(req, _res, next) {
  const authHeader = req.headers.authorization;

  if (typeof authHeader !== 'string' || !authHeader.trim()) {
    return next(new AppError('Authentication required.', 401));
  }

  const parts = authHeader.trim().split(/\s+/);
  if (parts.length !== 2 || parts[0] !== 'Bearer' || !parts[1]) {
    return next(new AppError('Invalid authorization header format.', 401));
  }

  const token = parts[1];

  try {
    const payload = verifyAuthToken(token);
    req.user = { id: payload.sub };
    return next();
  } catch (err) {
    if (err && err.isConfigError) {
      return next(err);
    }

    if (err && err.name === 'TokenExpiredError') {
      return next(new AppError('Authentication token has expired.', 401));
    }

    return next(new AppError('Invalid authentication token.', 401));
  }
}

module.exports = authenticate;
