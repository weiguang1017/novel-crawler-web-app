const { sequelize } = require('../config/database');
const User = require('./User');
const CrawlLog = require('./CrawlLog');
const Admin = require('./Admin');
const SystemConfig = require('./SystemConfig');
const AdminLog = require('./AdminLog');

// 定义模型关联关系

// User 和 CrawlLog 的关系
User.hasMany(CrawlLog, {
  foreignKey: 'userId',
  as: 'crawlLogs'
});

CrawlLog.belongsTo(User, {
  foreignKey: 'userId',
  as: 'user'
});

// Admin 和 SystemConfig 的关系
Admin.hasMany(SystemConfig, {
  foreignKey: 'updatedBy',
  as: 'configUpdates'
});

SystemConfig.belongsTo(Admin, {
  foreignKey: 'updatedBy',
  as: 'updater'
});

// Admin 和 AdminLog 的关系
Admin.hasMany(AdminLog, {
  foreignKey: 'adminId',
  as: 'logs'
});

AdminLog.belongsTo(Admin, {
  foreignKey: 'adminId',
  as: 'admin'
});

// 导出所有模型
module.exports = {
  sequelize,
  User,
  CrawlLog,
  Admin,
  SystemConfig,
  AdminLog
};
