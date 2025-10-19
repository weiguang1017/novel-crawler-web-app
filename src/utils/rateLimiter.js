class RateLimiter {
  constructor() {
    this.ipRequests = new Map();
    this.activeTasks = 0;
    this.maxConcurrentTasks = parseInt(process.env.MAX_CONCURRENT_TASKS) || 5;
    this.maxRequestsPerHour = 10;
    this.hourInMs = 60 * 60 * 1000;
  }

  getClientIP(req) {
    return req.headers['x-forwarded-for']?.split(',')[0] || 
           req.connection.remoteAddress || 
           req.socket.remoteAddress;
  }

  checkIPLimit(ip) {
    const now = Date.now();
    const requests = this.ipRequests.get(ip) || [];
    
    // 清理1小时前的请求记录
    const recentRequests = requests.filter(time => now - time < this.hourInMs);
    
    if (recentRequests.length >= this.maxRequestsPerHour) {
      return {
        allowed: false,
        error: `请求过于频繁，每小时最多${this.maxRequestsPerHour}个任务`
      };
    }
    
    // 记录新请求
    recentRequests.push(now);
    this.ipRequests.set(ip, recentRequests);
    
    return { allowed: true };
  }

  checkConcurrentLimit() {
    if (this.activeTasks >= this.maxConcurrentTasks) {
      return {
        allowed: false,
        error: '系统繁忙，请稍后重试'
      };
    }
    
    return { allowed: true };
  }

  incrementActiveTasks() {
    this.activeTasks++;
  }

  decrementActiveTasks() {
    this.activeTasks = Math.max(0, this.activeTasks - 1);
  }

  middleware() {
    return (req, res, next) => {
      const ip = this.getClientIP(req);
      
      // 检查IP限制
      const ipCheck = this.checkIPLimit(ip);
      if (!ipCheck.allowed) {
        return res.status(429).json({
          success: false,
          error: {
            code: 'RATE_LIMIT_EXCEEDED',
            message: ipCheck.error
          }
        });
      }
      
      // 检查并发限制
      const concurrentCheck = this.checkConcurrentLimit();
      if (!concurrentCheck.allowed) {
        return res.status(503).json({
          success: false,
          error: {
            code: 'SERVER_BUSY',
            message: concurrentCheck.error
          }
        });
      }
      
      next();
    };
  }
}

module.exports = new RateLimiter();
