const express = require('express');
const router = express.Router();
const wechatService = require('../services/wechatService');
const userService = require('../services/userService');
const { generateUserToken } = require('../utils/jwt');

// POST /api/auth/wechat/qr - 生成微信登录二维码
router.post('/wechat/qr', async (req, res, next) => {
  try {
    const qrData = await wechatService.generateQRCode();
    
    res.json({
      success: true,
      data: qrData
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/auth/wechat/status/:qrId - 查询二维码状态
router.get('/wechat/status/:qrId', async (req, res, next) => {
  try {
    const { qrId } = req.params;
    const status = wechatService.getQRStatus(qrId);
    
    res.json({
      success: true,
      data: status
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/auth/wechat/callback - 微信回调接口
router.post('/wechat/callback', async (req, res, next) => {
  try {
    const { code, state } = req.body;
    
    if (!code || !state) {
      return res.status(400).json({
        success: false,
        error: { message: '缺少必要参数' }
      });
    }
    
    // 处理微信回调，获取用户信息
    const wechatUserInfo = await wechatService.handleCallback(code, state);
    
    // 创建或更新用户
    const user = await userService.createOrUpdateUser(wechatUserInfo);
    
    // 生成 JWT token
    const token = generateUserToken(user);
    
    // 更新二维码状态
    wechatService.updateQRStatus(state, 'confirmed', {
      token,
      user: {
        nickname: user.nickname,
        avatar: user.avatar
      }
    });
    
    res.json({
      success: true,
      data: {
        token,
        user: {
          id: user.id,
          nickname: user.nickname,
          avatar: user.avatar,
          chapterLimit: user.chapterLimit
        }
      }
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/auth/wechat/simulate-scan - 模拟扫码（开发模式）
router.post('/wechat/simulate-scan', async (req, res, next) => {
  try {
    const { qrId } = req.body;
    
    if (!qrId) {
      return res.status(400).json({
        success: false,
        error: { message: '缺少 qrId 参数' }
      });
    }
    
    const result = wechatService.simulateScan(qrId);
    
    if (!result) {
      return res.status(400).json({
        success: false,
        error: { message: '二维码不存在或已过期' }
      });
    }
    
    // 自动确认登录
    setTimeout(async () => {
      const mockUserInfo = wechatService.simulateConfirm(qrId);
      
      if (mockUserInfo) {
        // 创建或更新用户
        const user = await userService.createOrUpdateUser(mockUserInfo);
        
        // 生成 JWT token
        const token = generateUserToken(user);
        
        // 更新二维码状态
        wechatService.updateQRStatus(qrId, 'confirmed', {
          token,
          user: {
            nickname: user.nickname,
            avatar: user.avatar
          }
        });
      }
    }, 1000);
    
    res.json({
      success: true,
      message: '模拟扫码成功'
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/auth/user - 获取当前用户信息
router.get('/user', async (req, res, next) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');
    
    if (!token) {
      return res.json({
        success: true,
        data: {
          isLoggedIn: false,
          chapterLimit: 10
        }
      });
    }
    
    const { verifyToken } = require('../utils/jwt');
    const decoded = verifyToken(token);
    
    if (!decoded || decoded.type !== 'user') {
      return res.json({
        success: true,
        data: {
          isLoggedIn: false,
          chapterLimit: 10
        }
      });
    }
    
    const user = await userService.getUserById(decoded.userId);
    
    if (!user) {
      return res.json({
        success: true,
        data: {
          isLoggedIn: false,
          chapterLimit: 10
        }
      });
    }
    
    // 更新最后登录时间
    await userService.updateLastLogin(user.id);
    
    res.json({
      success: true,
      data: {
        isLoggedIn: true,
        user: {
          id: user.id,
          nickname: user.nickname,
          avatar: user.avatar
        },
        chapterLimit: user.chapterLimit
      }
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/auth/logout - 登出
router.post('/logout', (req, res) => {
  // JWT 是无状态的，客户端删除 token 即可
  res.json({
    success: true,
    message: '登出成功'
  });
});

module.exports = router;
