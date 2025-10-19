const { Admin, AdminLog } = require('../models');
const { generateAdminToken } = require('../utils/jwt');

class AdminService {
  /**
   * 管理员登录
   */
  async login(username, password, ipAddress) {
    try {
      // 查找管理员
      const admin = await Admin.findOne({ where: { username } });
      
      if (!admin) {
        // 记录失败尝试（即使用户不存在也不透露）
        throw new Error('用户名或密码错误');
      }
      
      // 检查账号是否被锁定
      if (admin.isLocked()) {
        const remainingTime = Math.ceil((admin.lockedUntil - new Date()) / 1000 / 60);
        throw new Error(`账号已被锁定，请在 ${remainingTime} 分钟后重试`);
      }
      
      // 检查账号是否激活
      if (!admin.isActive) {
        throw new Error('账号已被禁用');
      }
      
      // 验证密码
      const isValid = await admin.validatePassword(password);
      
      if (!isValid) {
        // 增加失败次数
        await this.incrementLoginAttempts(admin);
        throw new Error('用户名或密码错误');
      }
      
      // 登录成功，重置失败次数
      await admin.update({
        loginAttempts: 0,
        lockedUntil: null,
        lastLoginAt: new Date()
      });
      
      // 记录登录日志
      await this.logAdminAction(admin.id, 'login', 'system', { ipAddress });
      
      // 生成 token
      const token = generateAdminToken(admin);
      
      return {
        token,
        admin: {
          id: admin.id,
          username: admin.username,
          email: admin.email,
          role: admin.role
        }
      };
    } catch (error) {
      throw error;
    }
  }
  
  /**
   * 增加登录失败次数
   */
  async incrementLoginAttempts(admin) {
    const attempts = admin.loginAttempts + 1;
    const updateData = { loginAttempts: attempts };
    
    // 如果失败次数达到 3 次，锁定账号 30 分钟
    if (attempts >= 3) {
      updateData.lockedUntil = new Date(Date.now() + 30 * 60 * 1000);
    }
    
    await admin.update(updateData);
  }
  
  /**
   * 验证 token
   */
  async verifyToken(token) {
    try {
      const { verifyToken } = require('../utils/jwt');
      const decoded = verifyToken(token);
      
      if (!decoded || decoded.type !== 'admin') {
        return null;
      }
      
      // 验证管理员是否仍然存在且激活
      const admin = await Admin.findByPk(decoded.adminId);
      
      if (!admin || !admin.isActive) {
        return null;
      }
      
      return {
        adminId: admin.id,
        username: admin.username,
        role: admin.role
      };
    } catch (error) {
      return null;
    }
  }
  
  /**
   * 记录管理员操作
   */
  async logAdminAction(adminId, action, target, details = {}) {
    try {
      await AdminLog.create({
        adminId,
        action,
        target,
        details: JSON.stringify(details),
        ipAddress: details.ipAddress || null
      });
    } catch (error) {
      console.error('记录管理员操作失败:', error);
    }
  }
  
  /**
   * 获取管理员信息
   */
  async getAdminById(adminId) {
    try {
      const admin = await Admin.findByPk(adminId, {
        attributes: ['id', 'username', 'email', 'role', 'isActive', 'lastLoginAt', 'createdAt']
      });
      
      return admin;
    } catch (error) {
      throw new Error(`获取管理员信息失败: ${error.message}`);
    }
  }
  
  /**
   * 修改密码
   */
  async changePassword(adminId, oldPassword, newPassword) {
    try {
      const admin = await Admin.findByPk(adminId);
      
      if (!admin) {
        throw new Error('管理员不存在');
      }
      
      // 验证旧密码
      const isValid = await admin.validatePassword(oldPassword);
      
      if (!isValid) {
        throw new Error('原密码错误');
      }
      
      // 更新密码
      await admin.update({ password: newPassword });
      
      // 记录操作
      await this.logAdminAction(adminId, 'change_password', 'self', {});
      
      return true;
    } catch (error) {
      throw error;
    }
  }
}

module.exports = new AdminService();
