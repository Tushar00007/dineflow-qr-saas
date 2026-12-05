const jwt = require('jsonwebtoken');
const env = require('../config/env');
const db = require('../config/db');
const ApiError = require('../utils/apiError');
const asyncHandler = require('../utils/asyncHandler');

const authenticate = asyncHandler(async (req, res, next) => {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    throw new ApiError(401, 'Authentication token is required', 'AUTH_REQUIRED');
  }

  const token = authHeader.slice(7).trim();
  let payload;
  try {
    payload = jwt.verify(token, env.jwt.secret);
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      throw new ApiError(401, 'Authentication session expired. Please sign in again.', 'TOKEN_EXPIRED');
    }
    throw new ApiError(401, 'Invalid authentication token', 'INVALID_TOKEN');
  }

  const users = await db.query(
    `SELECT u.id, u.restaurant_id, u.role_id, u.full_name, u.email, u.phone, u.is_active,
            r.name AS role_name, r.display_name AS role_display_name,
            rest.name AS restaurant_name, rest.slug AS restaurant_slug, rest.is_active AS restaurant_is_active,
            sub.status AS subscription_status
     FROM users u
     INNER JOIN roles r ON r.id = u.role_id
     LEFT JOIN restaurants rest ON rest.id = u.restaurant_id AND rest.deleted_at IS NULL
     LEFT JOIN subscriptions sub ON sub.restaurant_id = u.restaurant_id
     WHERE u.id = ? AND u.deleted_at IS NULL
     LIMIT 1`,
    [payload.sub]
  );

  if (!users.length) {
    throw new ApiError(401, 'User account not found', 'USER_NOT_FOUND');
  }

  const user = users[0];
  if (!user.is_active) {
    throw new ApiError(403, 'Your account has been deactivated. Contact your administrator.', 'ACCOUNT_INACTIVE');
  }

  if (user.role_name !== 'super_admin') {
    if (!user.restaurant_id || !user.restaurant_is_active) {
      throw new ApiError(403, 'This restaurant account is currently inactive or unavailable.', 'RESTAURANT_INACTIVE');
    }
    if (user.subscription_status && ['suspended', 'cancelled', 'expired'].includes(user.subscription_status)) {
      throw new ApiError(403, `Restaurant subscription is ${user.subscription_status}. Please contact platform support.`, 'SUBSCRIPTION_BLOCKED');
    }
  }

  const permRows = await db.query(
    `SELECT p.code
     FROM role_permissions rp
     INNER JOIN permissions p ON p.id = rp.permission_id
     WHERE rp.role_id = ?`,
    [user.role_id]
  );

  req.user = {
    id: user.id,
    restaurantId: user.restaurant_id,
    roleId: user.role_id,
    role: user.role_name,
    roleDisplayName: user.role_display_name,
    fullName: user.full_name,
    email: user.email,
    phone: user.phone,
    restaurantName: user.restaurant_name,
    restaurantSlug: user.restaurant_slug,
    subscriptionStatus: user.subscription_status,
    permissions: permRows.map((p) => p.code)
  };

  next();
});

function requireRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required', 'AUTH_REQUIRED'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(new ApiError(403, 'You do not have permission to access this resource', 'FORBIDDEN_ROLE'));
    }
    next();
  };
}

function requirePermissions(...requiredPermissions) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required', 'AUTH_REQUIRED'));
    }
    if (req.user.role === 'super_admin') {
      return next();
    }
    const hasAll = requiredPermissions.every((perm) => req.user.permissions.includes(perm));
    if (!hasAll) {
      return next(new ApiError(403, 'Insufficient permissions for this action', 'FORBIDDEN_PERMISSION'));
    }
    next();
  };
}

/**
 * Strict multi-tenant isolation middleware.
 * Derives tenantId exclusively from the authenticated JWT user's restaurantId,
 * and rejects any attempt to spoof or query another restaurant's ID in params, query, or body.
 */
function enforceTenantIsolation(req, res, next) {
  if (!req.user) {
    return next(new ApiError(401, 'Authentication required', 'AUTH_REQUIRED'));
  }

  if (req.user.role === 'super_admin') {
    return next(new ApiError(403, 'Super Admin must use platform management endpoints', 'TENANT_CONTEXT_REQUIRED'));
  }

  if (!req.user.restaurantId) {
    return next(new ApiError(403, 'User is not bound to a restaurant tenant', 'MISSING_TENANT'));
  }

  const candidateIds = [
    req.params?.restaurantId,
    req.query?.restaurantId,
    req.query?.restaurant_id,
    req.body?.restaurantId,
    req.body?.restaurant_id,
    req.headers['x-restaurant-id']
  ].filter((v) => v !== undefined && v !== null && v !== '');

  for (const rawId of candidateIds) {
    if (Number(rawId) !== Number(req.user.restaurantId)) {
      return next(new ApiError(403, 'Cross-tenant access denied', 'TENANT_ISOLATION_VIOLATION'));
    }
  }

  req.tenantId = Number(req.user.restaurantId);
  next();
}

module.exports = {
  authenticate,
  requireRoles,
  requirePermissions,
  enforceTenantIsolation
};
