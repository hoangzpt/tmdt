const jwt = require('jsonwebtoken');
const ApiError = require('./ApiError');

/**
 * JWT Utilities — Tập trung toàn bộ logic liên quan đến JWT
 *
 * Tại sao tách riêng file này?
 * → Nếu sau này đổi thư viện JWT hoặc thuật toán ký,
 *   chỉ cần sửa 1 file duy nhất, không đụng tới Controllers/Services
 * → Dễ viết unit test độc lập
 */

// ─── Lấy secrets từ env, crash ngay nếu thiếu ────────────────────────────────
const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET;
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET;
const ACCESS_EXPIRES = process.env.JWT_ACCESS_EXPIRES_IN || '15m';
const REFRESH_EXPIRES = process.env.JWT_REFRESH_EXPIRES_IN || '7d';

if (!ACCESS_SECRET || !REFRESH_SECRET) {
  throw new Error(
    '❌ FATAL: JWT secrets are not defined in environment variables'
  );
}

/**
 * Payload nhúng vào token — chỉ lưu thông tin tối thiểu
 * KHÔNG lưu password, address, hay data nhạy cảm vào token
 *
 * @typedef {Object} TokenPayload
 * @property {string} userId  - MongoDB ObjectId dạng string
 * @property {string} role    - "buyer" | "seller" | "admin"
 * @property {string} email   - Email (tiện cho logging)
 */

// ─── ACCESS TOKEN ─────────────────────────────────────────────────────────────

/**
 * Tạo Access Token — Token ngắn hạn dùng cho mọi request API
 *
 * @param {TokenPayload} payload
 * @returns {string} JWT access token
 */
const generateAccessToken = (payload) => {
  return jwt.sign(
    {
      userId: payload.userId,
      role: payload.role,
      email: payload.email,
    },
    ACCESS_SECRET,
    {
      expiresIn: ACCESS_EXPIRES,
      // issuer và audience giúp validate token đến đúng từ đúng service
      issuer: 'shopee-clone-api',
      audience: 'shopee-clone-client',
    }
  );
};

/**
 * Verify Access Token — Dùng trong auth middleware
 *
 * @param {string} token
 * @returns {TokenPayload} Decoded payload
 * @throws {ApiError} 401 nếu token invalid hoặc expired
 */
const verifyAccessToken = (token) => {
  try {
    return jwt.verify(token, ACCESS_SECRET, {
      issuer: 'shopee-clone-api',
      audience: 'shopee-clone-client',
    });
  } catch (error) {
    // Re-throw với status code rõ ràng cho Global Error Handler
    if (error.name === 'TokenExpiredError') {
      throw new ApiError(401, 'Access token expired');
    }
    throw new ApiError(401, 'Invalid access token');
  }
};

// ─── REFRESH TOKEN ────────────────────────────────────────────────────────────

/**
 * Tạo Refresh Token — Token dài hạn, chỉ dùng để lấy access token mới
 *
 * Payload của refresh token gọn hơn access token —
 * chỉ cần userId để tìm user trong DB
 *
 * @param {string} userId - MongoDB ObjectId
 * @returns {string} JWT refresh token
 */
const generateRefreshToken = (userId) => {
  return jwt.sign(
    { userId },
    REFRESH_SECRET,
    {
      expiresIn: REFRESH_EXPIRES,
      issuer: 'shopee-clone-api',
    }
  );
};

/**
 * Verify Refresh Token
 *
 * @param {string} token
 * @returns {{ userId: string }} Decoded payload
 * @throws {ApiError} 401 nếu token invalid hoặc expired
 */
const verifyRefreshToken = (token) => {
  try {
    return jwt.verify(token, REFRESH_SECRET, {
      issuer: 'shopee-clone-api',
    });
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      throw new ApiError(401, 'Refresh token expired. Please login again');
    }
    throw new ApiError(401, 'Invalid refresh token');
  }
};

// ─── HELPER ───────────────────────────────────────────────────────────────────

/**
 * Decode token mà KHÔNG verify chữ ký
 * Dùng để đọc thông tin token khi đã biết chắc không cần verify
 * (Ví dụ: logging, debug)
 *
 * CẢNH BÁO: Không dùng để xác thực — ai cũng có thể forge payload
 *
 * @param {string} token
 * @returns {object | null}
 */
const decodeToken = (token) => {
  return jwt.decode(token);
};

/**
 * Tạo cặp token đầy đủ — tiện dùng khi login và refresh
 *
 * @param {TokenPayload} userPayload
 * @returns {{ accessToken: string, refreshToken: string }}
 */
const generateTokenPair = (userPayload) => {
  const accessToken = generateAccessToken(userPayload);
  const refreshToken = generateRefreshToken(userPayload.userId);
  return { accessToken, refreshToken };
};

module.exports = {
  generateAccessToken,
  verifyAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
  decodeToken,
  generateTokenPair,
};