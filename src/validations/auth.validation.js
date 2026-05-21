const Joi = require('joi');

/**
 * AUTH VALIDATION SCHEMAS
 *
 * Tất cả rules validate input từ client trước khi đến Controller.
 * Joi schema được dùng cùng validate middleware ở trên.
 *
 * Quy ước đặt tên: <action>Schema
 */

// ─── ĐĂNG KÝ ─────────────────────────────────────────────────────────────────
const registerSchema = Joi.object({
  name: Joi.string()
    .min(2)
    .max(50)
    .trim()
    .required()
    .messages({
      'string.min': 'Name must be at least 2 characters',
      'string.max': 'Name cannot exceed 50 characters',
      'any.required': 'Name is required',
    }),

  email: Joi.string()
    .email({ tlds: { allow: false } }) // tlds: false = không check TLD thực
    .lowercase()
    .trim()
    .required()
    .messages({
      'string.email': 'Please enter a valid email address',
      'any.required': 'Email is required',
    }),

  password: Joi.string()
    .min(6)
    .max(50)
    .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/) // Ít nhất 1 chữ thường, 1 chữ hoa, 1 số
    .required()
    .messages({
      'string.min': 'Password must be at least 6 characters',
      'string.pattern.base':
        'Password must contain at least one uppercase letter, one lowercase letter, and one number',
      'any.required': 'Password is required',
    }),

  // Xác nhận mật khẩu — Joi.ref('password') tham chiếu tới field password
  confirmPassword: Joi.string()
    .valid(Joi.ref('password'))
    .required()
    .messages({
      'any.only': 'Passwords do not match',
      'any.required': 'Please confirm your password',
    }),

  phone: Joi.string()
    .pattern(/^[0-9]{10,11}$/)
    .optional()
    .messages({
      'string.pattern.base': 'Please enter a valid Vietnamese phone number',
    }),

  role: Joi.string()
    .valid('buyer', 'seller')
    .default('buyer')
    // Không cho phép đăng ký với role 'admin' — chỉ admin tự thêm admin
    .messages({
      'any.only': 'Role must be either buyer or seller',
    }),
});

// ─── ĐĂNG NHẬP ───────────────────────────────────────────────────────────────
const loginSchema = Joi.object({
  email: Joi.string().email({ tlds: { allow: false } }).lowercase().trim().required(),
  password: Joi.string().required(),
});

// ─── REFRESH TOKEN ────────────────────────────────────────────────────────────
const refreshTokenSchema = Joi.object({
  refreshToken: Joi.string().required().messages({
    'any.required': 'Refresh token is required',
  }),
});

// ─── ĐỔI MẬT KHẨU ────────────────────────────────────────────────────────────
const changePasswordSchema = Joi.object({
  currentPassword: Joi.string().required().messages({
    'any.required': 'Current password is required',
  }),

  newPassword: Joi.string()
    .min(6)
    .max(50)
    .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .invalid(Joi.ref('currentPassword')) // Mật khẩu mới phải khác mật khẩu cũ
    .required()
    .messages({
      'any.invalid': 'New password must be different from current password',
      'string.pattern.base':
        'Password must contain at least one uppercase letter, one lowercase letter, and one number',
    }),

  confirmNewPassword: Joi.string()
    .valid(Joi.ref('newPassword'))
    .required()
    .messages({
      'any.only': 'Passwords do not match',
    }),
});

module.exports = {
  registerSchema,
  loginSchema,
  refreshTokenSchema,
  changePasswordSchema,
};