const mongoose = require('mongoose');

/**
 * SHOP SCHEMA
 *
 * Mỗi Seller sở hữu 1 Shop (one-to-one với User có role seller).
 * Shop chứa thông tin gian hàng, được reference từ Product và Order.
 *
 * Thiết kế slug:
 * - slug là URL-friendly version của tên shop
 * - Ví dụ: "Nike Official Store" → "nike-official-store"
 * - Dùng trong URL: /shop/nike-official-store thay vì /shop/507f1f77bcf86cd799439011
 * - unique + index → query nhanh, URL đẹp
 */
const shopSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User', // "ref" cho Mongoose biết khi populate sẽ lấy từ collection nào
      required: true,
      unique: true, // Mỗi user chỉ có 1 shop
    },

    name: {
      type: String,
      required: [true, 'Shop name is required'],
      trim: true,
      minlength: [3, 'Shop name must be at least 3 characters'],
      maxlength: [100, 'Shop name cannot exceed 100 characters'],
    },

    slug: {
      type: String,
      unique: true,
      lowercase: true,
      trim: true,
    },

    description: {
      type: String,
      maxlength: [500, 'Description cannot exceed 500 characters'],
      default: '',
    },

    logo: {
      type: String,
      default: 'https://via.placeholder.com/150',
    },

    coverImage: {
      type: String,
      default: 'https://via.placeholder.com/1200x300',
    },

    // Thống kê được cập nhật bằng aggregation hoặc trigger
    rating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },

    totalReviews: { type: Number, default: 0 },
    totalProducts: { type: Number, default: 0 },
    totalSales: { type: Number, default: 0 },

    // Địa chỉ kho hàng / địa chỉ giao hàng của shop
    address: {
      province: String,
      district: String,
      ward: String,
      street: String,
    },

    isVerified: {
      type: Boolean,
      default: false, // Admin xét duyệt shop
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

// ===== INDEXES =====
shopSchema.index({ slug: 1 });
shopSchema.index({ owner: 1 });
shopSchema.index({ isActive: 1, rating: -1 }); // Compound index: filter + sort
shopSchema.index({ name: 'text' }); // Text search index

// ===== MIDDLEWARE =====

/**
 * Tự động tạo slug từ name trước khi save
 * "Nike Official Store" → "nike-official-store-1234"
 * Thêm số random để tránh duplicate slug
 */
shopSchema.pre('save', function (next) {
  if (this.isModified('name') || this.isNew) {
    this.slug =
      this.name
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, '')   // Bỏ ký tự đặc biệt (trừ a-z, 0-9)
        .replace(/\s+/g, '-')            // Thay khoảng trắng bằng dấu gạch
        .replace(/-+/g, '-')             // Bỏ dấu gạch liên tiếp
        .trim() +
      '-' +
      Date.now().toString().slice(-4);   // Suffix 4 số để tránh trùng
  }
  next();
});

const Shop = mongoose.model('Shop', shopSchema);
module.exports = Shop;