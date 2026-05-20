const mongoose = require('mongoose');

require('dotenv').config();

/**
 * connectDB — Kết nối MongoDB với Mongoose
 *
 * Tại sao tách file này ra riêng?
 * → Single Responsibility: file này chỉ lo việc kết nối DB
 * → Dễ mock khi viết unit test sau này
 * → Cấu hình tập trung, không nằm rải rác
 */

const connectDB = async () => {
    try {
        const conn = await mongoose.connect(process.env.MONGODB_URI);
        console.log(`✅ MongoDB Connected: ${conn.connection.host}`);
    } catch (error) {
        console.error(`❌ MongoDB Connection Error: ${error.message}`);
        process.exit(1); // Thoát ứng dụng nếu không kết nối được DB
    }
}

// Lắng nghe các sự kiện connection để log/debug dễ hơn
mongoose.connection.on('disconnected', () => {
  console.warn('⚠️ MongoDB disconnected');
});

mongoose.connection.on('reconnected', () => {
  console.log('✅ MongoDB reconnected');
});

module.exports = connectDB;