const express = require('express');
const router = express.Router();
const adminService = require('../services/adminService');
const userService = require('../services/userService');
const logService = require('../services/logService');
const { adminAuthMiddleware, superAdminMiddleware } = require('../middleware/adminMiddleware');
const { SystemConfig } = require('../models');

// 获取客户端 IP
function getClientIP(req) {
  return req.headers['x-forwarded-for']?.split(',')[0] || 
         req.connection.remoteAddress || 
         req.socket.remoteAddress;
}

// POST /api/admin/login - 管理员登录
router.post('/login', async (req, res, next) => {
  try {
    const { username, password } = req.body;
    
    if (!username || !password) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'MISSING_PARAMS',
          message: '请提供用户名和密码'
        }
      });
    }
    
    const ipAddress = getClientIP(req);
    const result = await adminService.login(username, password, ipAddress);
    
    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    res.status(401).json({
      success: false,
      error: {
        code: 'LOGIN_FAILED',
        message: error.message
      }
    });
  }
});

// GET /api/admin/me - 获取当前管理员信息
router.get('/me', adminAuthMiddleware, async (req, res, next) => {
  try {
    const admin = await adminService.getAdminById(req.admin.adminId);
    
    res.json({
      success: true,
      data: admin
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/admin/change-password - 修改密码
router.post('/change-password', adminAuthMiddleware, async (req, res, next) => {
  try {
    const { oldPassword, newPassword } = req.body;
    
    if (!oldPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'MISSING_PARAMS',
          message: '请提供原密码和新密码'
        }
      });
    }
    
    if (newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'WEAK_PASSWORD',
          message: '新密码长度至少为 8 位'
        }
      });
    }
    
    await adminService.changePassword(req.admin.adminId, oldPassword, newPassword);
    
    res.json({
      success: true,
      message: '密码修改成功'
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      error: {
        code: 'CHANGE_PASSWORD_FAILED',
        message: error.message
      }
    });
  }
});

// GET /api/admin/users - 获取用户列表
router.get('/users', adminAuthMiddleware, async (req, res, next) => {
  try {
    const options = {
      page: parseInt(req.query.page) || 1,
      limit: parseInt(req.query.limit) || 20,
      search: req.query.search || '',
      sortBy: req.query.sortBy || 'createdAt',
      order: req.query.order || 'DESC'
    };
    
    const result = await userService.getUsers(options);
    
    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/admin/users/:id - 获取用户详情
router.get('/users/:id', adminAuthMiddleware, async (req, res, next) => {
  try {
    const userId = parseInt(req.params.id);
    const result = await userService.getUserDetail(userId);
    
    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/admin/logs - 获取爬取日志列表
router.get('/logs', adminAuthMiddleware, async (req, res, next) => {
  try {
    const options = {
      page: parseInt(req.query.page) || 1,
      limit: parseInt(req.query.limit) || 20,
      search: req.query.search || '',
      userType: req.query.userType || 'all',
      status: req.query.status || '',
      startDate: req.query.startDate || null,
      endDate: req.query.endDate || null,
      sortBy: req.query.sortBy || 'createdAt',
      order: req.query.order || 'DESC'
    };
    
    const result = await logService.getLogs(options);
    
    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/admin/logs/export - 导出日志
router.get('/logs/export', adminAuthMiddleware, async (req, res, next) => {
  try {
    const options = {
      search: req.query.search || '',
      userType: req.query.userType || 'all',
      status: req.query.status || '',
      startDate: req.query.startDate || null,
      endDate: req.query.endDate || null
    };
    
    const format = req.query.format || 'csv';
    const csvData = await logService.exportLogs(options, format);
    
    // 设置响应头
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="crawl_logs_${Date.now()}.csv"`);
    
    // 添加 BOM 以支持 Excel 正确显示中文
    res.write('\ufeff');
    res.write(csvData);
    res.end();
    
    // 记录操作
    await adminService.logAdminAction(req.admin.adminId, 'export_logs', 'logs', {
      options,
      ipAddress: getClientIP(req)
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/admin/stats - 获取统计数据
router.get('/stats', adminAuthMiddleware, async (req, res, next) => {
  try {
    const period = req.query.period || 'today';
    const startDate = req.query.startDate || null;
    const endDate = req.query.endDate || null;
    
    // 这里需要实现 StatsService，暂时返回模拟数据
    const stats = {
      overview: {
        totalUsers: 0,
        totalCrawls: 0,
        totalChapters: 0,
        activeUsersToday: 0
      },
      trends: {
        userGrowth: [],
        dailyCrawls: []
      },
      topNovels: []
    };
    
    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/admin/config - 获取系统配置
router.get('/config', adminAuthMiddleware, async (req, res, next) => {
  try {
    const configs = await SystemConfig.findAll();
    
    const configMap = {};
    configs.forEach(config => {
      configMap[config.key] = {
        value: config.value,
        description: config.description,
        updatedAt: config.updatedAt
      };
    });
    
    res.json({
      success: true,
      data: configMap
    });
  } catch (error) {
    next(error);
  }
});

// PUT /api/admin/config - 更新系统配置
router.put('/config', adminAuthMiddleware, async (req, res, next) => {
  try {
    const { key, value } = req.body;
    
    if (!key || value === undefined) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'MISSING_PARAMS',
          message: '请提供配置键和值'
        }
      });
    }
    
    const config = await SystemConfig.findOne({ where: { key } });
    
    if (!config) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'CONFIG_NOT_FOUND',
          message: '配置项不存在'
        }
      });
    }
    
    await config.update({
      value: String(value),
      updatedBy: req.admin.adminId
    });
    
    // 记录操作
    await adminService.logAdminAction(req.admin.adminId, 'update_config', key, {
      oldValue: config.value,
      newValue: value,
      ipAddress: getClientIP(req)
    });
    
    res.json({
      success: true,
      message: '配置更新成功',
      data: config
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
