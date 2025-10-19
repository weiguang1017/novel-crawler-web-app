require('dotenv').config();
const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// 导入路由
const apiRoutes = require('./routes/api');
const authRoutes = require('./routes/auth');
const adminRoutes = require('./routes/admin');

// 中间件
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, '../public')));

// API路由
app.use('/api', apiRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);

// 管理后台路由重定向
app.get('/admin', (req, res) => {
  res.redirect('/admin/login.html');
});

app.get('/admin/', (req, res) => {
  res.redirect('/admin/login.html');
});

// 404处理
app.use((req, res) => {
  // 如果是 HTML 请求，返回友好的 404 页面
  if (req.accepts('html')) {
    res.status(404).send(`
      <!DOCTYPE html>
      <html lang="zh-CN">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>404 - 页面不存在</title>
        <style>
          body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
            display: flex;
            align-items: center;
            justify-content: center;
            min-height: 100vh;
            margin: 0;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
          }
          .container {
            text-align: center;
            padding: 40px;
          }
          h1 {
            font-size: 72px;
            margin: 0;
          }
          p {
            font-size: 24px;
            margin: 20px 0;
          }
          a {
            color: white;
            text-decoration: none;
            padding: 12px 24px;
            border: 2px solid white;
            border-radius: 6px;
            display: inline-block;
            margin-top: 20px;
            transition: all 0.3s;
          }
          a:hover {
            background: white;
            color: #667eea;
          }
        </style>
      </head>
      <body>
        <div class="container">
          <h1>404</h1>
          <p>抱歉，您访问的页面不存在</p>
          <a href="/">返回首页</a>
          <a href="/admin/login.html">管理后台</a>
        </div>
      </body>
      </html>
    `);
  } else {
    // API 请求返回 JSON
    res.status(404).json({
      success: false,
      error: {
        code: 'NOT_FOUND',
        message: '请求的资源不存在'
      }
    });
  }
});

// 统一错误处理中间件
app.use((err, req, res, next) => {
  // 记录错误日志
  const timestamp = new Date().toISOString();
  console.error(`[${timestamp}] Error:`, {
    message: err.message,
    code: err.code,
    stack: err.stack,
    url: req.url,
    method: req.method
  });
  
  // 确定错误类型和状态码
  let statusCode = err.status || 500;
  let errorCode = err.code || 'INTERNAL_ERROR';
  let errorMessage = err.message || '服务器内部错误';
  
  // 根据错误类型提供友好的错误消息
  if (err.code === 'ECONNREFUSED' || err.code === 'ENOTFOUND') {
    statusCode = 502;
    errorCode = 'NETWORK_ERROR';
    errorMessage = '无法访问该网站，请检查URL或稍后重试';
  } else if (err.code === 'ETIMEDOUT') {
    statusCode = 504;
    errorCode = 'TIMEOUT';
    errorMessage = '请求超时，请稍后重试';
  } else if (err.name === 'ValidationError') {
    statusCode = 400;
    errorCode = 'VALIDATION_ERROR';
    errorMessage = err.message;
  }
  
  res.status(statusCode).json({
    success: false,
    error: {
      code: errorCode,
      message: errorMessage,
      details: process.env.NODE_ENV === 'development' ? err.stack : undefined
    }
  });
});

// 定时清理过期文件（每小时执行一次）
const fileGenerator = require('./services/fileGenerator');
setInterval(async () => {
  try {
    const deletedCount = await fileGenerator.cleanupOldFiles();
    if (deletedCount > 0) {
      console.log(`定时清理: 删除了 ${deletedCount} 个过期文件`);
    }
  } catch (error) {
    console.error('文件清理失败:', error);
  }
}, 60 * 60 * 1000); // 每小时

// 初始化数据库并启动服务器
const { testConnection } = require('./config/database');

async function startServer() {
  // 测试数据库连接
  const connected = await testConnection();
  
  if (!connected) {
    console.error('❌ 数据库连接失败，服务器启动中止');
    console.error('请运行: node src/scripts/initDatabase.js 初始化数据库');
    process.exit(1);
  }
  
  // 启动服务器
  app.listen(PORT, () => {
    console.log(`\n🚀 小说爬虫服务器运行在 http://localhost:${PORT}`);
    console.log(`📊 管理后台: http://localhost:${PORT}/admin/login.html\n`);
  });
}

startServer();

module.exports = app;
