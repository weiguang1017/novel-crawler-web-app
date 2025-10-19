const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';
const ADMIN_JWT_EXPIRES_IN = process.env.ADMIN_JWT_EXPIRES_IN || '24h';

/**
 * 生成用户 JWT token
 */
function generateUserToken(user) {
  const payload = {
    userId: user.id,
    openid: user.openid,
    type: 'user'
  };
  
  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: JWT_EXPIRES_IN
  });
}

/**
 * 生成管理员 JWT token
 */
function generateAdminToken(admin) {
  const payload = {
    adminId: admin.id,
    username: admin.username,
    role: admin.role,
    type: 'admin'
  };
  
  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: ADMIN_JWT_EXPIRES_IN
  });
}

/**
 * 验证 token
 */
function verifyToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (error) {
    return null;
  }
}

/**
 * 解码 token（不验证）
 */
function decodeToken(token) {
  try {
    return jwt.decode(token);
  } catch (error) {
    return null;
  }
}

module.exports = {
  generateUserToken,
  generateAdminToken,
  verifyToken,
  decodeToken
};
