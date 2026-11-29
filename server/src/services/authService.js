const prisma = require('../config/prisma');
const AppError = require('../utils/AppError');
const { hashPassword, comparePassword } = require('../utils/password');
const { signAuthToken } = require('../utils/jwt');

const EMAIL_REGEX =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*\.[a-zA-Z]{2,}$/;

// Valid bcrypt hash used for constant-time comparison when an email does not exist
const DUMMY_PASSWORD_HASH = '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy';

const SAFE_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  createdAt: true,
  updatedAt: true,
};

function toSafeUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

function normalizeEmail(email) {
  return email.trim().toLowerCase();
}

function validateRegistrationInput({ name, email, password }) {
  if (typeof name !== 'string' || !name.trim()) {
    throw new AppError('Name is required.', 400);
  }

  const trimmedName = name.trim();
  if (trimmedName.length > 100) {
    throw new AppError('Name must not exceed 100 characters.', 400);
  }

  if (typeof email !== 'string' || !email.trim()) {
    throw new AppError('Email is required.', 400);
  }

  const normalizedEmail = normalizeEmail(email);
  if (normalizedEmail.length > 254 || !EMAIL_REGEX.test(normalizedEmail)) {
    throw new AppError('Please provide a valid email address.', 400);
  }

  if (typeof password !== 'string' || password.length < 8) {
    throw new AppError('Password must be at least 8 characters long.', 400);
  }

  return {
    name: trimmedName,
    email: normalizedEmail,
    password,
  };
}

async function registerUser(payload) {
  const { name, email, password } = validateRegistrationInput(payload || {});

  const existingUser = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });

  if (existingUser) {
    throw new AppError('An account with this email already exists.', 409);
  }

  const passwordHash = await hashPassword(password);

  try {
    const user = await prisma.user.create({
      data: {
        name,
        email,
        password: passwordHash,
      },
      select: SAFE_USER_SELECT,
    });

    const token = signAuthToken(user.id);

    return {
      user: toSafeUser(user),
      token,
    };
  } catch (err) {
    if (err && err.code === 'P2002') {
      throw new AppError('An account with this email already exists.', 409);
    }
    throw err;
  }
}

async function loginUser(payload) {
  const { email, password } = payload || {};

  if (typeof email !== 'string' || !email.trim() || typeof password !== 'string' || !password) {
    throw new AppError('Email and password are required.', 400);
  }

  const normalizedEmail = normalizeEmail(email);

  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: {
      ...SAFE_USER_SELECT,
      password: true,
    },
  });

  if (!user) {
    await comparePassword(password, DUMMY_PASSWORD_HASH);
    throw new AppError('Invalid email or password.', 401);
  }

  const isPasswordValid = await comparePassword(password, user.password);
  if (!isPasswordValid) {
    throw new AppError('Invalid email or password.', 401);
  }

  const token = signAuthToken(user.id);

  return {
    user: toSafeUser(user),
    token,
  };
}

async function getCurrentUser(userId) {
  if (typeof userId !== 'string' || !userId.trim()) {
    throw new AppError('Authentication required.', 401);
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: SAFE_USER_SELECT,
    });

    if (!user) {
      throw new AppError('User not found.', 404);
    }

    return toSafeUser(user);
  } catch (err) {
    if (err && err.code === 'P2023') {
      throw new AppError('User not found.', 404);
    }
    throw err;
  }
}

module.exports = {
  registerUser,
  loginUser,
  getCurrentUser,
  normalizeEmail,
  toSafeUser,
};
