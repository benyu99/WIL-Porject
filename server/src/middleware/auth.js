import { prisma } from '../lib/prisma.js';
import { ApiError } from '../utils/apiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { verifyToken } from '../utils/jwt.js';

const userSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  createdAt: true,
};

const readBearerUser = async (req) => {
  const header = req.headers.authorization ?? '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) return null;

  let payload;
  try {
    payload = verifyToken(token);
  } catch {
    return null;
  }

  return prisma.user.findUnique({ where: { id: payload.sub }, select: userSelect });
};

/**
 * Requires a valid `Authorization: Bearer <token>` header and loads the user
 * onto `req.user`. Tokens are self-contained JWTs; the user is re-read from
 * the database so deleted accounts immediately lose access and role changes
 * take effect without reissuing a token.
 */
export const requireAuth = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization ?? '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    throw ApiError.unauthorized('Missing bearer token.');
  }

  let payload;
  try {
    payload = verifyToken(token);
  } catch {
    throw ApiError.unauthorized('Invalid or expired token.');
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: userSelect,
  });

  if (!user) {
    throw ApiError.unauthorized('Invalid or expired token.');
  }

  req.user = user;
  next();
});

/**
 * Attaches `req.user` when a valid token is present but never rejects the
 * request. Used by public campaign reads so owners and admins can see
 * pending/rejected campaigns while anonymous visitors get 404.
 */
export const optionalAuth = asyncHandler(async (req, res, next) => {
  const user = await readBearerUser(req);
  if (user) req.user = user;
  next();
});

/**
 * Must be used after requireAuth. Rejects users whose role is not in the
 * allowed list.
 */
export const requireRole = (...roles) => (req, res, next) => {
  if (!req.user) {
    return next(ApiError.unauthorized('Authentication required.'));
  }

  if (!roles.includes(req.user.role)) {
    return next(ApiError.forbidden('You do not have permission to perform this action.'));
  }

  next();
};
