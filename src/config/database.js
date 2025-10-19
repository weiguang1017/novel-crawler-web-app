const { Sequelize } = require('sequelize');
const path = require('path');

// 数据库配置
const dbConfig = {
  dialect: 'sqlite',
  storage: path.join(__dirname, '../../data/database.sqlite'),
  dialectModule: require('@vscode/sqlite3'),
  logging: process.env.NODE_ENV === 'development' ? console.log : false,
  define: {
    timestamps: true,
    underscored: false,
    freezeTableName: true
  }
};

// 创建 Sequelize 实例
const sequelize = new Sequelize(dbConfig);

// 测试数据库连接
async function testConnection() {
  try {
    await sequelize.authenticate();
    console.log('✅ 数据库连接成功');
    return true;
  } catch (error) {
    console.error('❌ 数据库连接失败:', error);
    return false;
  }
}

// 同步数据库（创建表）
async function syncDatabase(force = false) {
  try {
    await sequelize.sync({ force });
    console.log(`✅ 数据库同步完成 ${force ? '(强制重建)' : ''}`);
    return true;
  } catch (error) {
    console.error('❌ 数据库同步失败:', error);
    return false;
  }
}

module.exports = {
  sequelize,
  testConnection,
  syncDatabase
};
