/**
 * ApiResponse — Chuẩn hóa toàn bộ response trả về client
 *
 * Tất cả API trong dự án PHẢI dùng class này để đảm bảo
 * frontend luôn nhận được cùng một cấu trúc JSON:
 *
 * Success: { success: true,  statusCode: 200, message: "...", data: {...} }
 * Error:   { success: false, statusCode: 400, message: "...", errors: [...] }
 *
 * Điều này giúp frontend xử lý response một cách nhất quán,
 * không cần kiểm tra từng trường hợp riêng lẻ.
 */

class ApiResponse {
    /**
     * Trả về response thành công
     * @param {Object} res - Express response object
     * @param {number} statusCode - HTTP status code (mặc định: 200)
     * @param {string} message - Thông điệp trả về
     * @param {*} data - Dữ liệu trả về (mặc định: null)
     */

    static success(res, statusCode = 200, message = "Success", data = null) {
        return res.status(statusCode).json({
            success: true,
            statusCode,
            message,
            data,
        });
    }

    /**
     * Trả về response lỗi
     * @param {Object} res - Express response object
     * @param {number} statusCode - HTTP status code (mặc định: 400)
     * @param {string} message - Thông điệp trả về
     * @param {Array} errors - Mảng lỗi chi tiết (mặc định: [])
     */
    static error(res, statusCode = 500, message = "Error", errors = []) {
        return res.status(statusCode).json({
            success: false,
            statusCode,
            message,
            errors,
        });
    }
}

module.exports = ApiResponse;