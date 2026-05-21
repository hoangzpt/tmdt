const { verifyAccessToken } = require('../utils/jwt.utils');
const ApiError = require('../utils/ApiError');
const catchAsync = require('../utils/catchAsync');
const User = require('../models/User.model');

/**
 * AUTH MIDDLEWARE — Bảo vệ routes yêu cầu đăng nhập
 *
 * Luồng xử lý:
 * 1. Đọc token từ header "Authorization: Bearer <token>"
 * 2. Verify chữ ký và hạn sử dụng
 * 3. Lấy thông tin user từ DB (để đảm bảo user vẫn còn active)
 * 4. Gắn user vào req.user để controller dùng
 *
 * Cách dùng trong routes:
 * router.get('/profile', protect, getProfile)
 * router.post('/products', protect, restrictTo('seller', 'admin'), createProduct)
 */
const protect = catchAsync(async (req, res, next) => {
  // ── Bước 1: Đọc token từ header ─────────────────────────────────────────
  let token;
  const authHeader = req.headers.authorization;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    // Format: "Bearer eyJhbGciOiJIUzI1NiIs..."
    token = authHeader.split(' ')[1];
  }

  if (!token) {
    return next(new ApiError(401, 'You are not logged in. Please login to access'));
  }

  // ── Bước 2: Verify token (throw ApiError nếu invalid/expired) ────────────
  const decoded = verifyAccessToken(token);
  // decoded = { userId, role, email, iat, exp, iss, aud }

  // ── Bước 3: Kiểm tra user vẫn còn tồn tại trong DB ─────────────────────
  // Tại sao cần bước này? Vì:
  // - User có thể bị admin deactivate sau khi token được cấp
  // - User có thể đã bị xóa khỏi hệ thống
  // - Token vẫn còn hạn nhưng user không còn hợp lệ
  const currentUser = await User.findById(decoded.userId).select('+isActive');

  if (!currentUser) {
    return next(new ApiError(401, 'The user belonging to this token no longer exists'));
  }

  if (!currentUser.isActive) {
    return next(new ApiError(401, 'Your account has been deactivated'));
  }

  // ── Bước 4: Gắn user info vào request để các middleware/controller sau dùng
  req.user = {
    userId: currentUser._id,
    role: currentUser.role,
    email: currentUser.email,
    name: currentUser.name,
  };

  next();
});

/**
 * AUTHORIZATION MIDDLEWARE — Kiểm tra quyền truy cập theo role
 *
 * Phải dùng SAU protect middleware.
 * restrictTo là HOF (Higher-Order Function): nhận roles, trả về middleware
 *
 * Cách dùng:
 * router.delete('/products/:id', protect, restrictTo('seller', 'admin'), deleteProduct)
 * → Chỉ seller hoặc admin mới được xóa sản phẩm
 *
 * @param {...string} roles - Danh sách roles được phép
 * @returns {Function} Express middleware
 */
const restrictTo = (...roles) => {
  return (req, res, next) => {
    // req.user được gắn bởi protect middleware phía trên
    if (!req.user) {
      return next(new ApiError(401, 'Please login first'));
    }

    if (!roles.includes(req.user.role)) {
      return next(
        new ApiError(
          403, // 403 Forbidden: đã xác thực nhưng không có quyền
          `You do not have permission to perform this action. Required roles: ${roles.join(', ')}`
        )
      );
    }

    next();
  };
};

/**
 * OPTIONAL AUTH MIDDLEWARE — Xác thực nếu có token, bỏ qua nếu không
 *
 * Dùng cho các route public nhưng muốn biết user là ai nếu họ đã login
 * Ví dụ: trang danh sách sản phẩm (ai cũng xem được, nhưng nếu login
 * thì hiển thị thêm "sản phẩm đã thêm vào wishlist")
 *
 * Cách dùng:
 * router.get('/products', optionalAuth, getProducts)
 */
const optionalAuth = catchAsync(async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    try {
      const decoded = verifyAccessToken(token);
      const user = await User.findById(decoded.userId);
      if (user && user.isActive) {
        req.user = {
          userId: user._id,
          role: user.role,
          email: user.email,
          name: user.name,
        };
      }
    } catch {
      // Token lỗi → tiếp tục như guest, không throw error
    }
  }

  next();
});

/**
 * OWNERSHIP MIDDLEWARE — Kiểm tra user có sở hữu resource không
 *
 * Dùng để ngăn buyer A sửa/xóa dữ liệu của buyer B
 *
 * Cách dùng: Truyền hàm lấy ownerId từ req
 * router.put('/orders/:id', protect, checkOwnership(
 *   async (req) => {
 *     const order = await Order.findById(req.params.id);
 *     return order?.user?.toString();
 *   }
 * ), updateOrder)
 *
 * @param {Function} getOwnerId - async fn nhận req, trả về owner id string
 * @returns {Function} Express middleware
 */
const checkOwnership = (getOwnerId) => {
  return catchAsync(async (req, res, next) => {
    // Admin luôn được phép — bỏ qua kiểm tra ownership
    if (req.user.role === 'admin') return next();

    const ownerId = await getOwnerId(req);

    if (!ownerId) {
      return next(new ApiError(404, 'Resource not found'));
    }

    if (ownerId.toString() !== req.user.userId.toString()) {
      return next(
        new ApiError(403, 'You do not have permission to access this resource')
      );
    }

    next();
  });
};

module.exports = { protect, restrictTo, optionalAuth, checkOwnership };