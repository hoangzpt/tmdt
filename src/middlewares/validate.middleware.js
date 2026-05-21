const ApiResponse = require('../utils/ApiResponse');

/**
 * VALIDATION MIDDLEWARE — Wrapper cho Joi schemas
 *
 * Tách validation ra middleware giúp:
 * → Controller chỉ lo business logic, không lo validate
 * → Tái sử dụng cùng validation cho nhiều routes
 * → Trả về lỗi chuẩn hóa trước khi chạm tới Controller
 *
 * Cách dùng với Joi:
 *
 * // Trong auth.routes.js:
 * const { registerSchema } = require('../validations/auth.validation');
 * router.post('/register', validate(registerSchema), register);
 *
 * @param {object} schema   - Joi schema object
 * @param {string} source   - Nguồn data: 'body' | 'query' | 'params' (default: 'body')
 */
const validate = (schema, source = 'body') => {
  return (req, res, next) => {
    const dataToValidate = req[source];

    const { error, value } = schema.validate(dataToValidate, {
      // abortEarly: false → collect ALL errors, không dừng ở lỗi đầu tiên
      abortEarly: false,

      // stripUnknown: true → tự động bỏ các fields không có trong schema
      // Bảo vệ tránh injection thêm field lạ vào DB
      stripUnknown: true,

      // convert: true → tự động convert types (string "123" → number 123)
      convert: true,
    });

    if (error) {
      // Gom tất cả lỗi validation thành mảng string rõ ràng
      const errors = error.details.map((detail) =>
        // Bỏ dấu "" bao quanh field name trong message của Joi
        detail.message.replace(/['"]/g, '')
      );

      return ApiResponse.error(res, 422, 'Validation failed', errors);
      // 422 Unprocessable Entity: request hợp lệ về format nhưng data không hợp lệ
    }

    // Ghi đè req[source] bằng data đã được validate và sanitize
    // Từ đây Controller chỉ dùng req.body là đã sạch
    req[source] = value;

    next();
  };
};

module.exports = { validate };