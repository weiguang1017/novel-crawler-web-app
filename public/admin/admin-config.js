// 加载配置
async function loadConfig() {
  try {
    showLoading(document.getElementById('configContainer'));
    
    const data = await apiRequest('/api/admin/config');
    
    if (data.success) {
      displayConfig(data.data);
    }
  } catch (error) {
    showError(document.getElementById('configContainer'), error.message);
  }
}

// 显示配置
function displayConfig(configs) {
  const container = document.getElementById('configContainer');
  
  const configList = [
    { key: 'anonymousChapterLimit', label: '匿名用户章节限制', type: 'number', note: '登录用户无限制' },
    { key: 'requestDelay', label: '请求延迟时间（毫秒）', type: 'number' },
    { key: 'maxConcurrentTasks', label: '最大并发任务数', type: 'number' },
    { key: 'fileExpiryHours', label: '文件过期时间（小时）', type: 'number' }
  ];
  
  let html = '<div style="display: grid; gap: 20px;">';
  
  configList.forEach(item => {
    const config = configs[item.key];
    if (config) {
      html += `
        <div style="display: flex; align-items: center; justify-content: space-between; padding: 16px; border: 1px solid #eee; border-radius: 8px;">
          <div style="flex: 1;">
            <div style="font-weight: 600; margin-bottom: 4px;">${item.label}</div>
            <div style="font-size: 12px; color: #666;">${config.description || ''}</div>
            ${item.note ? `<div style="font-size: 12px; color: #28a745; margin-top: 4px;">💡 ${item.note}</div>` : ''}
            <div style="font-size: 12px; color: #999; margin-top: 4px;">
              最后更新: ${formatDate(config.updatedAt)}
            </div>
          </div>
          <div style="display: flex; align-items: center; gap: 12px;">
            <input type="${item.type}" id="config_${item.key}" value="${config.value}" 
                   style="width: 120px; padding: 8px; border: 1px solid #ddd; border-radius: 4px;">
            <button onclick="updateConfig('${item.key}')" class="btn btn-primary">保存</button>
          </div>
        </div>
      `;
    }
  });
  
  html += '</div>';
  container.innerHTML = html;
}

// 更新配置
async function updateConfig(key) {
  try {
    const input = document.getElementById(`config_${key}`);
    const value = input.value;
    
    if (!value) {
      alert('请输入有效的值');
      return;
    }
    
    const data = await apiRequest('/api/admin/config', {
      method: 'PUT',
      body: JSON.stringify({ key, value })
    });
    
    if (data.success) {
      alert('配置更新成功！');
      loadConfig();
    }
  } catch (error) {
    alert('更新失败: ' + error.message);
  }
}

// 修改密码
document.getElementById('changePasswordForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const oldPassword = document.getElementById('oldPassword').value;
  const newPassword = document.getElementById('newPassword').value;
  const confirmPassword = document.getElementById('confirmPassword').value;
  const messageDiv = document.getElementById('passwordMessage');
  
  // 验证
  if (newPassword !== confirmPassword) {
    messageDiv.className = 'error-message';
    messageDiv.textContent = '两次输入的新密码不一致';
    messageDiv.classList.remove('hidden');
    return;
  }
  
  if (newPassword.length < 8) {
    messageDiv.className = 'error-message';
    messageDiv.textContent = '新密码长度至少为 8 位';
    messageDiv.classList.remove('hidden');
    return;
  }
  
  try {
    const data = await apiRequest('/api/admin/change-password', {
      method: 'POST',
      body: JSON.stringify({ oldPassword, newPassword })
    });
    
    if (data.success) {
      messageDiv.className = 'success-message';
      messageDiv.textContent = '密码修改成功！';
      messageDiv.classList.remove('hidden');
      
      // 清空表单
      document.getElementById('changePasswordForm').reset();
      
      // 3 秒后隐藏消息
      setTimeout(() => {
        messageDiv.classList.add('hidden');
      }, 3000);
    }
  } catch (error) {
    messageDiv.className = 'error-message';
    messageDiv.textContent = error.message;
    messageDiv.classList.remove('hidden');
  }
});

// 页面加载时获取数据
document.addEventListener('DOMContentLoaded', () => {
  loadConfig();
});
