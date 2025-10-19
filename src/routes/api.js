const express = require('express');
const router = express.Router();
const { isValidNovelURL } = require('../utils/validators');
const taskManager = require('../services/taskManager');
const crawler = require('../services/crawler');
const fileGenerator = require('../services/fileGenerator');
const rateLimiter = require('../utils/rateLimiter');
const logService = require('../services/logService');
const { verifyToken } = require('../utils/jwt');
const { SystemConfig } = require('../models');

// 认证中间件（可选认证）
async function optionalAuthMiddleware(req, res, next) {
  const token = req.headers.authorization?.replace('Bearer ', '');
  
  if (token) {
    const decoded = verifyToken(token);
    if (decoded && decoded.type === 'user') {
      req.user = decoded;
    }
  }
  
  next();
}

// 获取系统配置
async function getSystemConfig(key, defaultValue) {
  try {
    const config = await SystemConfig.findOne({ where: { key } });
    return config ? config.value : defaultValue;
  } catch (error) {
    return defaultValue;
  }
}

// 获取客户端 IP
function getClientIP(req) {
  return req.headers['x-forwarded-for']?.split(',')[0] || 
         req.connection.remoteAddress || 
         req.socket.remoteAddress;
}

// GET /api/system/anonymous-limit - 获取匿名用户章节限制
router.get('/system/anonymous-limit', async (req, res, next) => {
  try {
    const limit = parseInt(await getSystemConfig('anonymousChapterLimit', '10'));
    res.json({
      success: true,
      data: {
        limit
      }
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/crawl - 启动爬取任务
router.post('/crawl', rateLimiter.middleware(), optionalAuthMiddleware, async (req, res, next) => {
  try {
    const { url } = req.body;
    
    // 验证URL
    const validation = isValidNovelURL(url);
    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_URL',
          message: validation.error
        }
      });
    }
    
    // 获取用户章节限制
    let chapterLimit;
    let userId = null;
    let userType = 'anonymous';
    
    if (req.user) {
      // 登录用户：无限制
      const { User } = require('../models');
      const user = await User.findByPk(req.user.userId);
      if (user) {
        chapterLimit = 999999; // 登录用户无限制
        userId = user.id;
        userType = 'wechat';
      }
    } else {
      // 匿名用户：使用系统配置的限制
      chapterLimit = parseInt(await getSystemConfig('anonymousChapterLimit', '10'));
    }
    
    // 获取客户端 IP
    const ipAddress = getClientIP(req);
    
    // 创建爬取日志
    const crawlLog = await logService.createCrawlLog({
      userId,
      userType,
      ipAddress,
      url
    });
    
    // 创建任务，传入章节限制
    const taskId = taskManager.createTask(url, chapterLimit);
    
    // 关联 taskId 和 logId
    taskManager.setLogId(taskId, crawlLog.id);
    
    // 增加活跃任务计数
    rateLimiter.incrementActiveTasks();
    
    // 异步启动爬取任务
    (async () => {
      try {
        // 更新任务状态为爬取中
        taskManager.updateProgress(taskId, { status: 'crawling' });
        await logService.updateCrawlLog(crawlLog.id, { status: 'crawling' });
        
        // 爬取小说（传入章节限制和taskId）
        const novelData = await crawler.crawlNovel(url, (progress) => {
          taskManager.updateProgress(taskId, progress);
        }, chapterLimit, taskId);
        
        // 更新日志：小说信息
        await logService.updateCrawlLog(crawlLog.id, {
          novelTitle: novelData.title,
          novelAuthor: novelData.author,
          totalChapters: novelData.chapters.length
        });
        
        // 生成TXT文件
        taskManager.updateProgress(taskId, { 
          status: 'crawling',
          currentChapter: '正在生成文件...' 
        });
        
        const txtContent = fileGenerator.generateTXT(novelData);
        const fileId = await fileGenerator.saveFile(txtContent, novelData.title);
        
        // 获取文件大小
        const fileInfo = fileGenerator.getFileInfo(fileId);
        
        // 完成任务
        taskManager.completeTask(taskId, fileId);
        
        // 更新日志：完成
        await logService.updateCrawlLog(crawlLog.id, {
          status: 'completed',
          endTime: new Date(),
          chaptersCount: novelData.chapters.length,
          fileSize: fileInfo ? fileInfo.size : 0,
          fileId
        });
        
      } catch (error) {
        console.error(`任务 ${taskId} 失败:`, error);
        
        // 如果是用户停止，尝试保存已爬取的内容
        if (error.message && error.message.includes('STOPPED_BY_USER')) {
          console.log(`[停止] 任务 ${taskId} 被用户停止`);
          const partialData = taskManager.getPartialData(taskId);
          console.log(`[停止] 获取到的部分数据:`, partialData ? `${partialData.chapters.length}章` : 'null');
          
          if (partialData && partialData.chapters.length > 0) {
            try {
              console.log(`[停止] 开始生成TXT文件，标题: ${partialData.title}`);
              
              taskManager.updateProgress(taskId, { 
                status: 'crawling',
                currentChapter: '正在生成部分内容文件...' 
              });
              
              const txtContent = fileGenerator.generateTXT(partialData);
              console.log(`[停止] TXT内容生成完成，长度: ${txtContent.length}`);
              
              const fileId = await fileGenerator.saveFile(txtContent, partialData.title);
              console.log(`[停止] 文件保存完成，fileId: ${fileId}`);
              
              // 获取文件大小
              const fileInfo = fileGenerator.getFileInfo(fileId);
              
              // 更新任务状态
              const task = taskManager.getTaskStatus(taskId);
              if (task) {
                task.status = 'stopped';
                task.fileId = fileId;
                task.completedAt = new Date();
                task.progress.currentChapter = `已停止，已保存 ${partialData.chapters.length} 章内容`;
                
                console.log(`[停止] 任务状态已更新: status=${task.status}, fileId=${task.fileId}`);
              }
              
              // 更新日志：停止
              await logService.updateCrawlLog(crawlLog.id, {
                status: 'stopped',
                endTime: new Date(),
                novelTitle: partialData.title,
                novelAuthor: partialData.author,
                chaptersCount: partialData.chapters.length,
                fileSize: fileInfo ? fileInfo.size : 0,
                fileId
              });
              
            } catch (saveError) {
              console.error('[停止] 保存部分内容失败:', saveError);
              taskManager.failTask(taskId, '已停止，但保存部分内容失败');
              
              await logService.updateCrawlLog(crawlLog.id, {
                status: 'failed',
                endTime: new Date(),
                errorMessage: '已停止，但保存部分内容失败'
              });
            }
          } else {
            console.log(`[停止] 没有可保存的内容`);
            taskManager.failTask(taskId, '已停止，暂无可保存的内容');
            
            await logService.updateCrawlLog(crawlLog.id, {
              status: 'stopped',
              endTime: new Date(),
              errorMessage: '已停止，暂无可保存的内容'
            });
          }
        } else {
          taskManager.failTask(taskId, error.message);
          
          await logService.updateCrawlLog(crawlLog.id, {
            status: 'failed',
            endTime: new Date(),
            errorMessage: error.message
          });
        }
      } finally {
        // 减少活跃任务计数
        rateLimiter.decrementActiveTasks();
      }
    })();
    
    // 立即返回任务ID
    res.json({
      success: true,
      taskId,
      message: '爬取任务已启动'
    });
    
  } catch (error) {
    next(error);
  }
});

// POST /api/stop/:taskId - 停止爬取任务
router.post('/stop/:taskId', async (req, res, next) => {
  try {
    const { taskId } = req.params;
    
    const task = taskManager.getTaskStatus(taskId);
    if (!task) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'TASK_NOT_FOUND',
          message: '任务不存在'
        }
      });
    }
    
    if (task.status !== 'crawling') {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_STATUS',
          message: '只能停止正在进行的任务'
        }
      });
    }
    
    taskManager.stopTask(taskId);
    
    res.json({
      success: true,
      message: '停止指令已发送，正在保存已爬取的内容...'
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/progress/:taskId - 查询爬取进度
router.get('/progress/:taskId', async (req, res, next) => {
  try {
    const { taskId } = req.params;
    
    const task = taskManager.getTaskStatus(taskId);
    
    if (!task) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'TASK_NOT_FOUND',
          message: '任务不存在'
        }
      });
    }
    
    const responseData = {
      success: true,
      status: task.status,
      progress: task.progress.current,
      total: task.progress.total,
      currentChapter: task.progress.currentChapter,
      fileId: task.fileId,
      error: task.error
    };
    
    // 添加调试日志
    if (task.status === 'stopped') {
      console.log(`[API] 返回stopped状态，taskId: ${taskId}, fileId: ${task.fileId}`);
    }
    
    res.json(responseData);
  } catch (error) {
    next(error);
  }
});

// GET /api/download/:fileId - 下载生成的文件
router.get('/download/:fileId', async (req, res, next) => {
  try {
    const { fileId } = req.params;
    
    const fileInfo = fileGenerator.getFileInfo(fileId);
    
    if (!fileInfo) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'FILE_NOT_FOUND',
          message: '文件不存在或已过期'
        }
      });
    }
    
    // 设置响应头
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(fileInfo.filename)}"`);
    
    // 流式传输文件
    const fs = require('fs');
    const fileStream = fs.createReadStream(fileInfo.path);
    
    fileStream.on('error', (error) => {
      console.error('文件读取错误:', error);
      if (!res.headersSent) {
        res.status(500).json({
          success: false,
          error: {
            code: 'FILE_READ_ERROR',
            message: '文件读取失败'
          }
        });
      }
    });
    
    fileStream.pipe(res);
    
  } catch (error) {
    next(error);
  }
});

module.exports = router;
