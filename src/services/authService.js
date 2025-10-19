const crypto = require('crypto');

class AuthService {
  constructor() {
    // 存储用户会话（生产环境应使用Redis）
    this.sessions = new Map();
    // 存储二维码（生产环境应使用Redis）
    this.qrCodes = new Map();
    // 用户数据（生产环境应使用数据库）
    this.users = new Map();
  }

  // 生成二维码
  generateQRCode() {
    const qrId = crypto.randomBytes(16).toString('hex');
    const qrData = {
      qrId,
      status: 'pending', // pending, scanned, confirmed, expired
      createdAt: new Date(),
      expiresAt: new Date(Date.now() + 5 * 60 * 1000), // 5分钟过期
      userId: null
    };
    
    this.qrCodes.set(qrId, qrData);
    
    // 5分钟后自动清理
    setTimeout(() => {
      const qr = this.qrCodes.get(qrId);
      if (qr && qr.status === 'pending') {
        qr.status = 'expired';
      }
    }, 5 * 60 * 1000);
    
    return {
      qrId,
      qrUrl: `https://example.com/qr/${qrId}`, // 实际应用中这里是微信二维码URL
      expiresIn: 300 // 秒
    };
  }

  // 检查二维码状态
  checkQRStatus(qrId) {
    const qr = this.qrCodes.get(qrId);
    if (!qr) {
      return { status: 'invalid' };
    }
    
    if (new Date() > qr.expiresAt) {
      qr.status = 'expired';
    }
    
    return {
      status: qr.status,
      userId: qr.userId,
      token: qr.token
    };
  }

  // 模拟扫码（实际应用中由微信回调触发）
  simulateScan(qrId, userId = null) {
    const qr = this.qrCodes.get(qrId);
    if (!qr || qr.status !== 'pending') {
      return false;
    }
    
    qr.status = 'scanned';
    qr.userId = userId || `user_${Date.now()}`;
    return true;
  }

  // 模拟确认登录（实际应用中由微信回调触发）
  simulateConfirm(qrId) {
    const qr = this.qrCodes.get(qrId);
    if (!qr || qr.status !== 'scanned') {
      return null;
    }
    
    qr.status = 'confirmed';
    
    // 创建会话
    const token = crypto.randomBytes(32).toString('hex');
    const session = {
      token,
      userId: qr.userId,
      createdAt: new Date(),
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7天过期
      isVip: false // 默认非VIP
    };
    
    this.sessions.set(token, session);
    qr.token = token;
    
    // 创建或更新用户
    if (!this.users.has(qr.userId)) {
      this.users.set(qr.userId, {
        userId: qr.userId,
        nickname: `用户${qr.userId.slice(-6)}`,
        avatar: null,
        isVip: false,
        createdAt: new Date()
      });
    }
    
    return { token, userId: qr.userId };
  }

  // 验证token
  validateToken(token) {
    if (!token) return null;
    
    const session = this.sessions.get(token);
    if (!session) return null;
    
    // 检查是否过期
    if (new Date() > session.expiresAt) {
      this.sessions.delete(token);
      return null;
    }
    
    return session;
  }

  // 获取用户信息
  getUserInfo(userId) {
    return this.users.get(userId);
  }

  // 登出
  logout(token) {
    this.sessions.delete(token);
    return true;
  }

  // 获取用户章节限制
  getChapterLimit(token) {
    const session = this.validateToken(token);
    
    if (!session) {
      // 未登录：10章
      return 10;
    }
    
    // 登录后：无限制
    return Infinity;
  }
}

module.exports = new AuthService();
