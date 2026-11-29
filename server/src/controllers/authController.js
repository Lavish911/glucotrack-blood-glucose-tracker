const authService = require('../services/authService');

async function register(req, res) {
  const { user, token } = await authService.registerUser(req.body || {});

  res.status(201).json({
    success: true,
    message: 'User registered successfully',
    user,
    token,
  });
}

async function login(req, res) {
  const { user, token } = await authService.loginUser(req.body || {});

  res.status(200).json({
    success: true,
    message: 'Login successful',
    user,
    token,
  });
}

async function me(req, res) {
  const user = await authService.getCurrentUser(req.user?.id);

  res.status(200).json({
    success: true,
    user,
  });
}

module.exports = {
  register,
  login,
  me,
};
