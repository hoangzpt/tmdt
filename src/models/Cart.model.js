const mongoose = require('mongoose');

/**
 * CART SCHEMA
 *
 * Quan hệ: User (1) ←→ (1) Cart
 * Mỗi user có đúng 1 cart, tồn tại liên tục (không xóa sau khi order).
 *
 * Thiết kế cartItem:
 * - Lưu productSnapshot (tên, ảnh, giá) tại thời điểm thêm vào giỏ
 * - Khi giá sản phẩm thay đổi, giỏ hàng vẫn hiển thị đúng
 * - Reference productId để so sánh tồn kho lúc checkout
 */
const cartItemSchema = new mongoose.Schema(
  {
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

    quantity: {
      type: Number,
      required: true,
      min: [1, 'Quantity must be at least 1'],
      max: [99, 'Quantity cannot exceed 99'],
    },

    // Variant được chọn (nếu có) — ví dụ: { color: 'Đỏ', size: 'M' }
    selectedVariant: {
      variantId: mongoose.Schema.Types.ObjectId,
      name: String,     // "Đỏ - Size M"
      sku: String,
    },

    // Snapshot giá tại thời điểm thêm vào giỏ
    // Dùng để hiển thị, KHÔNG dùng để tính tiền lúc checkout
    // (checkout phải lấy giá mới nhất từ Product)
    priceSnapshot: {
      originalPrice: Number,
      salePrice: Number,
    },
  },
  { _id: true, timestamps: true }
);

const cartSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true, // Đảm bảo 1 user chỉ có 1 cart document
    },

    items: [cartItemSchema],

    // Tổng tiền ước tính (chỉ hiển thị, tính lại khi checkout)
    totalAmount: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

// Index để tìm cart theo user nhanh
cartSchema.index({ user: 1 });

// ===== INSTANCE METHODS =====

/**
 * Tính lại tổng tiền cart từ items
 * Gọi sau mỗi lần thêm/xóa/sửa item
 */
cartSchema.methods.calculateTotal = function () {
  this.totalAmount = this.items.reduce((total, item) => {
    const price = item.priceSnapshot?.salePrice || item.priceSnapshot?.originalPrice || 0;
    return total + price * item.quantity;
  }, 0);
};

const Cart = mongoose.model('Cart', cartSchema);
module.exports = Cart;