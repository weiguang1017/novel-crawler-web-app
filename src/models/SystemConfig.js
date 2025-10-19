const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const SystemConfig = sequelize.define('SystemConfig', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  key: {
    type: DataTypes.STRING(100),
    unique: true,
    allowNull: false,
    comment: '配置键'
  },
  value: {
    type: DataTypes.TEXT,
    allowNull: false,
    comment: '配置值'
  },
  description: {
    type: DataTypes.STRING(500),
    allowNull: true,
    comment: '配置描述'
  },
  updatedBy: {
    type: DataTypes.INTEGER,
    allowNull: true,
    comment: '更新人（管理员ID）'
  }
}, {
  tableName: 'system_configs',
  timestamps: true,
  indexes: [
    {
      unique: true,
      fields: ['key']
    }
  ]
});

module.exports = SystemConfig;
