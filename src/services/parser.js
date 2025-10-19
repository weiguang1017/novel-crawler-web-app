const cheerio = require('cheerio');

class ContentParser {
  detectWebsiteType(html) {
    const $ = cheerio.load(html);
    const url = $('link[rel="canonical"]').attr('href') || '';
    const bodyClass = $('body').attr('class') || '';
    const bodyId = $('body').attr('id') || '';
    
    // 检测常见小说网站特征
    const patterns = {
      'qidian': /qidian|起点/i,
      'zongheng': /zongheng|纵横/i,
      'jjwxc': /jjwxc|晋江/i,
      'generic': /.*/
    };
    
    for (const [type, pattern] of Object.entries(patterns)) {
      if (pattern.test(url) || pattern.test(bodyClass) || pattern.test(bodyId)) {
        return type;
      }
    }
    
    return 'generic';
  }

  extractNovelTitle($) {
    // 尝试多种常见的标题选择器
    const selectors = [
      'h1',
      '.book-title',
      '.novel-title',
      '#bookname',
      '.bookname',
      'meta[property="og:title"]'
    ];
    
    for (const selector of selectors) {
      let title;
      if (selector.startsWith('meta')) {
        title = $(selector).attr('content');
      } else {
        title = $(selector).first().text().trim();
      }
      
      if (title && title.length > 0) {
        return title;
      }
    }
    
    // 如果都找不到，使用页面标题
    return $('title').text().trim() || '未知小说';
  }

  extractChapterList($, baseUrl) {
    const chapters = [];
    const seenUrls = new Set(); // 用于去重
    const seenTitles = new Set(); // 用于标题去重
    
    // 尝试多种常见的章节列表选择器
    const selectors = [
      '#list a',
      '.chapter-list a',
      '.listmain a',
      'div[class*="chapter"] a',
      'ul[class*="chapter"] a',
      '.book-list a',
      '.volume a' // 添加卷选择器
    ];
    
    let foundChapters = false;
    for (const selector of selectors) {
      const links = $(selector);
      if (links.length > 0) {
        links.each((i, elem) => {
          const $elem = $(elem);
          let title = $elem.text().trim();
          let url = $elem.attr('href');
          
          if (title && url) {
            // 处理相对URL
            if (!url.startsWith('http')) {
              const base = new URL(baseUrl);
              if (url.startsWith('/')) {
                url = `${base.protocol}//${base.host}${url}`;
              } else {
                url = `${base.protocol}//${base.host}${base.pathname.substring(0, base.pathname.lastIndexOf('/') + 1)}${url}`;
              }
            }
            
            // 去重：检查URL和标题是否已存在
            if (seenUrls.has(url) || seenTitles.has(title)) {
              return; // 跳过重复章节
            }
            
            // 过滤非章节链接（如"返回目录"、"下一页"等）
            const invalidPatterns = [
              /返回/i, /目录/i, /书架/i, /首页/i,
              /上一页/i, /下一页/i, /上一章/i, /下一章/i,
              /最新章节/i, /全部章节/i
            ];
            
            const isInvalid = invalidPatterns.some(pattern => pattern.test(title));
            if (isInvalid) {
              return; // 跳过无效链接
            }
            
            // 提取章节编号（如果有）- 支持多种格式
            let chapterNumber = null;
            
            // 尝试多种章节编号格式
            const patterns = [
              /第\s*(\d+)\s*章/,           // 第1章、第 1 章
              /第\s*(\d+)\s*节/,           // 第1节
              /第\s*(\d+)\s*回/,           // 第1回
              /^(\d+)\s*[\.、\s]/,         // 1. 、1、 开头
              /^\s*(\d+)\s*$/,             // 纯数字
              /chapter\s*(\d+)/i,          // Chapter 1
              /ch\s*(\d+)/i                // Ch 1
            ];
            
            for (const pattern of patterns) {
              const match = title.match(pattern);
              if (match) {
                chapterNumber = parseInt(match[1]);
                break;
              }
            }
            
            seenUrls.add(url);
            seenTitles.add(title);
            
            chapters.push({
              title,
              url,
              order: chapters.length + 1, // 使用实际顺序
              chapterNumber // 保存章节编号用于排序
            });
          }
        });
        
        if (chapters.length > 0) {
          foundChapters = true;
          break;
        }
      }
    }
    
    if (!foundChapters) {
      throw new Error('无法识别章节列表');
    }
    
    // 调试信息：显示前10个章节的编号识别情况
    console.log('章节识别结果（前10个）：');
    chapters.slice(0, 10).forEach(ch => {
      console.log(`  顺序${ch.order}: "${ch.title}" -> 编号: ${ch.chapterNumber || '无'}`);
    });
    
    // 智能排序：优先使用章节编号，否则使用原始顺序
    chapters.sort((a, b) => {
      // 如果两个都有章节编号，按编号排序
      if (a.chapterNumber !== null && b.chapterNumber !== null) {
        return a.chapterNumber - b.chapterNumber;
      }
      
      // 如果只有a有编号，a排在前面
      if (a.chapterNumber !== null && b.chapterNumber === null) {
        return -1;
      }
      
      // 如果只有b有编号，b排在前面
      if (a.chapterNumber === null && b.chapterNumber !== null) {
        return 1;
      }
      
      // 两个都没有编号，保持原始顺序
      return a.order - b.order;
    });
    
    // 验证排序结果：检查是否有章节编号跳跃
    let hasNumberGap = false;
    for (let i = 1; i < chapters.length; i++) {
      const prev = chapters[i - 1];
      const curr = chapters[i];
      
      // 如果两个连续章节都有编号，检查是否连续
      if (prev.chapterNumber !== null && curr.chapterNumber !== null) {
        const gap = curr.chapterNumber - prev.chapterNumber;
        if (gap > 1) {
          console.warn(`警告：章节编号不连续 - 第${prev.chapterNumber}章 到 第${curr.chapterNumber}章`);
          hasNumberGap = true;
        }
      }
    }
    
    // 如果检测到编号跳跃，可能是网站章节列表有问题，使用原始顺序
    if (hasNumberGap) {
      console.log('检测到章节编号跳跃，使用原始页面顺序');
      chapters.sort((a, b) => a.order - b.order);
    }
    
    // 重新分配order确保连续
    chapters.forEach((chapter, index) => {
      chapter.order = index + 1;
    });
    
    return chapters;
  }

  extractChapterContent($) {
    // 尝试多种常见的内容选择器
    const selectors = [
      '#content',
      '.content',
      '#chaptercontent',
      '.chapter-content',
      '.novel-content',
      'div[class*="content"]',
      '.text-content',
      '.txt', // 添加更多选择器
      '#BookText',
      '.book-content'
    ];
    
    for (const selector of selectors) {
      const content = $(selector).first();
      if (content.length > 0) {
        const cleanedContent = this.cleanContent(content.html());
        // 确保提取到的内容足够长
        if (cleanedContent && cleanedContent.length > 50) {
          return cleanedContent;
        }
      }
    }
    
    // 如果所有选择器都失败，尝试智能提取
    // 查找包含最多文本的div
    let maxLength = 0;
    let bestContent = null;
    
    $('div').each((i, elem) => {
      const $elem = $(elem);
      const text = $elem.text();
      
      // 排除导航、页眉、页脚等
      const classList = $elem.attr('class') || '';
      const id = $elem.attr('id') || '';
      const excludePatterns = /nav|header|footer|menu|sidebar|comment|ad/i;
      
      if (excludePatterns.test(classList) || excludePatterns.test(id)) {
        return;
      }
      
      if (text.length > maxLength && text.length > 100) {
        maxLength = text.length;
        bestContent = $elem.html();
      }
    });
    
    if (bestContent) {
      const cleanedContent = this.cleanContent(bestContent);
      if (cleanedContent && cleanedContent.length > 50) {
        return cleanedContent;
      }
    }
    
    throw new Error('无法提取章节内容');
  }

  cleanContent(html) {
    if (!html) return '';
    
    const $ = cheerio.load(html);
    
    // 移除脚本、样式和广告标签
    $('script, style, iframe, .ad, .advertisement, [class*="ad-"]').remove();
    
    // 处理段落标签，保持段落结构
    let paragraphs = [];
    
    // 尝试提取段落
    $('p').each((i, elem) => {
      const text = $(elem).text().trim();
      if (text.length > 0) {
        paragraphs.push(text);
      }
    });
    
    // 如果没有找到p标签，尝试按br标签分割
    if (paragraphs.length === 0) {
      const html = $.html();
      const parts = html.split(/<br\s*\/?>/i);
      paragraphs = parts
        .map(part => {
          const $part = cheerio.load(part);
          return $part.text().trim();
        })
        .filter(text => text.length > 0);
    }
    
    // 如果还是没有，按换行符分割
    if (paragraphs.length === 0) {
      const text = $.text();
      paragraphs = text
        .split(/\n+/)
        .map(line => line.trim())
        .filter(line => line.length > 0);
    }
    
    // 清理每个段落
    paragraphs = paragraphs.map(para => {
      return para
        .replace(/\s+/g, ' ')  // 段落内多个空格替换为单个
        .replace(/&nbsp;/g, ' ')  // 替换HTML空格
        .replace(/[\u00A0\u2000-\u200B\u202F\u205F\u3000]/g, ' ')  // 替换各种空格字符
        .trim();
    });
    
    // 过滤掉可能的广告或无关内容
    paragraphs = paragraphs.filter(para => {
      // 过滤太短的段落（可能是广告）
      if (para.length < 5) return false;
      
      // 过滤包含广告关键词的段落
      const adKeywords = [
        '广告', '推荐票', '月票', '订阅', '打赏',
        '点击', '收藏', '投票', 'www.', 'http',
        '最新章节', '更新时间', '字数'
      ];
      
      const hasAdKeyword = adKeywords.some(keyword => para.includes(keyword));
      if (hasAdKeyword && para.length < 50) return false;
      
      return true;
    });
    
    // 用双换行连接段落，保持段落格式
    return paragraphs.join('\n\n');
  }
}

module.exports = new ContentParser();
