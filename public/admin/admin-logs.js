let currentPage = 1;
const pageSize = 20;
let currentFilters = {
  search: '',
  userType: 'all',
  status: ''
};

// 加载日志列表
async function loadLogs(page = 1) {
  try {
    showLoading(document.getElementById('logTableContainer'));
    
    const params = new URLSearchParams({
      page,
      limit: pageSize,
      search: currentFilters.search,
      userType: currentFilters.userType,
      status: currentFilters.status
    });
    
    const data = await apiRequest(`/api/admin/logs?${params}`);
    
    if (data.success) {
      displayLogs(data.data.logs);
      displayPagination(data.data.page, data.data.totalPages);
      displayStats(data.data.stats);
      currentPage = page;
    }
  } catch (error) {
    showError(document.getElementById('logTableContainer'), error.message);
  }
}

// 显示日志列表
function displayLogs(logs) {
  const container = document.getElementById('logTableContainer');
  
  if (logs.length === 0) {
    container.innerHTML = '<div style="text-align: center; padding: 40px; color: #999;">暂无日志数据</div>';
    return;
  }
  
  let html = `
    <table>
      <thead>
        <tr>
          <th>用户</th>
          <th>小说名称</th>
          <th>URL</th>
          <th>状态</th>
          <th>章节数</th>
          <th>开始时间</th>
          <th>结束时间</th>
        </tr>
      </thead>
      <tbody>
  `;
  
  logs.forEach(log => {
    const statusColors = {
      'completed': '#28a745',
      'stopped': '#ffc107',
      'failed': '#dc3545',
      'crawling': '#17a2b8',
      'pending': '#6c757d'
    };
    
    const statusTexts = {
      'completed': '已完成',
      'stopped': '已停止',
      'failed': '失败',
      'crawling': '进行中',
      'pending': '等待中'
    };
    
    const userName = log.user ? log.user.nickname : '匿名用户';
    
    html += `
      <tr>
        <td>
          ${log.userType === 'wechat' ? '🔐' : '👤'} ${userName}
        </td>
        <td>${log.novelTitle || '-'}</td>
        <td><a href="${log.url}" target="_blank" style="color: #667eea; text-decoration: none;">${log.url.substring(0, 40)}...</a></td>
        <td>
          <span style="color: ${statusColors[log.status]}; font-weight: 500;">
            ${statusTexts[log.status] || log.status}
          </span>
        </td>
        <td>${log.chaptersCount || 0} / ${log.totalChapters || 0}</td>
        <td style="font-size: 12px;">${formatDate(log.startTime)}</td>
        <td style="font-size: 12px;">${formatDate(log.endTime)}</td>
      </tr>
    `;
  });
  
  html += '</tbody></table>';
  container.innerHTML = html;
}

// 显示统计信息
function displayStats(stats) {
  document.getElementById('todayCount').textContent = stats.todayCount || 0;
  document.getElementById('todayChapters').textContent = stats.todayChapters || 0;
  document.getElementById('successRate').textContent = (stats.successRate || 0) + '%';
}

// 显示分页
function displayPagination(currentPage, totalPages) {
  const container = document.getElementById('pagination');
  
  if (totalPages <= 1) {
    container.innerHTML = '';
    return;
  }
  
  let html = '';
  
  html += `<button ${currentPage === 1 ? 'disabled' : ''} onclick="loadLogs(${currentPage - 1})">上一页</button>`;
  
  for (let i = 1; i <= totalPages; i++) {
    if (i === 1 || i === totalPages || (i >= currentPage - 2 && i <= currentPage + 2)) {
      html += `<button class="${i === currentPage ? 'active' : ''}" onclick="loadLogs(${i})">${i}</button>`;
    } else if (i === currentPage - 3 || i === currentPage + 3) {
      html += '<span>...</span>';
    }
  }
  
  html += `<button ${currentPage === totalPages ? 'disabled' : ''} onclick="loadLogs(${currentPage + 1})">下一页</button>`;
  
  container.innerHTML = html;
}

// 导出日志
async function exportLogs() {
  try {
    const params = new URLSearchParams({
      search: currentFilters.search,
      userType: currentFilters.userType,
      status: currentFilters.status,
      format: 'csv'
    });
    
    const token = getAdminToken();
    const response = await fetch(`/api/admin/logs/export?${params}`, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });
    
    if (!response.ok) {
      throw new Error('导出失败');
    }
    
    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `crawl_logs_${Date.now()}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
    
    alert('导出成功！');
  } catch (error) {
    alert('导出失败: ' + error.message);
  }
}

// 搜索
let searchTimeout;
document.getElementById('searchInput').addEventListener('input', (e) => {
  clearTimeout(searchTimeout);
  searchTimeout = setTimeout(() => {
    currentFilters.search = e.target.value;
    loadLogs(1);
  }, 500);
});

// 用户类型筛选
document.getElementById('userTypeFilter').addEventListener('change', (e) => {
  currentFilters.userType = e.target.value;
  loadLogs(1);
});

// 状态筛选
document.getElementById('statusFilter').addEventListener('change', (e) => {
  currentFilters.status = e.target.value;
  loadLogs(1);
});

// 页面加载时获取数据
document.addEventListener('DOMContentLoaded', () => {
  loadLogs();
});
