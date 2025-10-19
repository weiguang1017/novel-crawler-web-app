const adminService = require('../services/adminService');

/**
 * 管理员认证中间件
 */
async function adminAuthMiddleware(req, res, next) {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: '未提供认证令牌'
        }
      });
    }
    
    const admin = await adminService.verifyToken(token);
    
    if (!admin) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'INVALID_TOKEN',
          message: '无效的认证令牌'
        }
      });
    }
    
    // 将管理员信息附加到请求对象
    req.admin = admin;
    next();
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: {
        code: 'AUTH_ERROR',
        message: '认证失败'
      }
    });
  }
}

/**
 * 超级管理员权限中间件
 */
function superAdminMiddleware(req, res, next) {
  if (req.admin.role !== 'super_admin') {
    return res.status(403).json({
      success: false,
      error: {
        code: 'FORBIDDEN',
        message: '需要超级管理员权限'
      }
    });
  }
  
  next();
}

module.exports = {
  adminAuthMiddleware,
  superAdminMiddleware
};
