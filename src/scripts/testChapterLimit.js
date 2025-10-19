const { SystemConfig } = require('../models');
const { testConnection } = require('../config/database');

async function testChapterLimit() {
  console.log('🧪 测试章节限制配置...\n');

  const connected = await testConnection();
  if (!connected) {
    console.error('❌ 数据库连接失败');
    process.exit(1);
  }

  try {
    // 查询匿名用户章节限制
    const config = await SystemConfig.findOne({
      where: { key: 'anonymousChapterLimit' }
    });

    if (config) {
      console.log('✅ 找到配置:');
      console.log(`   键: ${config.key}`);
      console.log(`   值: ${config.value}`);
      console.log(`   描述: ${config.description}`);
      console.log(`   更新时间: ${config.updatedAt}`);
      
      const limit = parseInt(config.value);
      console.log(`\n📊 当前匿名用户章节限制: ${limit} 章`);
      
      if (limit === 10) {
        console.log('✅ 配置正确（默认值 10）');
      } else {
        console.log(`⚠️  配置已修改为 ${limit}`);
      }
    } else {
      console.log('❌ 未找到配置，将使用默认值 10');
    }

    // 查询所有配置
    console.log('\n📋 所有系统配置:');
    const allConfigs = await SystemConfig.findAll();
    allConfigs.forEach(cfg => {
      console.log(`   ${cfg.key}: ${cfg.value}`);
    });

  } catch (error) {
    console.error('❌ 测试失败:', error);
  }

  process.exit(0);
}

testChapterLimit();
