const axios = require('axios');
const crypto = require('crypto');

class WeChatService {
  constructor() {
    this.appId = process.env.WECHAT_APP_ID || '';
    this.appSecret = process.env.WECHAT_APP_SECRET || '';
    this.redirectUri = process.env.WECHAT_REDIRECT_URI || 'http://localhost:3000/api/auth/wechat/callback';
    
    // 存储二维码状态（生产环境应使用 Redis）
    this.qrCodes = new Map();
    
    // 开发模式标志
    this.isDevelopment = process.env.NODE_ENV !== 'production' || !this.appId;
  }

  /**
   * 生成登录二维码
   */
  async generateQRCode() {
    const qrId = crypto.randomBytes(16).toString('hex');
    
    if (this.isDevelopment) {
      // 开发模式：生成模拟二维码
      const qrData = {
        qrId,
        status: 'pending',
        createdAt: new Date(),
        expiresAt: new Date(Date.now() + 5 * 60 * 1000) // 5分钟过期
      };
      
      this.qrCodes.set(qrId, qrData);
      
      return {
        qrId,
        qrCodeUrl: `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(`DEV_QR_${qrId}`)}`,
        expiresIn: 300
      };
    } else {
      // 生产模式：调用微信 API
      try {
        const state = qrId;
        const scope = 'snsapi_login';
        
        // 微信登录二维码 URL
        const qrCodeUrl = `https://open.weixin.qq.com/connect/qrconnect?appid=${this.appId}&redirect_uri=${encodeURIComponent(this.redirectUri)}&response_type=code&scope=${scope}&state=${state}#wechat_redirect`;
        
        const qrData = {
          qrId,
          status: 'pending',
          createdAt: new Date(),
          expiresAt: new Date(Date.now() + 5 * 60 * 1000)
        };
        
        this.qrCodes.set(qrId, qrData);
        
        return {
          qrId,
          qrCodeUrl,
          expiresIn: 300
        };
      } catch (error) {
        throw new Error(`生成二维码失败: ${error.message}`);
      }
    }
  }

  /**
   * 获取二维码状态
   */
  getQRStatus(qrId) {
    const qrData = this.qrCodes.get(qrId);
    
    if (!qrData) {
      return { status: 'expired' };
    }
    
    // 检查是否过期
    if (new Date() > qrData.expiresAt) {
      this.qrCodes.delete(qrId);
      return { status: 'expired' };
    }
    
    return {
      status: qrData.status,
      token: qrData.token,
      user: qrData.user
    };
  }

  /**
   * 处理微信回调
   */
  async handleCallback(code, state) {
    const qrId = state;
    const qrData = this.qrCodes.get(qrId);
    
    if (!qrData) {
      throw new Error('二维码不存在或已过期');
    }
    
    if (this.isDevelopment) {
      // 开发模式：返回模拟用户信息
      throw new Error('开发模式不支持真实回调，请使用模拟扫码功能');
    }
    
    try {
      // 1. 用授权码换取 access_token
      const tokenResponse = await axios.get('https://api.weixin.qq.com/sns/oauth2/access_token', {
        params: {
          appid: this.appId,
          secret: this.appSecret,
          code,
          grant_type: 'authorization_code'
        }
      });
      
      const { access_token, openid, unionid } = tokenResponse.data;
      
      if (!access_token || !openid) {
        throw new Error('获取 access_token 失败');
      }
      
      // 2. 获取用户信息
      const userInfo = await this.getUserInfo(access_token, openid);
      
      return {
        openid,
        unionid,
        nickname: userInfo.nickname,
        avatar: userInfo.headimgurl
      };
    } catch (error) {
      throw new Error(`微信登录失败: ${error.message}`);
    }
  }

  /**
   * 获取用户信息
   */
  async getUserInfo(accessToken, openid) {
    try {
      const response = await axios.get('https://api.weixin.qq.com/sns/userinfo', {
        params: {
          access_token: accessToken,
          openid,
          lang: 'zh_CN'
        }
      });
      
      return response.data;
    } catch (error) {
      throw new Error(`获取用户信息失败: ${error.message}`);
    }
  }

  /**
   * 模拟扫码（仅开发模式）
   */
  simulateScan(qrId) {
    if (!this.isDevelopment) {
      throw new Error('生产模式不支持模拟扫码');
    }
    
    const qrData = this.qrCodes.get(qrId);
    
    if (!qrData) {
      return false;
    }
    
    qrData.status = 'scanned';
    return true;
  }

  /**
   * 模拟确认登录（仅开发模式）
   */
  simulateConfirm(qrId, userInfo = null) {
    if (!this.isDevelopment) {
      throw new Error('生产模式不支持模拟确认');
    }
    
    const qrData = this.qrCodes.get(qrId);
    
    if (!qrData) {
      return false;
    }
    
    // 生成模拟用户信息
    const mockUser = userInfo || {
      openid: `mock_openid_${Date.now()}`,
      nickname: `测试用户${Math.floor(Math.random() * 1000)}`,
      avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${Date.now()}`
    };
    
    qrData.status = 'confirmed';
    qrData.userInfo = mockUser;
    
    return mockUser;
  }

  /**
   * 更新二维码状态
   */
  updateQRStatus(qrId, status, data = {}) {
    const qrData = this.qrCodes.get(qrId);
    
    if (qrData) {
      qrData.status = status;
      Object.assign(qrData, data);
    }
  }

  /**
   * 清理过期的二维码
   */
  cleanupExpiredQRCodes() {
    const now = new Date();
    
    for (const [qrId, qrData] of this.qrCodes.entries()) {
      if (now > qrData.expiresAt) {
        this.qrCodes.delete(qrId);
      }
    }
  }
}

// 单例模式
const wechatService = new WeChatService();

// 定期清理过期二维码（每分钟）
setInterval(() => {
  wechatService.cleanupExpiredQRCodes();
}, 60 * 1000);

module.exports = wechatService;
