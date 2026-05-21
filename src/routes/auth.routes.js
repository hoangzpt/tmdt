const express = require('express');
const router = express.Router();
const { validate } = require('../middlewares/validate.middleware');
const { protect } = require('../middlewares/auth.middleware');
const {
  registerSchema,
  loginSchema,
  refreshTokenSchema,
  changePasswordSchema,
} = require('../validations/auth.validation');

/**
 * Auth Routes — Định nghĩa endpoints và gắn middlewares
 *
 * Luồng: Request → validate → protect (nếu cần) → controller
 *
 * Controller sẽ được implement ở Ngày 5.
 * Hôm nay chỉ cần define routes với placeholder để test middleware chain.
 */

// Placeholder controller — sẽ thay bằng real controller ở Ngày 5
const placeholder = (routeName) => (req, res) => {
  res.json({
    success: true,
    message: `[Placeholder] ${routeName} — will be implemented on Day 5`,
    body: req.body,      // Hiển thị data sau khi đã qua validation
    user: req.user,      // Hiển thị user nếu đã qua protect middleware
  });
};

// ─── PUBLIC ROUTES (không cần đăng nhập) ─────────────────────────────────────
router.post('/register', validate(registerSchema), placeholder('Register'));
router.post('/login', validate(loginSchema), placeholder('Login'));
router.post('/refresh-token', validate(refreshTokenSchema), placeholder('Refresh Token'));

// ─── PROTECTED ROUTES (phải đăng nhập) ───────────────────────────────────────
router.post('/logout', protect, placeholder('Logout'));
router.get('/me', protect, placeholder('Get My Profile'));
router.patch(
  '/change-password',
  protect,
  validate(changePasswordSchema),
  placeholder('Change Password')
);

module.exports = router;