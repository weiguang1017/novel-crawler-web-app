const fs = require('fs').promises;
const path = require('path');
const crypto = require('crypto');

class FileGenerator {
  constructor() {
    this.tempDir = process.env.TEMP_DIR || './temp';
    this.files = new Map();
  }

  generateTXT(novelData) {
    const { title, author, chapters } = novelData;
    
    let content = '';
    
    // 添加标题（居中效果）
    const titleLine = `《${title}》`;
    content += `${titleLine}\n`;
    
    if (author) {
      content += `作者：${author}\n`;
    }
    
    content += `\n${'='.repeat(60)}\n`;
    content += `\n共 ${chapters.length} 章\n`;
    content += `\n${'='.repeat(60)}\n\n\n`;
    
    // 添加章节内容
    for (let i = 0; i < chapters.length; i++) {
      const chapter = chapters[i];
      
      // 章节标题
      content += `\n\n${chapter.title}\n`;
      content += `${'—'.repeat(40)}\n\n`;
      
      // 章节内容（已经包含段落格式）
      content += `${chapter.content}\n`;
      
      // 章节结束标记（除了最后一章）
      if (i < chapters.length - 1) {
        content += `\n\n`;
      }
    }
    
    // 文件结尾
    content += `\n\n${'='.repeat(60)}\n`;
    content += `全文完\n`;
    content += `${'='.repeat(60)}\n`;
    
    return content;
  }

  async saveFile(content, novelTitle) {
    try {
      // 确保temp目录存在
      await fs.mkdir(this.tempDir, { recursive: true });
      
      // 生成文件ID和文件名
      const fileId = crypto.randomBytes(16).toString('hex');
      
      // 使用北京时间（UTC+8）
      const now = new Date();
      const beijingTime = new Date(now.getTime() + (8 * 60 * 60 * 1000));
      const timestamp = beijingTime.toISOString().replace(/[:.]/g, '-').slice(0, -5);
      
      const sanitizedTitle = novelTitle.replace(/[^a-zA-Z0-9\u4e00-\u9fa5]/g, '_').slice(0, 50);
      const filename = `${sanitizedTitle}_${timestamp}.txt`;
      const filepath = path.join(this.tempDir, filename);
      
      // 使用流式写入以优化内存使用
      const { createWriteStream } = require('fs');
      const writeStream = createWriteStream(filepath, { encoding: 'utf8' });
      
      await new Promise((resolve, reject) => {
        writeStream.write(content, (err) => {
          if (err) reject(err);
          else {
            writeStream.end();
            resolve();
          }
        });
        
        writeStream.on('finish', resolve);
        writeStream.on('error', reject);
      });
      
      // 记录文件信息
      const stats = await fs.stat(filepath);
      
      // 检查文件大小限制（50MB）
      const maxSize = 50 * 1024 * 1024;
      if (stats.size > maxSize) {
        await fs.unlink(filepath);
        throw new Error('生成的文件超过大小限制（50MB）');
      }
      
      const fileInfo = {
        fileId,
        filename,
        path: filepath,
        size: stats.size,
        createdAt: new Date(),
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) // 24小时后过期
      };
      
      this.files.set(fileId, fileInfo);
      
      return fileId;
    } catch (error) {
      throw new Error(`文件保存失败: ${error.message}`);
    }
  }

  getDownloadUrl(fileId) {
    const fileInfo = this.files.get(fileId);
    if (!fileInfo) {
      return null;
    }
    return `/api/download/${fileId}`;
  }

  getFileInfo(fileId) {
    return this.files.get(fileId);
  }

  async cleanupOldFiles() {
    const now = new Date();
    const filesToDelete = [];
    
    for (const [fileId, fileInfo] of this.files.entries()) {
      if (fileInfo.expiresAt < now) {
        filesToDelete.push({ fileId, filepath: fileInfo.path });
      }
    }
    
    for (const { fileId, filepath } of filesToDelete) {
      try {
        await fs.unlink(filepath);
        this.files.delete(fileId);
        console.log(`已清理过期文件: ${filepath}`);
      } catch (error) {
        console.error(`清理文件失败 ${filepath}:`, error.message);
      }
    }
    
    return filesToDelete.length;
  }
}

module.exports = new FileGenerator();
