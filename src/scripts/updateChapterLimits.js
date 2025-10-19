const { SystemConfig, User } = require('../models');
const { testConnection } = require('../config/database');

async function updateChapterLimits() {
  console.log('🚀 开始更新章节限制...\n');

  // 测试连接
  const connected = await testConnection();
  if (!connected) {
    console.error('❌ 数据库连接失败');
    process.exit(1);
  }

  try {
    // 更新匿名用户章节限制为 10
    await SystemConfig.update(
      { value: '10' },
      { where: { key: 'anonymousChapterLimit' } }
    );
    console.log('✅ 已更新匿名用户章节限制为 10');

    // 删除登录用户章节限制配置（登录用户无限制）
    const deleted = await SystemConfig.destroy({
      where: { key: 'loginChapterLimit' }
    });
    if (deleted) {
      console.log('✅ 已删除登录用户章节限制配置（登录用户无限制）');
    }

    console.log('\n🎉 章节限制更新完成！');
    console.log('📝 说明：');
    console.log('   - 匿名用户：限制 10 章（可在管理后台配置）');
    console.log('   - 登录用户：无限制');
  } catch (error) {
    console.error('❌ 更新失败:', error);
  }

  process.exit(0);
}

updateChapterLimits();
