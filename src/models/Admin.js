const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');
const bcrypt = require('bcryptjs');

const Admin = sequelize.define('Admin', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  username: {
    type: DataTypes.STRING(50),
    unique: true,
    allowNull: false,
    comment: '用户名'
  },
  password: {
    type: DataTypes.STRING(255),
    allowNull: false,
    comment: '密码（bcrypt 加密）'
  },
  email: {
    type: DataTypes.STRING(100),
    allowNull: true,
    comment: '邮箱'
  },
  role: {
    type: DataTypes.STRING(20),
    defaultValue: 'admin',
    comment: 'super_admin | admin'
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
  },
  loginAttempts: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    comment: '登录失败次数'
  },
  lockedUntil: {
    type: DataTypes.DATE,
    allowNull: true,
    comment: '锁定到期时间'
  }
}, {
  tableName: 'admins',
  timestamps: true,
  indexes: [
    {
      unique: true,
      fields: ['username']
    }
  ],
  hooks: {
    beforeCreate: async (admin) => {
      if (admin.password) {
        admin.password = await bcrypt.hash(admin.password, 10);
      }
    },
    beforeUpdate: async (admin) => {
      if (admin.changed('password')) {
        admin.password = await bcrypt.hash(admin.password, 10);
      }
    }
  }
});

// 实例方法：验证密码
Admin.prototype.validatePassword = async function(password) {
  return await bcrypt.compare(password, this.password);
};

// 实例方法：检查是否被锁定
Admin.prototype.isLocked = function() {
  return this.lockedUntil && this.lockedUntil > new Date();
};

module.exports = Admin;
