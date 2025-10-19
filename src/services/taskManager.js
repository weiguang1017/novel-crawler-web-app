const crypto = require('crypto');

class TaskManager {
  constructor() {
    this.tasks = new Map();
  }

  createTask(url, chapterLimit = 10) {
    const taskId = crypto.randomBytes(16).toString('hex');
    const task = {
      taskId,
      url,
      chapterLimit,
      status: 'pending',
      shouldStop: false, // 停止标志
      logId: null, // 关联的日志 ID
      progress: {
        current: 0,
        total: 0,
        currentChapter: ''
      },
      fileId: null,
      error: null,
      partialData: null, // 存储部分数据
      createdAt: new Date(),
      completedAt: null
    };
    
    this.tasks.set(taskId, task);
    return taskId;
  }
  
  setLogId(taskId, logId) {
    const task = this.tasks.get(taskId);
    if (task) {
      task.logId = logId;
    }
  }
  
  getLogId(taskId) {
    const task = this.tasks.get(taskId);
    return task ? task.logId : null;
  }
  
  stopTask(taskId) {
    const task = this.tasks.get(taskId);
    if (!task) {
      throw new Error('任务不存在');
    }
    
    task.shouldStop = true;
    return task;
  }
  
  shouldStopTask(taskId) {
    const task = this.tasks.get(taskId);
    return task ? task.shouldStop : false;
  }
  
  savePartialData(taskId, novelData) {
    const task = this.tasks.get(taskId);
    if (!task) {
      throw new Error('任务不存在');
    }
    
    task.partialData = novelData;
    return task;
  }
  
  getPartialData(taskId) {
    const task = this.tasks.get(taskId);
    return task ? task.partialData : null;
  }

  updateProgress(taskId, progressData) {
    const task = this.tasks.get(taskId);
    if (!task) {
      throw new Error('任务不存在');
    }
    
    task.progress = {
      ...task.progress,
      ...progressData
    };
    
    if (progressData.status) {
      task.status = progressData.status;
    }
    
    return task;
  }

  getTaskStatus(taskId) {
    const task = this.tasks.get(taskId);
    if (!task) {
      return null;
    }
    return task;
  }

  completeTask(taskId, fileId) {
    const task = this.tasks.get(taskId);
    if (!task) {
      throw new Error('任务不存在');
    }
    
    task.status = 'completed';
    task.fileId = fileId;
    task.completedAt = new Date();
    
    return task;
  }

  failTask(taskId, error) {
    const task = this.tasks.get(taskId);
    if (!task) {
      throw new Error('任务不存在');
    }
    
    task.status = 'failed';
    task.error = error;
    task.completedAt = new Date();
    
    return task;
  }
}

// 单例模式
const taskManager = new TaskManager();
module.exports = taskManager;
