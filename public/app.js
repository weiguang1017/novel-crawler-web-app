// DOM元素
const form = document.getElementById('crawlForm');
const urlInput = document.getElementById('urlInput');
const submitBtn = document.getElementById('submitBtn');
const stopBtn = document.getElementById('stopBtn');
const errorMessage = document.getElementById('errorMessage');
const progressSection = document.getElementById('progressSection');
const progressText = document.getElementById('progressText');
const progressPercent = document.getElementById('progressPercent');
const progressFill = document.getElementById('progressFill');
const currentChapter = document.getElementById('currentChapter');
const downloadSection = document.getElementById('downloadSection');
const downloadLink = document.getElementById('downloadLink');

// 登录相关元素
const loginBtn = document.getElementById('loginBtn');
const userInfo = document.getElementById('userInfo');
const userName = document.getElementById('userName');
const logoutBtn = document.getElementById('logoutBtn');
const loginModal = document.getElementById('loginModal');
const closeModal = document.getElementById('closeModal');
const qrCode = document.getElementById('qrCode');
const qrStatus = document.getElementById('qrStatus');
const testLoginBtn = document.getElementById('testLoginBtn');
const chapterLimitInfo = document.getElementById('chapterLimitInfo');

let pollInterval = null;
let qrPollInterval = null;
let currentQrId = null;
let currentTaskId = null;
let authToken = localStorage.getItem('authToken');

// 初始化
document.addEventListener('DOMContentLoaded', () => {
  checkLoginStatus();
  
  // 登录按钮
  loginBtn.addEventListener('click', showLoginModal);
  
  // 关闭弹窗
  closeModal.addEventListener('click', hideLoginModal);
  loginModal.addEventListener('click', (e) => {
    if (e.target === loginModal) hideLoginModal();
  });
  
  // 登出按钮
  logoutBtn.addEventListener('click', logout);
  
  // 测试登录按钮
  testLoginBtn.addEventListener('click', testLogin);
  
  // 停止按钮
  stopBtn.addEventListener('click', stopCrawling);
});

// 检查登录状态
async function checkLoginStatus() {
  try {
    const headers = {};
    if (authToken) {
      headers['Authorization'] = `Bearer ${authToken}`;
    }
    
    const response = await fetch('/api/auth/user', { headers });
    const data = await response.json();
    
    if (data.success && data.data.isLoggedIn) {
      updateUIForLoggedIn(data.data);
    } else {
      updateUIForLoggedOut();
    }
  } catch (error) {
    console.error('检查登录状态失败:', error);
    updateUIForLoggedOut();
  }
}

// 更新UI - 已登录
function updateUIForLoggedIn(userData) {
  loginBtn.classList.add('hidden');
  userInfo.classList.remove('hidden');
  
  // 显示用户昵称和头像
  if (userData.user.avatar) {
    userName.innerHTML = `
      <img src="${userData.user.avatar}" alt="${userData.user.nickname}" 
           style="width: 24px; height: 24px; border-radius: 50%; vertical-align: middle; margin-right: 8px;" />
      ${userData.user.nickname}
    `;
  } else {
    userName.textContent = userData.user.nickname;
  }
  
  // 隐藏章节限制提示
  chapterLimitInfo.classList.add('hidden');
}

// 更新UI - 未登录
async function updateUIForLoggedOut() {
  loginBtn.classList.remove('hidden');
  userInfo.classList.add('hidden');
  
  // 获取匿名用户章节限制配置
  let chapterLimit = 10; // 默认值
  try {
    const response = await fetch('/api/system/anonymous-limit');
    if (response.ok) {
      const data = await response.json();
      if (data.success) {
        chapterLimit = data.data.limit;
      }
    }
  } catch (error) {
    console.log('获取章节限制失败，使用默认值');
  }
  
  // 显示未登录用户的章节限制提示
  chapterLimitInfo.classList.remove('hidden');
  chapterLimitInfo.innerHTML = `⚠️ 未登录用户仅获取前 <strong>${chapterLimit}章节</strong> 内容`;
  chapterLimitInfo.className = 'chapter-limit-info warning';
  
  authToken = null;
  localStorage.removeItem('authToken');
}

// 显示登录弹窗
function showLoginModal() {
  loginModal.classList.remove('hidden');
  loginModal.classList.add('show');
  generateQRCode();
}

// 隐藏登录弹窗
function hideLoginModal() {
  loginModal.classList.remove('show');
  loginModal.classList.add('hidden');
  stopQRPolling();
}

// 生成二维码
async function generateQRCode() {
  try {
    qrCode.innerHTML = '<div class="qr-loading">生成二维码中...</div>';
    qrStatus.textContent = '';
    
    const response = await fetch('/api/auth/wechat/qr', { method: 'POST' });
    const data = await response.json();
    
    if (data.success) {
      currentQrId = data.data.qrId;
      // 显示真实的二维码图片
      qrCode.innerHTML = `
        <div style="padding: 20px; text-align: center;">
          <img src="${data.data.qrCodeUrl}" alt="微信登录二维码" style="width: 200px; height: 200px; border: 1px solid #eee;" />
          <div style="font-size: 12px; color: #999; margin-top: 10px;">请使用微信扫描二维码登录</div>
        </div>
      `;
      startQRPolling();
    }
  } catch (error) {
    qrCode.innerHTML = '<div class="qr-loading">生成失败，请重试</div>';
  }
}

// 开始轮询二维码状态
function startQRPolling() {
  qrPollInterval = setInterval(async () => {
    try {
      const response = await fetch(`/api/auth/wechat/status/${currentQrId}`);
      const data = await response.json();
      
      if (data.success) {
        const status = data.data.status;
        
        if (status === 'scanned') {
          qrStatus.textContent = '已扫描，请在手机上确认...';
        } else if (status === 'confirmed') {
          qrStatus.textContent = '登录成功！';
          authToken = data.data.token;
          localStorage.setItem('authToken', authToken);
          
          setTimeout(() => {
            hideLoginModal();
            // 刷新页面使限制立即生效
            window.location.reload();
          }, 1000);
        } else if (status === 'expired') {
          qrStatus.textContent = '二维码已过期，请刷新';
          stopQRPolling();
        }
      }
    } catch (error) {
      console.error('轮询失败:', error);
    }
  }, 2000);
}

// 停止轮询二维码
function stopQRPolling() {
  if (qrPollInterval) {
    clearInterval(qrPollInterval);
    qrPollInterval = null;
  }
}

// 测试登录（开发用）
async function testLogin() {
  if (!currentQrId) return;
  
  try {
    await fetch('/api/auth/wechat/simulate-scan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ qrId: currentQrId })
    });
    qrStatus.textContent = '模拟扫码成功，等待确认...';
  } catch (error) {
    qrStatus.textContent = '操作失败';
  }
}

// 登出
async function logout() {
  try {
    if (authToken) {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${authToken}` }
      });
    }
    updateUIForLoggedOut();
  } catch (error) {
    console.error('登出失败:', error);
    updateUIForLoggedOut();
  }
}

// 表单提交处理
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const url = urlInput.value.trim();
  
  // 前端URL验证
  if (!validateURL(url)) {
    showError('请输入有效的URL地址');
    return;
  }
  
  // 重置UI
  hideError();
  hideProgress();
  hideDownload();
  
  // 禁用提交按钮
  setLoading(true);
  
  try {
    // 提交爬取请求
    const headers = {
      'Content-Type': 'application/json'
    };
    if (authToken) {
      headers['Authorization'] = `Bearer ${authToken}`;
    }
    
    const response = await fetch('/api/crawl', {
      method: 'POST',
      headers,
      body: JSON.stringify({ url })
    });
    
    const data = await response.json();
    
    if (!data.success) {
      showError(data.error.code || data.error.message || '请求失败', true);
      setLoading(false);
      return;
    }
    
    // 保存当前任务ID
    currentTaskId = data.taskId;
    
    // 显示停止按钮
    showStopButton();
    
    // 开始轮询进度
    startPolling(data.taskId);
    
  } catch (error) {
    showError('网络错误，请稍后重试');
    setLoading(false);
  }
});

// 停止爬取
async function stopCrawling() {
  if (!currentTaskId) return;
  
  if (!confirm('确定要停止爬取吗？\n\n已爬取的章节将立即保存为TXT文件。')) {
    return;
  }
  
  try {
    stopBtn.disabled = true;
    stopBtn.textContent = '正在停止...';
    
    const response = await fetch(`/api/stop/${currentTaskId}`, {
      method: 'POST'
    });
    
    const data = await response.json();
    
    if (data.success) {
      // 显示友好提示
      currentChapter.textContent = '⏸️ 已停止，正在保存已爬取的内容...';
    } else {
      showError('停止失败: ' + (data.error?.message || '未知错误'));
      stopBtn.disabled = false;
      stopBtn.textContent = '停止';
    }
  } catch (error) {
    showError('停止请求失败');
    stopBtn.disabled = false;
    stopBtn.textContent = '停止';
  }
}

// 显示停止按钮
function showStopButton() {
  stopBtn.classList.remove('hidden');
  stopBtn.disabled = false;
  stopBtn.textContent = '停止';
}

// 隐藏停止按钮
function hideStopButton() {
  stopBtn.classList.add('hidden');
  stopBtn.disabled = false;
  stopBtn.textContent = '停止';
}

// URL验证
function validateURL(url) {
  try {
    new URL(url);
    return url.startsWith('http://') || url.startsWith('https://');
  } catch {
    return false;
  }
}

// 开始轮询进度
function startPolling(taskId) {
  showProgress();
  
  pollInterval = setInterval(async () => {
    try {
      const response = await fetch(`/api/progress/${taskId}`);
      const data = await response.json();
      
      if (!data.success) {
        stopPolling();
        showError(data.error.message || '查询进度失败');
        setLoading(false);
        return;
      }
      
      updateProgress(data);
      
      // 检查任务是否完成
      if (data.status === 'completed') {
        console.log('[前端] 任务完成，fileId:', data.fileId);
        stopPolling();
        hideStopButton();
        showDownload(data.fileId);
        setLoading(false);
      } else if (data.status === 'stopped') {
        console.log('[前端] 收到stopped状态，完整数据:', JSON.stringify(data));
        console.log('[前端] fileId:', data.fileId);
        stopPolling();
        hideStopButton();
        setLoading(false);
        if (data.fileId) {
          console.log('[前端] 有fileId，显示下载按钮');
          showDownload(data.fileId);
        } else {
          console.log('[前端] 无fileId，显示提示信息');
          // 不显示错误，只显示提示
          hideProgress();
          progressSection.classList.remove('hidden');
          currentChapter.textContent = '⏸️ 已停止，暂无可保存的内容';
        }
      } else if (data.status === 'failed') {
        console.log('[前端] 任务失败，错误:', data.error);
        stopPolling();
        hideStopButton();
        // 只有在不是STOPPED_BY_USER错误时才显示错误
        if (data.error && !data.error.includes('STOPPED_BY_USER')) {
          showError(data.error || '爬取失败');
        }
        setLoading(false);
      }
      
    } catch (error) {
      stopPolling();
      showError('网络错误，请刷新页面重试');
      setLoading(false);
    }
  }, 2000); // 每2秒查询一次
}

// 停止轮询
function stopPolling() {
  if (pollInterval) {
    clearInterval(pollInterval);
    pollInterval = null;
  }
  currentTaskId = null;
}

// 更新进度显示
function updateProgress(data) {
  const { progress, total, currentChapter: chapter, isLimited, totalChapters } = data;
  
  if (total > 0) {
    const percent = Math.round((progress / total) * 100);
    progressPercent.textContent = `${percent}%`;
    progressFill.style.width = `${percent}%`;
    progressText.textContent = `${progress} / ${total} 章节`;
    
    // 如果有限制，显示提示
    if (isLimited && totalChapters) {
      progressText.textContent += ` (完整版共${totalChapters}章)`;
    }
  } else {
    progressPercent.textContent = '0%';
    progressFill.style.width = '0%';
    progressText.textContent = '准备中...';
  }
  
  if (chapter) {
    currentChapter.textContent = chapter;
  }
}

// 显示下载链接
function showDownload(fileId) {
  hideProgress();
  downloadSection.classList.remove('hidden');
  downloadLink.href = `/api/download/${fileId}`;
}

// 显示错误消息
function showError(message, showRetry = false) {
  // 根据错误类型提供更友好的提示
  const errorMessages = {
    'INVALID_URL': '❌ 请输入有效的URL地址',
    'NETWORK_ERROR': '🌐 无法访问该网站，请检查URL或稍后重试',
    'TIMEOUT': '⏱️ 请求超时，请稍后重试',
    'TASK_NOT_FOUND': '❓ 任务不存在',
    'FILE_NOT_FOUND': '📁 文件不存在或已过期'
  };
  
  // 如果有预定义的错误消息，使用它
  const displayMessage = errorMessages[message] || `⚠️ ${message}`;
  
  errorMessage.innerHTML = displayMessage;
  
  // 如果需要显示重试按钮
  if (showRetry) {
    const retryBtn = document.createElement('button');
    retryBtn.textContent = '重试';
    retryBtn.className = 'retry-btn';
    retryBtn.style.cssText = 'margin-left: 10px; padding: 4px 12px; background: #c33; color: white; border: none; border-radius: 4px; cursor: pointer;';
    retryBtn.onclick = () => {
      hideError();
      form.dispatchEvent(new Event('submit'));
    };
    errorMessage.appendChild(retryBtn);
  }
  
  errorMessage.classList.remove('hidden');
  
  // 5秒后自动隐藏
  setTimeout(() => {
    hideError();
  }, 5000);
}

// 隐藏错误消息
function hideError() {
  errorMessage.classList.add('hidden');
}

// 显示进度
function showProgress() {
  progressSection.classList.remove('hidden');
}

// 隐藏进度
function hideProgress() {
  progressSection.classList.add('hidden');
  hideStopButton();
}

// 隐藏下载区域
function hideDownload() {
  downloadSection.classList.add('hidden');
}

// 设置加载状态
function setLoading(loading) {
  submitBtn.disabled = loading;
  urlInput.disabled = loading;
  
  if (loading) {
    submitBtn.innerHTML = '<span class="loading"></span>处理中...';
  } else {
    submitBtn.textContent = '开始爬取';
  }
}

// 页面卸载时停止轮询
window.addEventListener('beforeunload', () => {
  stopPolling();
});
