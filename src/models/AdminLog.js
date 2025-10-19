const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const AdminLog = sequelize.define('AdminLog', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  adminId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    comment: '管理员ID'
  },
  action: {
    type: DataTypes.STRING(100),
    allowNull: false,
    comment: '操作类型'
  },
  target: {
    type: DataTypes.STRING(200),
    allowNull: true,
    comment: '操作对象'
  },
  details: {
    type: DataTypes.TEXT,
    allowNull: true,
    comment: '详细信息（JSON）'
  },
  ipAddress: {
    type: DataTypes.STRING(50),
    allowNull: true,
    comment: 'IP 地址'
  }
}, {
  tableName: 'admin_logs',
  timestamps: true,
  updatedAt: false,
  indexes: [
    {
      fields: ['adminId']
    },
    {
      fields: ['createdAt']
    },
    {
      fields: ['action']
    }
  ]
});

module.exports = AdminLog;
