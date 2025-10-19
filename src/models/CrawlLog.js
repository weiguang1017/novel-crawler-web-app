const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const CrawlLog = sequelize.define('CrawlLog', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  userId: {
    type: DataTypes.INTEGER,
    allowNull: true,
    comment: '用户ID，NULL 表示匿名用户'
  },
  userType: {
    type: DataTypes.STRING(20),
    allowNull: false,
    defaultValue: 'anonymous',
    comment: 'wechat | anonymous'
  },
  ipAddress: {
    type: DataTypes.STRING(50),
    allowNull: true,
    comment: 'IP 地址'
  },
  url: {
    type: DataTypes.STRING(1000),
    allowNull: false,
    comment: '爬取的 URL'
  },
  novelTitle: {
    type: DataTypes.STRING(200),
    allowNull: true,
    comment: '小说名称'
  },
  novelAuthor: {
    type: DataTypes.STRING(100),
    allowNull: true,
    comment: '作者'
  },
  status: {
    type: DataTypes.STRING(20),
    allowNull: false,
    defaultValue: 'pending',
    comment: 'pending | crawling | completed | stopped | failed'
  },
  startTime: {
    type: DataTypes.DATE,
    allowNull: false,
    defaultValue: DataTypes.NOW,
    comment: '开始时间'
  },
  endTime: {
    type: DataTypes.DATE,
    allowNull: true,
    comment: '结束时间'
  },
  chaptersCount: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    comment: '爬取的章节数'
  },
  totalChapters: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    comment: '小说总章节数'
  },
  fileSize: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    comment: '文件大小（字节）'
  },
  fileId: {
    type: DataTypes.STRING(100),
    allowNull: true,
    comment: '生成的文件 ID'
  },
  errorMessage: {
    type: DataTypes.TEXT,
    allowNull: true,
    comment: '错误信息'
  }
}, {
  tableName: 'crawl_logs',
  timestamps: true,
  indexes: [
    {
      fields: ['userId']
    },
    {
      fields: ['createdAt']
    },
    {
      fields: ['status']
    },
    {
      fields: ['novelTitle']
    }
  ]
});

module.exports = CrawlLog;
