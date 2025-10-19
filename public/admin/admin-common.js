// 通用函数和变量

// 获取 token
function getAdminToken() {
  return localStorage.getItem('adminToken');
}

// 检查登录状态
async function checkAuth() {
  const token = getAdminToken();
  
  if (!token) {
    window.location.href = '/admin/login.html';
    return null;
  }
  
  try {
    const response = await fetch('/api/admin/me', {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });
    
    if (!response.ok) {
      localStorage.removeItem('adminToken');
      window.location.href = '/admin/login.html';
      return null;
    }
    
    const data = await response.json();
    return data.data;
  } catch (error) {
    console.error('认证失败:', error);
    window.location.href = '/admin/login.html';
    return null;
  }
}

// 登出
function logout() {
  if (confirm('确定要登出吗？')) {
    localStorage.removeItem('adminToken');
    window.location.href = '/admin/login.html';
  }
}

// API 请求封装
async function apiRequest(url, options = {}) {
  const token = getAdminToken();
  
  const defaultOptions = {
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    }
  };
  
  const mergedOptions = {
    ...defaultOptions,
    ...options,
    headers: {
      ...defaultOptions.headers,
      ...options.headers
    }
  };
  
  try {
    const response = await fetch(url, mergedOptions);
    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.error?.message || '请求失败');
    }
    
    return data;
  } catch (error) {
    throw error;
  }
}

// 格式化日期
function formatDate(dateString) {
  if (!dateString) return '-';
  const date = new Date(dateString);
  return date.toLocaleString('zh-CN');
}

// 格式化文件大小
function formatFileSize(bytes) {
  if (!bytes) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}

// 显示加载状态
function showLoading(element) {
  element.innerHTML = '<div style="text-align: center; padding: 20px;">加载中...</div>';
}

// 显示错误
function showError(element, message) {
  element.innerHTML = `<div style="text-align: center; padding: 20px; color: #c33;">${message}</div>`;
}

// 初始化页面
document.addEventListener('DOMContentLoaded', async () => {
  const admin = await checkAuth();
  
  if (admin) {
    // 显示管理员名称
    const adminNameElement = document.getElementById('adminName');
    if (adminNameElement) {
      adminNameElement.textContent = admin.username;
    }
  }
});
