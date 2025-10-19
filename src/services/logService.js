const { CrawlLog, User } = require('../models');
const { Op } = require('sequelize');
const { Parser } = require('json2csv');

class LogService {
  /**
   * 创建爬取日志
   */
  async createCrawlLog(data) {
    try {
      const {
        userId = null,
        userType = 'anonymous',
        ipAddress,
        url
      } = data;
      
      const log = await CrawlLog.create({
        userId,
        userType,
        ipAddress,
        url,
        status: 'pending',
        startTime: new Date()
      });
      
      return log;
    } catch (error) {
      throw new Error(`创建爬取日志失败: ${error.message}`);
    }
  }

  /**
   * 更新爬取日志
   */
  async updateCrawlLog(logId, data) {
    try {
      const log = await CrawlLog.findByPk(logId);
      
      if (!log) {
        throw new Error('日志不存在');
      }
      
      await log.update(data);
      
      return log;
    } catch (error) {
      throw new Error(`更新爬取日志失败: ${error.message}`);
    }
  }

  /**
   * 根据 taskId 查找日志（如果使用 taskId 作为标识）
   */
  async getLogByTaskId(taskId) {
    try {
      // 这里假设我们在 CrawlLog 中存储了 taskId
      // 如果没有，可以通过其他方式关联
      const log = await CrawlLog.findOne({
        where: { fileId: taskId } // 或其他关联字段
      });
      
      return log;
    } catch (error) {
      throw new Error(`获取日志失败: ${error.message}`);
    }
  }

  /**
   * 获取日志列表
   */
  async getLogs(options = {}) {
    try {
      const {
        page = 1,
        limit = 20,
        search = '',
        userType = 'all',
        status = '',
        startDate = null,
        endDate = null,
        sortBy = 'createdAt',
        order = 'DESC'
      } = options;
      
      const offset = (page - 1) * limit;
      
      // 构建查询条件
      const where = {};
      
      if (search) {
        where[Op.or] = [
          { novelTitle: { [Op.like]: `%${search}%` } },
          { url: { [Op.like]: `%${search}%` } }
        ];
      }
      
      if (userType !== 'all') {
        where.userType = userType;
      }
      
      if (status) {
        where.status = status;
      }
      
      if (startDate && endDate) {
        where.createdAt = {
          [Op.between]: [new Date(startDate), new Date(endDate)]
        };
      }
      
      // 查询日志
      const { count, rows } = await CrawlLog.findAndCountAll({
        where,
        limit,
        offset,
        order: [[sortBy, order]],
        include: [
          {
            model: User,
            as: 'user',
            attributes: ['id', 'nickname', 'avatar'],
            required: false
          }
        ]
      });
      
      // 计算统计数据
      const stats = await this.getLogStats({ userType, status, startDate, endDate });
      
      return {
        logs: rows.map(log => log.toJSON()),
        total: count,
        page,
        totalPages: Math.ceil(count / limit),
        stats
      };
    } catch (error) {
      throw new Error(`获取日志列表失败: ${error.message}`);
    }
  }

  /**
   * 获取日志统计
   */
  async getLogStats(options = {}) {
    try {
      const {
        userType = 'all',
        status = '',
        startDate = null,
        endDate = null
      } = options;
      
      const where = {};
      
      if (userType !== 'all') {
        where.userType = userType;
      }
      
      if (status) {
        where.status = status;
      }
      
      if (startDate && endDate) {
        where.createdAt = {
          [Op.between]: [new Date(startDate), new Date(endDate)]
        };
      }
      
      // 今日爬取次数
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      
      const todayCount = await CrawlLog.count({
        where: {
          ...where,
          createdAt: {
            [Op.gte]: todayStart
          }
        }
      });
      
      // 今日爬取章节总数
      const todayLogs = await CrawlLog.findAll({
        where: {
          ...where,
          createdAt: {
            [Op.gte]: todayStart
          }
        },
        attributes: ['chaptersCount']
      });
      
      const todayChapters = todayLogs.reduce((sum, log) => sum + (log.chaptersCount || 0), 0);
      
      // 成功率
      const totalCount = await CrawlLog.count({ where });
      const successCount = await CrawlLog.count({
        where: {
          ...where,
          status: 'completed'
        }
      });
      
      const successRate = totalCount > 0 ? (successCount / totalCount * 100).toFixed(2) : 0;
      
      return {
        todayCount,
        todayChapters,
        successRate: parseFloat(successRate)
      };
    } catch (error) {
      throw new Error(`获取日志统计失败: ${error.message}`);
    }
  }

  /**
   * 导出日志
   */
  async exportLogs(options = {}, format = 'csv') {
    try {
      const { search, userType, status, startDate, endDate } = options;
      
      // 构建查询条件（不分页，获取所有数据）
      const where = {};
      
      if (search) {
        where[Op.or] = [
          { novelTitle: { [Op.like]: `%${search}%` } },
          { url: { [Op.like]: `%${search}%` } }
        ];
      }
      
      if (userType !== 'all') {
        where.userType = userType;
      }
      
      if (status) {
        where.status = status;
      }
      
      if (startDate && endDate) {
        where.createdAt = {
          [Op.between]: [new Date(startDate), new Date(endDate)]
        };
      }
      
      const logs = await CrawlLog.findAll({
        where,
        order: [['createdAt', 'DESC']],
        include: [
          {
            model: User,
            as: 'user',
            attributes: ['nickname'],
            required: false
          }
        ]
      });
      
      // 转换数据格式
      const data = logs.map(log => ({
        '用户': log.user ? log.user.nickname : '匿名用户',
        '用户类型': log.userType === 'wechat' ? '微信用户' : '匿名用户',
        'IP地址': log.ipAddress || '-',
        '小说名称': log.novelTitle || '-',
        '作者': log.novelAuthor || '-',
        'URL': log.url,
        '状态': this.getStatusText(log.status),
        '开始时间': log.startTime ? new Date(log.startTime).toLocaleString('zh-CN') : '-',
        '结束时间': log.endTime ? new Date(log.endTime).toLocaleString('zh-CN') : '-',
        '爬取章节数': log.chaptersCount || 0,
        '总章节数': log.totalChapters || 0,
        '文件大小(KB)': log.fileSize ? (log.fileSize / 1024).toFixed(2) : 0,
        '错误信息': log.errorMessage || '-'
      }));
      
      if (format === 'csv') {
        const parser = new Parser();
        return parser.parse(data);
      }
      
      // 如果需要 Excel 格式，可以使用 exceljs
      return data;
    } catch (error) {
      throw new Error(`导出日志失败: ${error.message}`);
    }
  }

  /**
   * 获取状态文本
   */
  getStatusText(status) {
    const statusMap = {
      'pending': '等待中',
      'crawling': '爬取中',
      'completed': '已完成',
      'stopped': '已停止',
      'failed': '失败'
    };
    
    return statusMap[status] || status;
  }
}

module.exports = new LogService();
