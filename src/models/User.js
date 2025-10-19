const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const User = sequelize.define('User', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  openid: {
    type: DataTypes.STRING(100),
    unique: true,
    allowNull: false,
    comment: '微信 openid'
  },
  nickname: {
    type: DataTypes.STRING(100),
    allowNull: false,
    comment: '微信昵称'
  },
  avatar: {
    type: DataTypes.STRING(500),
    allowNull: true,
    comment: '头像 URL'
  },
  unionid: {
    type: DataTypes.STRING(100),
    allowNull: true,
    comment: '微信 unionid'
  },
  chapterLimit: {
    type: DataTypes.INTEGER,
    defaultValue: 10000,
    comment: '章节限制'
  },
  isActive: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
    comment: '是否激活'
  },
  lastLoginAt: {
    type: DataTypes.DATE,
    allowNull: true,
    comment: '最后登录时间'
  }
}, {
  tableName: 'users',
  timestamps: true,
  indexes: [
    {
      unique: true,
      fields: ['openid']
    },
    {
      fields: ['createdAt']
    }
  ]
});

module.exports = User;
