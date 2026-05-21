const mongoose = require('mongoose');

/**
 * ORDER SCHEMA — Schema quan trọng nhất về nghiệp vụ
 *
 * Thiết kế đặc biệt:
 *
 * 1. SNAPSHOT toàn bộ thông tin lúc đặt hàng:
 *    - Tên sản phẩm, giá, ảnh → không bị ảnh hưởng nếu seller xóa/sửa sản phẩm
 *    - Địa chỉ giao hàng → embed trực tiếp (không reference User.addresses)
 *
 * 2. ORDER STATUS LIFECYCLE:
 *    pending → confirmed → preparing → shipping → delivered
 *                                               → cancelled (từ pending/confirmed)
 *                                               → refunded (sau delivered)
 *
 * 3. Mỗi Order thuộc về 1 Shop (giống Shopee: đặt hàng từ nhiều shop = nhiều order)
 */

// Trạng thái đơn hàng — định nghĩa rõ lifecycle
const ORDER_STATUS = {
  PENDING: 'pending',          // Mới đặt, chờ shop xác nhận
  CONFIRMED: 'confirmed',      // Shop đã xác nhận
  PREPARING: 'preparing',      // Shop đang chuẩn bị hàng
  SHIPPING: 'shipping',        // Đang giao hàng
  DELIVERED: 'delivered',      // Giao hàng thành công
  CANCELLED: 'cancelled',      // Đã hủy
  REFUNDED: 'refunded',        // Đã hoàn tiền
};

const PAYMENT_METHOD = {
  COD: 'cod',                  // Thanh toán khi nhận hàng
  STRIPE: 'stripe',            // Thanh toán qua thẻ (Phase 4)
  MOMO: 'momo',                // (Mở rộng sau)
};

const PAYMENT_STATUS = {
  PENDING: 'pending',          // Chưa thanh toán
  PAID: 'paid',                // Đã thanh toán
  FAILED: 'failed',            // Thanh toán thất bại
  REFUNDED: 'refunded',        // Đã hoàn tiền
};

// Snapshot item trong order — embed hoàn toàn, không reference Product
const orderItemSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },

    // === SNAPSHOT — Chụp lại thông tin tại thời điểm đặt hàng ===
    // Nếu seller sau này xóa product, order vẫn hiển thị đúng
    snapshot: {
      name: { type: String, required: true },
      image: { type: String, required: true },
      price: { type: Number, required: true },
      salePrice: Number,
      sku: String,
      variantName: String,      // "Đỏ - Size M"
    },

    quantity: {
      type: Number,
      required: true,
      min: 1,
    },

    // Giá thực tế tính tiền = snapshot.salePrice || snapshot.price
    unitPrice: {
      type: Number,
      required: true,
    },

    // Tổng tiền dòng này = unitPrice * quantity
    subtotal: {
      type: Number,
      required: true,
    },
  },
  { _id: true }
);

const orderSchema = new mongoose.Schema(
  {
    // Mã đơn hàng dễ đọc (tự generate)
    orderCode: {
      type: String,
      unique: true,
    },

    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },

    shop: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Shop',
      required: true,
    },

    items: {
      type: [orderItemSchema],
      validate: {
        validator: (arr) => arr.length > 0,
        message: 'Order must have at least one item',
      },
    },

    // Địa chỉ giao hàng — EMBED trực tiếp (snapshot lúc đặt hàng)
    // Nếu user sau này thay đổi địa chỉ, order cũ không bị ảnh hưởng
    shippingAddress: {
      fullName: { type: String, required: true },
      phone: { type: String, required: true },
      province: { type: String, required: true },
      district: { type: String, required: true },
      ward: { type: String, required: true },
      street: { type: String, required: true },
    },

    // === TIỀN ===
    subtotal: { type: Number, required: true },      // Tổng tiền hàng
    shippingFee: { type: Number, default: 30000 },   // Phí ship (30k mặc định)
    discount: { type: Number, default: 0 },           // Giảm giá voucher
    totalAmount: { type: Number, required: true },    // Tổng = subtotal + ship - discount

    // === TRẠNG THÁI ===
    status: {
      type: String,
      enum: Object.values(ORDER_STATUS),
      default: ORDER_STATUS.PENDING,
    },

    paymentMethod: {
      type: String,
      enum: Object.values(PAYMENT_METHOD),
      required: true,
    },

    paymentStatus: {
      type: String,
      enum: Object.values(PAYMENT_STATUS),
      default: PAYMENT_STATUS.PENDING,
    },

    // Lưu lịch sử thay đổi trạng thái để trace
    statusHistory: [
      {
        status: String,
        note: String,         // Ghi chú (ví dụ: "Shipper đã lấy hàng")
        changedAt: { type: Date, default: Date.now },
        changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      },
    ],

    // Ghi chú của buyer khi đặt hàng
    note: {
      type: String,
      maxlength: 500,
    },

    // Thông tin tracking giao hàng (Phase 4)
    trackingNumber: String,

    // Thời gian giao hàng dự kiến
    estimatedDelivery: Date,

    // Thời gian giao hàng thực tế
    deliveredAt: Date,
  },
  { timestamps: true }
);

// ===== INDEXES =====
orderSchema.index({ user: 1, createdAt: -1 });     // Lịch sử đơn hàng của buyer
orderSchema.index({ shop: 1, createdAt: -1 });     // Đơn hàng của shop
orderSchema.index({ orderCode: 1 });               // Tra cứu theo mã
orderSchema.index({ status: 1 });                  // Filter theo trạng thái
orderSchema.index({ paymentStatus: 1 });

// ===== MIDDLEWARE =====

/**
 * Tự động tạo orderCode trước khi save
 * Format: SP + timestamp + random 4 số
 * Ví dụ: SP17200000001234
 */
orderSchema.pre('save', function (next) {
  if (this.isNew) {
    const timestamp = Date.now().toString();
    const random = Math.floor(1000 + Math.random() * 9000).toString();
    this.orderCode = `SP${timestamp}${random}`.slice(0, 16);
  }
  next();
});

// Export constants để dùng ở nơi khác (service, controller)
module.exports = mongoose.model('Order', orderSchema);
module.exports.ORDER_STATUS = ORDER_STATUS;
module.exports.PAYMENT_METHOD = PAYMENT_METHOD;
module.exports.PAYMENT_STATUS = PAYMENT_STATUS;