const ApiResponse = require('../utils/ApiResponse');
const ApiError = require('../utils/ApiError');

/**
 * globalErrorHandler — Middleware bắt tất cả lỗi trong Express
 *
 * Express nhận biết đây là error handler vì nó có 4 tham số: (err, req, res, next)
 * Phải đặt middleware này CUỐI CÙNG trong app.js, sau tất cả routes.
 *
 * Luồng xử lý:
 * 1. Lỗi từ Mongoose (CastError, ValidationError, duplicate key)
 * 2. Lỗi JWT (TokenExpiredError, JsonWebTokenError)
 * 3. Lỗi nghiệp vụ (ApiError instances)
 * 4. Lỗi hệ thống không xác định → trả 500
 */
const globalErrorHandler = (err, req, res, next) => {
  // Log lỗi để debug (trong production dùng logging service)
  console.error(`[ERROR] ${req.method} ${req.url}:`, err.message);

  // --- Xử lý lỗi Mongoose ---

  // ID không hợp lệ (ví dụ: /products/abc thay vì ObjectId)
  if (err.name === 'CastError') {
    return ApiResponse.error(res, 400, `Invalid ${err.path}: ${err.value}`);
  }

  // Trùng lặp giá trị unique (ví dụ: email đã tồn tại)
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue)[0];
    return ApiResponse.error(res, 400, `${field} already exists`);
  }

  // Validation error từ Mongoose schema
  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors).map((e) => e.message);
    return ApiResponse.error(res, 400, 'Validation failed', errors);
  }

  // --- Xử lý lỗi JWT ---

  if (err.name === 'JsonWebTokenError') {
    return ApiResponse.error(res, 401, 'Invalid token. Please login again');
  }

  if (err.name === 'TokenExpiredError') {
    return ApiResponse.error(res, 401, 'Token expired. Please login again');
  }

  // --- Lỗi nghiệp vụ (do chúng ta throw) ---
  if (err.isOperational) {
    return ApiResponse.error(res, err.statusCode, err.message, err.errors);
  }

  // --- Lỗi không xác định (bug, crash) ---
  // Không lộ chi tiết lỗi ra ngoài trong production
  const message =
    process.env.NODE_ENV === 'development' ? err.message : 'Something went wrong';

  return ApiResponse.error(res, 500, message);
};

module.exports = globalErrorHandler;