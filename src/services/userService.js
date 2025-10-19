const { User, CrawlLog } = require('../models');
const { Op } = require('sequelize');

class UserService {
  /**
   * 创建或更新用户
   */
  async createOrUpdateUser(wechatUserInfo) {
    try {
      const { openid, nickname, avatar, unionid } = wechatUserInfo;
      
      let user = await User.findOne({ where: { openid } });
      
      if (user) {
        // 更新用户信息
        await user.update({
          nickname,
          avatar,
          unionid,
          lastLoginAt: new Date()
        });
      } else {
        // 创建新用户
        user = await User.create({
          openid,
          nickname,
          avatar,
          unionid,
          lastLoginAt: new Date()
        });
      }
      
      return user;
    } catch (error) {
      throw new Error(`创建或更新用户失败: ${error.message}`);
    }
  }

  /**
   * 根据 ID 获取用户
   */
  async getUserById(userId) {
    try {
      const user = await User.findByPk(userId);
      return user;
    } catch (error) {
      throw new Error(`获取用户失败: ${error.message}`);
    }
  }

  /**
   * 根据 openid 获取用户
   */
  async getUserByOpenid(openid) {
    try {
      const user = await User.findOne({ where: { openid } });
      return user;
    } catch (error) {
      throw new Error(`获取用户失败: ${error.message}`);
    }
  }

  /**
   * 更新最后登录时间
   */
  async updateLastLogin(userId) {
    try {
      const user = await User.findByPk(userId);
      
      if (user) {
        await user.update({ lastLoginAt: new Date() });
      }
      
      return user;
    } catch (error) {
      throw new Error(`更新登录时间失败: ${error.message}`);
    }
  }

  /**
   * 获取用户统计
   */
  async getUserStats(userId) {
    try {
      // 总爬取次数
      const totalCrawls = await CrawlLog.count({
        where: { userId }
      });
      
      // 总章节数
      const crawlLogs = await CrawlLog.findAll({
        where: { userId },
        attributes: ['chaptersCount']
      });
      
      const totalChapters = crawlLogs.reduce((sum, log) => sum + (log.chaptersCount || 0), 0);
      
      // 成功率
      const successfulCrawls = await CrawlLog.count({
        where: {
          userId,
          status: 'completed'
        }
      });
      
      const successRate = totalCrawls > 0 ? (successfulCrawls / totalCrawls * 100).toFixed(2) : 0;
      
      return {
        totalCrawls,
        totalChapters,
        successRate: parseFloat(successRate)
      };
    } catch (error) {
      throw new Error(`获取用户统计失败: ${error.message}`);
    }
  }

  /**
   * 获取用户列表（管理后台）
   */
  async getUsers(options = {}) {
    try {
      const {
        page = 1,
        limit = 20,
        search = '',
        sortBy = 'createdAt',
        order = 'DESC'
      } = options;
      
      const offset = (page - 1) * limit;
      
      // 构建查询条件
      const where = {};
      
      if (search) {
        where[Op.or] = [
          { nickname: { [Op.like]: `%${search}%` } },
          { openid: { [Op.like]: `%${search}%` } }
        ];
      }
      
      // 查询用户
      const { count, rows } = await User.findAndCountAll({
        where,
        limit,
        offset,
        order: [[sortBy, order]],
        attributes: ['id', 'openid', 'nickname', 'avatar', 'chapterLimit', 'isActive', 'createdAt', 'lastLoginAt']
      });
      
      // 为每个用户获取爬取次数
      const usersWithStats = await Promise.all(
        rows.map(async (user) => {
          const crawlCount = await CrawlLog.count({
            where: { userId: user.id }
          });
          
          return {
            ...user.toJSON(),
            crawlCount
          };
        })
      );
      
      return {
        users: usersWithStats,
        total: count,
        page,
        totalPages: Math.ceil(count / limit)
      };
    } catch (error) {
      throw new Error(`获取用户列表失败: ${error.message}`);
    }
  }

  /**
   * 获取用户详情（包含统计和最近日志）
   */
  async getUserDetail(userId) {
    try {
      const user = await User.findByPk(userId);
      
      if (!user) {
        throw new Error('用户不存在');
      }
      
      // 获取统计
      const stats = await this.getUserStats(userId);
      
      // 获取最近的爬取日志
      const recentLogs = await CrawlLog.findAll({
        where: { userId },
        limit: 10,
        order: [['createdAt', 'DESC']],
        attributes: ['id', 'url', 'novelTitle', 'status', 'chaptersCount', 'startTime', 'endTime', 'createdAt']
      });
      
      return {
        user: user.toJSON(),
        stats,
        recentLogs: recentLogs.map(log => log.toJSON())
      };
    } catch (error) {
      throw new Error(`获取用户详情失败: ${error.message}`);
    }
  }
}

module.exports = new UserService();
