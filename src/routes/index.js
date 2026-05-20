const express = require('express');
const router = express.Router();

// Import tất cả route modules
// Hiện tại đang placeholder, sẽ được fill trong các ngày tới
const authRoutes = require('./auth.routes');
// const productRoutes = require('./product.routes');  // Ngày 6
// const orderRoutes  = require('./order.routes');     // Ngày 9
// const userRoutes   = require('./user.routes');      // Ngày 11
// const cartRoutes   = require('./cart.routes');      // Ngày 12

// Gắn routes với prefix tương ứng
router.use('/auth', authRoutes);
// router.use('/products', productRoutes);
// router.use('/orders', orderRoutes);
// router.use('/users', userRoutes);
// router.use('/cart', cartRoutes);

module.exports = router;