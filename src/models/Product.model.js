const mongoose = require('mongoose');

/**
 * PRODUCT SCHEMA
 *
 * Đây là schema phức tạp nhất vì sản phẩm có nhiều biến thể
 * và cần hỗ trợ SEO, search, filter.
 *
 * Thiết kế quan trọng:
 * - specifications: object linh hoạt (mỗi loại sản phẩm có spec khác nhau)
 *   Ví dụ: Áo có { color, size } | Điện thoại có { ram, storage, color }
 * - images: array URLs (sau này lưu từ Cloudinary)
 * - category: dùng string đơn giản (có thể nâng lên Category model sau)
 */

// Schema cho từng biến thể sản phẩm (size S, M, L / màu đỏ, xanh...)
const variantSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },    // "Đỏ - Size M"
    sku: { type: String, required: true },      // "SKU-RED-M"
    price: { type: Number, required: true, min: 0 },
    salePrice: { type: Number, min: 0 },
    stock: { type: Number, required: true, min: 0, default: 0 },
    attributes: {
      // { color: "Đỏ", size: "M" }
      type: Map,
      of: String,
    },
  },
  { _id: true }
);

const productSchema = new mongoose.Schema(
  {
    shop: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Shop',
      required: [true, 'Product must belong to a shop'],
    },

    name: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
      minlength: [5, 'Product name must be at least 5 characters'],
      maxlength: [200, 'Product name cannot exceed 200 characters'],
    },

    slug: {
      type: String,
      unique: true,
      lowercase: true,
    },

    description: {
      type: String,
      required: [true, 'Product description is required'],
      maxlength: [5000, 'Description cannot exceed 5000 characters'],
    },

    // Giá gốc (bắt buộc)
    price: {
      type: Number,
      required: [true, 'Price is required'],
      min: [0, 'Price cannot be negative'],
    },

    // Giá sale (optional) — phải < price
    salePrice: {
      type: Number,
      min: [0, 'Sale price cannot be negative'],
      validate: {
        validator: function (value) {
          // "this" trỏ tới document, chỉ dùng được trong validate không phải update
          if (value && this.price) return value < this.price;
          return true;
        },
        message: 'Sale price must be less than original price',
      },
    },

    // Tồn kho (nếu không có variants)
    stock: {
      type: Number,
      required: true,
      min: [0, 'Stock cannot be negative'],
      default: 0,
    },

    // Danh sách biến thể (nếu có)
    variants: [variantSchema],

    category: {
      type: String,
      required: [true, 'Category is required'],
      enum: [
        'fashion',
        'electronics',
        'food',
        'beauty',
        'sports',
        'home',
        'books',
        'toys',
        'automotive',
        'other',
      ],
    },

    // Mảng URL ảnh — tối đa 9 ảnh (giống Shopee)
    images: {
      type: [String],
      validate: {
        validator: (arr) => arr.length >= 1 && arr.length <= 9,
        message: 'Product must have between 1 and 9 images',
      },
    },

    // Thông số kỹ thuật linh hoạt — dùng Map thay vì hardcode fields
    // Điện thoại: { "RAM": "8GB", "Màn hình": "6.7 inch" }
    // Thời trang: { "Chất liệu": "Cotton", "Xuất xứ": "Việt Nam" }
    specifications: {
      type: Map,
      of: String,
      default: {},
    },

    // Thống kê (cập nhật khi có review/order mới)
    rating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
      // Làm tròn 1 chữ số thập phân khi get: 4.666... → 4.7
      set: (v) => Math.round(v * 10) / 10,
    },

    totalReviews: { type: Number, default: 0 },
    soldCount: { type: Number, default: 0 },

    // SEO fields
    metaTitle: { type: String, maxlength: 70 },
    metaDescription: { type: String, maxlength: 160 },

    isActive: { type: Boolean, default: true },
    isFeatured: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// ===== INDEXES — Đây là phần quan trọng nhất cho performance =====

// Text search: cho phép query như "tìm áo thun"
productSchema.index({ name: 'text', description: 'text' });

// Compound indexes cho các query phổ biến nhất:
// Filter theo shop + sort theo thời gian (trang quản lý seller)
productSchema.index({ shop: 1, createdAt: -1 });

// Filter theo category + sort theo rating (trang listing)
productSchema.index({ category: 1, rating: -1 });

// Filter theo giá (range query)
productSchema.index({ price: 1 });
productSchema.index({ salePrice: 1 });

// Filter sản phẩm đang active
productSchema.index({ isActive: 1, soldCount: -1 });

// Slug lookup (URL routing)
productSchema.index({ slug: 1 });

// ===== VIRTUAL FIELDS =====

/**
 * Virtual field: discountPercent
 * Tính % giảm giá — không lưu vào DB, tính on-the-fly
 * Ví dụ: price=100k, salePrice=80k → discountPercent = 20
 */
productSchema.virtual('discountPercent').get(function () {
  if (this.salePrice && this.price > 0) {
    return Math.round(((this.price - this.salePrice) / this.price) * 100);
  }
  return 0;
});

/**
 * Virtual field: currentPrice
 * Giá hiện tại = salePrice (nếu có) hoặc price gốc
 */
productSchema.virtual('currentPrice').get(function () {
  return this.salePrice || this.price;
});

// Cho phép virtual fields xuất hiện trong JSON response
productSchema.set('toJSON', { virtuals: true });
productSchema.set('toObject', { virtuals: true });

// ===== MIDDLEWARE =====
productSchema.pre('save', function (next) {
  if (this.isModified('name') || this.isNew) {
    this.slug =
      this.name
        .toLowerCase()
        .replace(/[^\w\s-]/g, '')
        .replace(/\s+/g, '-')
        .replace(/-+/g, '-')
        .trim() +
      '-' +
      Date.now().toString().slice(-6);
  }
  next();
});

const Product = mongoose.model('Product', productSchema);
module.exports = Product;