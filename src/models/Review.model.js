const mongoose = require('mongoose');

/**
 * REVIEW SCHEMA
 *
 * Business rules:
 * 1. Chỉ được review sau khi đơn hàng "delivered"
 * 2. Mỗi user chỉ review 1 lần mỗi sản phẩm / đơn hàng
 * 3. Sau khi tạo review → cập nhật rating của Product và Shop
 *
 * Các ràng buộc này được enforce bằng:
 * - Mongoose compound unique index (user + product + order)
 * - Logic check trong Review Service (Ngày 12)
 */
const reviewSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },

    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },

    shop: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Shop',
      required: true,
    },

    // Reference order để verify: user này đã mua sản phẩm này chưa?
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
    },

    rating: {
      type: Number,
      required: [true, 'Rating is required'],
      min: [1, 'Rating must be at least 1'],
      max: [5, 'Rating cannot exceed 5'],
    },

    comment: {
      type: String,
      required: [true, 'Comment is required'],
      minlength: [10, 'Comment must be at least 10 characters'],
      maxlength: [1000, 'Comment cannot exceed 1000 characters'],
      trim: true,
    },

    // Ảnh kèm theo review (tối đa 5)
    images: {
      type: [String],
      validate: {
        validator: (arr) => arr.length <= 5,
        message: 'Review cannot have more than 5 images',
      },
    },

    // Phản hồi của shop
    shopReply: {
      content: String,
      repliedAt: Date,
    },

    // Các user khác thấy review này hữu ích
    helpfulCount: { type: Number, default: 0 },

    isVerified: { type: Boolean, default: false },   // Review từ người mua xác thực
  },
  { timestamps: true }
);

// ===== INDEXES =====

// Compound unique: 1 user chỉ review 1 sản phẩm trong 1 order
// Đây là constraint quan trọng nhất của Review
reviewSchema.index({ user: 1, product: 1, order: 1 }, { unique: true });

reviewSchema.index({ product: 1, rating: -1 });    // Lấy reviews của sản phẩm
reviewSchema.index({ shop: 1, createdAt: -1 });    // Reviews của shop
reviewSchema.index({ user: 1, createdAt: -1 });    // Reviews của user

// ===== POST MIDDLEWARE =====

/**
 * Sau khi tạo review → tự động cập nhật rating của Product
 * Dùng MongoDB aggregation pipeline để tính average rating
 *
 * Đây là ví dụ về "derived data" pattern:
 * Product.rating không lưu trực tiếp mà tính từ Reviews
 */
reviewSchema.post('save', async function () {
  const Review = this.constructor;
  const Product = require('./Product.model');
  const Shop = require('./Shop.model');

  // Tính rating trung bình của product này
  const productStats = await Review.aggregate([
    { $match: { product: this.product } },
    {
      $group: {
        _id: '$product',
        avgRating: { $avg: '$rating' },
        totalReviews: { $sum: 1 },
      },
    },
  ]);

  if (productStats.length > 0) {
    await Product.findByIdAndUpdate(this.product, {
      rating: Math.round(productStats[0].avgRating * 10) / 10,
      totalReviews: productStats[0].totalReviews,
    });
  }

  // Tính rating trung bình của shop
  const shopStats = await Review.aggregate([
    { $match: { shop: this.shop } },
    {
      $group: {
        _id: '$shop',
        avgRating: { $avg: '$rating' },
        totalReviews: { $sum: 1 },
      },
    },
  ]);

  if (shopStats.length > 0) {
    await Shop.findByIdAndUpdate(this.shop, {
      rating: Math.round(shopStats[0].avgRating * 10) / 10,
      totalReviews: shopStats[0].totalReviews,
    });
  }
});

const Review = mongoose.model('Review', reviewSchema);
module.exports = Review;