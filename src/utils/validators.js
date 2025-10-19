const { URL } = require('url');

function validateURL(urlString) {
  if (!urlString || typeof urlString !== 'string') {
    return { valid: false, error: '请提供有效的URL' };
  }

  try {
    const url = new URL(urlString);
    
    // 只允许http和https协议
    if (!['http:', 'https:'].includes(url.protocol)) {
      return { valid: false, error: 'URL必须使用HTTP或HTTPS协议' };
    }
    
    return { valid: true, url };
  } catch (error) {
    return { valid: false, error: '无效的URL格式' };
  }
}

function isValidNovelURL(urlString) {
  const validation = validateURL(urlString);
  
  if (!validation.valid) {
    return validation;
  }
  
  const url = validation.url;
  
  // SSRF防护：阻止访问内网地址
  const hostname = url.hostname.toLowerCase();
  
  // 阻止localhost和127.0.0.1
  if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname.startsWith('127.')) {
    return { valid: false, error: '不允许访问本地地址' };
  }
  
  // 阻止内网IP地址
  const privateIPPatterns = [
    /^10\./,                    // 10.0.0.0/8
    /^172\.(1[6-9]|2[0-9]|3[0-1])\./, // 172.16.0.0/12
    /^192\.168\./,              // 192.168.0.0/16
    /^169\.254\./,              // 169.254.0.0/16 (链路本地)
    /^0\./,                     // 0.0.0.0/8
  ];
  
  for (const pattern of privateIPPatterns) {
    if (pattern.test(hostname)) {
      return { valid: false, error: '不允许访问内网地址' };
    }
  }
  
  // 检查URL长度
  if (urlString.length > 2048) {
    return { valid: false, error: 'URL长度超出限制' };
  }
  
  return { valid: true, url };
}

module.exports = {
  validateURL,
  isValidNovelURL
};
