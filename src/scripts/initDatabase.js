const { sequelize, Admin, SystemConfig } = require('../models');
const { testConnection, syncDatabase } = require('../config/database');

// 默认系统配置
const defaultConfigs = [
  {
    key: 'anonymousChapterLimit',
    value: '10',
    description: '匿名用户章节限制'
  },
  {
    key: 'requestDelay',
    value: '1500',
    description: '请求延迟时间（毫秒）'
  },
  {
    key: 'maxConcurrentTasks',
    value: '5',
    description: '最大并发任务数'
  },
  {
    key: 'fileExpiryHours',
    value: '24',
    description: '文件过期时间（小时）'
  }
];

async function initDatabase() {
  console.log('🚀 开始初始化数据库...\n');

  // 测试连接
  const connected = await testConnection();
  if (!connected) {
    console.error('❌ 数据库连接失败，退出初始化');
    process.exit(1);
  }

  // 同步数据库（创建表）
  const synced = await syncDatabase(false);
  if (!synced) {
    console.error('❌ 数据库同步失败，退出初始化');
    process.exit(1);
  }

  // 创建默认管理员账号
  try {
    const adminExists = await Admin.findOne({ where: { username: 'admin' } });
    
    if (!adminExists) {
      await Admin.create({
        username: 'admin',
        password: 'Admin@123456',
        email: 'admin@example.com',
        role: 'super_admin'
      });
      console.log('✅ 默认管理员账号已创建');
      console.log('   用户名: admin');
      console.log('   密码: Admin@123456');
      console.log('   ⚠️  请在首次登录后立即修改密码！\n');
    } else {
      console.log('ℹ️  管理员账号已存在，跳过创建\n');
    }
  } catch (error) {
    console.error('❌ 创建管理员账号失败:', error.message);
  }

  // 创建默认系统配置
  try {
    for (const config of defaultConfigs) {
      const exists = await SystemConfig.findOne({ where: { key: config.key } });
      
      if (!exists) {
        await SystemConfig.create(config);
        console.log(`✅ 创建配置: ${config.key} = ${config.value}`);
      }
    }
    console.log('\n✅ 系统配置初始化完成\n');
  } catch (error) {
    console.error('❌ 创建系统配置失败:', error.message);
  }

  console.log('🎉 数据库初始化完成！\n');
  process.exit(0);
}

// 运行初始化
initDatabase().catch(error => {
  console.error('❌ 初始化过程出错:', error);
  process.exit(1);
});
