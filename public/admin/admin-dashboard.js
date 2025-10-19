// 加载统计数据
async function loadStats() {
  try {
    const data = await apiRequest('/api/admin/stats');
    
    if (data.success) {
      const stats = data.data.overview;
      
      document.getElementById('totalUsers').textContent = stats.totalUsers || 0;
      document.getElementById('totalCrawls').textContent = stats.totalCrawls || 0;
      document.getElementById('activeUsers').textContent = stats.activeUsersToday || 0;
      document.getElementById('todayCrawls').textContent = stats.todayCount || 0;
    }
  } catch (error) {
    console.error('加载统计数据失败:', error);
  }
}

// 页面加载时获取数据
document.addEventListener('DOMContentLoaded', () => {
  loadStats();
});
