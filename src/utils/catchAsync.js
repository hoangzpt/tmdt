/**
 * catchAsync — Wrapper cho async route handlers
 *
 * Vấn đề: Trong Express, nếu một async function throw error,
 * nó sẽ trở thành unhandled promise rejection và crash server.
 *
 * Giải pháp: Bọc mọi async handler bằng catchAsync.
 * Nó sẽ tự động bắt lỗi và chuyển tới next() → Global Error Handler.
 *
 * Không dùng catchAsync:            Dùng catchAsync:
 * router.get('/', async (req, res)  router.get('/', catchAsync(async (req, res) => {
 * => {                                // Nếu throw error, tự động đến error handler
 *   try {                           }))
 *     ...
 *   } catch (err) {                 // Không cần try/catch nữa!
 *     next(err)                     // Code sạch hơn 30-40%
 *   }
 * })
 */
const catchAsync = (fn) => {
  return (req, res, next) => {
    // Bọc fn trong Promise.resolve để bắt cả sync và async errors
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

module.exports = catchAsync;