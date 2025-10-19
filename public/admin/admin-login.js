// DOM 元素
const loginForm = document.getElementById('loginForm');
const usernameInput = document.getElementById('username');
const passwordInput = document.getElementById('password');
const rememberCheckbox = document.getElementById('remember');
const loginBtn = document.getElementById('loginBtn');
const errorMessage = document.getElementById('errorMessage');

// 检查是否已登录
checkLoginStatus();

// 表单提交
loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const username = usernameInput.value.trim();
  const password = passwordInput.value;
  
  if (!username || !password) {
    showError('请输入用户名和密码');
    return;
  }
  
  // 禁用按钮
  loginBtn.disabled = true;
  loginBtn.textContent = '登录中...';
  hideError();
  
  try {
    const response = await fetch('/api/admin/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ username, password })
    });
    
    const data = await response.json();
    
    if (data.success) {
      // 保存 token
      localStorage.setItem('adminToken', data.data.token);
      
      // 如果勾选了"记住我"，保存用户名
      if (rememberCheckbox.checked) {
        localStorage.setItem('adminUsername', username);
      } else {
        localStorage.removeItem('adminUsername');
      }
      
      // 跳转到仪表板
      window.location.href = '/admin/dashboard.html';
    } else {
      showError(data.error.message || '登录失败');
      loginBtn.disabled = false;
      loginBtn.textContent = '登录';
    }
  } catch (error) {
    showError('网络错误，请稍后重试');
    loginBtn.disabled = false;
    loginBtn.textContent = '登录';
  }
});

// 显示错误消息
function showError(message) {
  errorMessage.textContent = message;
  errorMessage.classList.remove('hidden');
}

// 隐藏错误消息
function hideError() {
  errorMessage.classList.add('hidden');
}

// 检查登录状态
async function checkLoginStatus() {
  const token = localStorage.getItem('adminToken');
  
  if (token) {
    try {
      const response = await fetch('/api/admin/me', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (response.ok) {
        // 已登录，跳转到仪表板
        window.location.href = '/admin/dashboard.html';
        return;
      }
    } catch (error) {
      // 忽略错误，继续显示登录页面
    }
  }
  
  // 恢复记住的用户名
  const savedUsername = localStorage.getItem('adminUsername');
  if (savedUsername) {
    usernameInput.value = savedUsername;
    rememberCheckbox.checked = true;
    passwordInput.focus();
  } else {
    usernameInput.focus();
  }
}
