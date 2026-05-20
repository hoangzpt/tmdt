const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const globalErrorHandler = require('./middlewares/error.middleware');
const routes = require('./routes');

const app = express();

// ===== SECURITY MIDDLEWARES =====

// Helmet: Tự động set các HTTP security headers
// (X-Frame-Options, Content-Security-Policy, v.v.)
app.use(helmet());

// CORS: Chỉ cho phép frontend của mình gọi API
app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:3000',
    credentials: true, // Cho phép gửi cookies/authorization headers
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  })
);

// Rate Limiting: Chống brute-force, DDoS đơn giản
// Mỗi IP chỉ được gọi tối đa 100 requests trong 15 phút
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 phút
  max: 100,
  standardHeaders: true, // Trả về rate limit info trong headers
  legacyHeaders: false,
  message: 'Too many requests, please try again later',
});
app.use('/api', limiter);

// ===== BODY PARSING =====

// Parse JSON body (req.body)
app.use(express.json({ limit: '10mb' }));

// Parse URL-encoded body (form submissions)
app.use(express.urlencoded({ extended: true }));

// ===== LOGGING =====

// Morgan: Log mọi HTTP request trong development
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

// ===== ROUTES =====

// Tất cả API routes đều có prefix /api
app.use('/api', routes);

// Health check endpoint — dùng để monitor server còn sống không
app.get('/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Server is healthy',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV,
  });
});

// Handle 404 — route không tồn tại
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.originalUrl} not found`,
  });
});

// ===== GLOBAL ERROR HANDLER =====
// PHẢI đặt cuối cùng, sau tất cả routes và middlewares
app.use(globalErrorHandler);

module.exports = app;