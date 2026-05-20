/**
 * server.js — Entry point của ứng dụng
 *
 * Tách server.js và app.js là best practice:
 * - app.js: cấu hình Express (middlewares, routes) → dễ test (import app mà không start server)
 * - server.js: kết nối DB và start HTTP server → chỉ chạy khi thực sự deploy
 */
require('dotenv').config(); // Load .env TRƯỚC KHI import bất cứ thứ gì khác

const app = require('./app');
const connectDB = require('./config/db');

const PORT = process.env.PORT || 5000;
const NODE_ENV = process.env.NODE_ENV || 'development';

// Hàm khởi động server
const startServer = async () => {
  try {
    // Bước 1: Kết nối database trước
    await connectDB();

    // Bước 2: Sau khi DB connected thành công → start HTTP server
    const server = app.listen(PORT, () => {
      console.log(`🚀 Server running in ${NODE_ENV} mode on port ${PORT}`);
      console.log(`📡 API URL: http://localhost:${PORT}/api`);
      console.log(`❤️  Health: http://localhost:${PORT}/health`);
    });

    // ===== GRACEFUL SHUTDOWN =====
    // Xử lý tắt server đúng cách khi nhận signal từ OS (Ctrl+C, Docker stop...)
    const shutdown = (signal) => {
      console.log(`\n⚙️  ${signal} received. Shutting down gracefully...`);
      server.close(() => {
        console.log('✅ HTTP server closed');
        // Mongoose tự đóng kết nối khi process thoát
        process.exit(0);
      });
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));

    // Bắt unhandled promise rejections (không để server crash lặng lẽ)
    process.on('unhandledRejection', (reason, promise) => {
      console.error('❌ Unhandled Rejection at:', promise, 'reason:', reason);
      shutdown('unhandledRejection');
    });
  } catch (error) {
    console.error('❌ Failed to start server:', error.message);
    process.exit(1);
  }
};

startServer();