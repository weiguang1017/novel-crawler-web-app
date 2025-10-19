const axios = require('axios');
const cheerio = require('cheerio');
const parser = require('./parser');

class NovelCrawler {
  constructor() {
    this.axiosInstance = axios.create({
      timeout: 30000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
      }
    });
    
    // 配置重试逻辑
    this.axiosInstance.interceptors.response.use(
      response => response,
      async error => {
        const config = error.config;
        if (!config || !config.retry) {
          config.retry = 0;
        }
        
        if (config.retry >= 3) {
          return Promise.reject(error);
        }
        
        config.retry += 1;
        await this.delay(1000 * config.retry);
        return this.axiosInstance(config);
      }
    );
  }

  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  async fetchChapterList(url) {
    try {
      const response = await this.axiosInstance.get(url);
      const $ = cheerio.load(response.data);
      
      const title = parser.extractNovelTitle($);
      const chapters = parser.extractChapterList($, url);
      
      return {
        title,
        chapters
      };
    } catch (error) {
      throw new Error(`获取章节列表失败: ${error.message}`);
    }
  }

  async fetchChapterContent(chapterUrl) {
    try {
      const response = await this.axiosInstance.get(chapterUrl);
      const $ = cheerio.load(response.data);
      
      const content = parser.extractChapterContent($);
      
      // 验证内容有效性
      if (!content || content.length < 50) {
        throw new Error('章节内容过短或为空');
      }
      
      return content;
    } catch (error) {
      throw new Error(`获取章节内容失败: ${error.message}`);
    }
  }

  async crawlNovel(url, progressCallback, userChapterLimit = 10, taskId = null) {
    const MAX_CHAPTERS = parseInt(process.env.MAX_CHAPTERS) || 1000;
    const REQUEST_DELAY = parseInt(process.env.REQUEST_DELAY_MS) || 1500;
    
    try {
      // 获取章节列表
      progressCallback({ status: 'crawling', currentChapter: '正在获取章节列表...' });
      const { title, chapters } = await this.fetchChapterList(url);
      
      // 应用用户章节限制（取最小值）
      const effectiveLimit = Math.min(userChapterLimit, MAX_CHAPTERS, chapters.length);
      const limitedChapters = chapters.slice(0, effectiveLimit);
      const total = limitedChapters.length;
      
      // 如果用户限制小于实际章节数，添加提示
      const isLimited = effectiveLimit < chapters.length;
      const limitMessage = isLimited ? ` (受限于${userChapterLimit}章，完整版共${chapters.length}章)` : '';
      
      progressCallback({ 
        status: 'crawling', 
        total, 
        current: 0,
        currentChapter: `找到 ${total} 个章节${limitMessage}，开始爬取...`,
        isLimited,
        totalChapters: chapters.length
      });
      
      // 爬取每个章节
      const novelData = {
        title,
        author: null,
        chapters: []
      };
      
      for (let i = 0; i < limitedChapters.length; i++) {
        // 检查是否需要停止
        if (taskId) {
          const taskManager = require('./taskManager');
          if (taskManager.shouldStopTask(taskId)) {
            console.log(`任务 ${taskId} 被用户停止`);
            // 保存已爬取的数据
            taskManager.savePartialData(taskId, novelData);
            throw new Error('STOPPED_BY_USER');
          }
        }
        
        const chapter = limitedChapters[i];
        
        try {
          // 随机延迟（1-2秒）
          const delay = REQUEST_DELAY + Math.random() * 1000;
          await this.delay(delay);
          
          progressCallback({
            status: 'crawling',
            current: i,
            total,
            currentChapter: `正在爬取: ${chapter.title}`
          });
          
          const content = await this.fetchChapterContent(chapter.url);
          
          novelData.chapters.push({
            title: chapter.title,
            content,
            order: chapter.order
          });
          
          progressCallback({
            status: 'crawling',
            current: i + 1,
            total,
            currentChapter: `已完成: ${chapter.title}`
          });
          
        } catch (error) {
          console.error(`章节 ${chapter.title} 爬取失败:`, error.message);
          // 记录错误但继续爬取下一章
          novelData.chapters.push({
            title: chapter.title,
            content: `[该章节爬取失败: ${error.message}]`,
            order: chapter.order
          });
        }
        
        // 在章节完成后再次检查是否需要停止
        if (taskId) {
          const taskManager = require('./taskManager');
          if (taskManager.shouldStopTask(taskId)) {
            console.log(`[爬虫] 任务 ${taskId} 在完成第 ${i + 1} 章后被停止`);
            console.log(`[爬虫] 当前已爬取章节数: ${novelData.chapters.length}`);
            console.log(`[爬虫] 小说标题: ${novelData.title}`);
            // 保存已爬取的数据（包括刚完成的这一章）
            taskManager.savePartialData(taskId, novelData);
            console.log(`[爬虫] 部分数据已保存到taskManager`);
            throw new Error('STOPPED_BY_USER');
          }
        }
        
        // 每处理10个章节后，触发垃圾回收提示（如果可用）
        if (i % 10 === 0 && global.gc) {
          global.gc();
        }
      }
      
      return novelData;
      
    } catch (error) {
      throw new Error(`爬取失败: ${error.message}`);
    }
  }
}

module.exports = new NovelCrawler();
