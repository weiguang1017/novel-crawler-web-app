let currentPage = 1;
const pageSize = 20;

// 加载用户列表
async function loadUsers(page = 1, search = '') {
  try {
    showLoading(document.getElementById('userTableContainer'));
    
    const data = await apiRequest(`/api/admin/users?page=${page}&limit=${pageSize}&search=${encodeURIComponent(search)}`);
    
    if (data.success) {
      displayUsers(data.data.users);
      displayPagination(data.data.page, data.data.totalPages);
      currentPage = page;
    }
  } catch (error) {
    showError(document.getElementById('userTableContainer'), error.message);
  }
}

// 显示用户列表
function displayUsers(users) {
  const container = document.getElementById('userTableContainer');
  
  if (users.length === 0) {
    container.innerHTML = '<div style="text-align: center; padding: 40px; color: #999;">暂无用户数据</div>';
    return;
  }
  
  let html = `
    <table>
      <thead>
        <tr>
          <th>ID</th>
          <th>昵称</th>
          <th>OpenID</th>
          <th>章节限制</th>
          <th>爬取次数</th>
          <th>注册时间</th>
          <th>最后登录</th>
          <th>状态</th>
        </tr>
      </thead>
      <tbody>
  `;
  
  users.forEach(user => {
    html += `
      <tr>
        <td>${user.id}</td>
        <td>
          ${user.avatar ? `<img src="${user.avatar}" style="width: 24px; height: 24px; border-radius: 50%; vertical-align: middle; margin-right: 8px;">` : ''}
          ${user.nickname}
        </td>
        <td><code style="font-size: 12px;">${user.openid.substring(0, 16)}...</code></td>
        <td>${user.chapterLimit}</td>
        <td>${user.crawlCount || 0}</td>
        <td>${formatDate(user.createdAt)}</td>
        <td>${formatDate(user.lastLoginAt)}</td>
        <td>
          <span style="color: ${user.isActive ? '#28a745' : '#dc3545'};">
            ${user.isActive ? '✓ 激活' : '✗ 禁用'}
          </span>
        </td>
      </tr>
    `;
  });
  
  html += '</tbody></table>';
  container.innerHTML = html;
}

// 显示分页
function displayPagination(currentPage, totalPages) {
  const container = document.getElementById('pagination');
  
  if (totalPages <= 1) {
    container.innerHTML = '';
    return;
  }
  
  let html = '';
  
  // 上一页
  html += `<button ${currentPage === 1 ? 'disabled' : ''} onclick="loadUsers(${currentPage - 1})">上一页</button>`;
  
  // 页码
  for (let i = 1; i <= totalPages; i++) {
    if (i === 1 || i === totalPages || (i >= currentPage - 2 && i <= currentPage + 2)) {
      html += `<button class="${i === currentPage ? 'active' : ''}" onclick="loadUsers(${i})">${i}</button>`;
    } else if (i === currentPage - 3 || i === currentPage + 3) {
      html += '<span>...</span>';
    }
  }
  
  // 下一页
  html += `<button ${currentPage === totalPages ? 'disabled' : ''} onclick="loadUsers(${currentPage + 1})">下一页</button>`;
  
  container.innerHTML = html;
}

// 搜索
let searchTimeout;
document.getElementById('searchInput').addEventListener('input', (e) => {
  clearTimeout(searchTimeout);
  searchTimeout = setTimeout(() => {
    loadUsers(1, e.target.value);
  }, 500);
});

// 页面加载时获取数据
document.addEventListener('DOMContentLoaded', () => {
  loadUsers();
});
