/**
 * ApiError — Custom error class
 *
 * Mục đích: Tạo ra một lớp lỗi chuẩn hóa để phân biệt với
 * các lỗi hệ thống (crash) và lỗi nghiệp vụ (user input sai).
 *
 * Cách dùng: throw new ApiError(404, 'Product not found')
 * Global Error Handler sẽ bắt và trả về response đúng format.
 */

class ApiError extends Error {
    /**
     * @param {number} statusCode - HTTP status code (400, 401, 403, 404, 500...)
     * @param {string} message    - Thông báo lỗi gửi về client
     * @param {Array}  errors     - Mảng lỗi chi tiết (dùng cho validation)
     */

    constructor(statusCode, message, errors = []) {
        super(message);

        this.statusCode = statusCode;
        this.message = message;
        this.errors = errors;
        this.isOperational = true; // Đánh dấu đây là lỗi nghiệp vụ, không phải lỗi hệ thống
        
        Error.captureStackTrace(this, this.constructor);
    }
}

module.exports = ApiError;