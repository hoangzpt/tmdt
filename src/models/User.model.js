const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

/**
 * USER SCHEMA
 *
 * Đây là trung tâm của hệ thống. User có thể đóng 2 vai:
 * - "buyer"  → mua hàng, có Cart, tạo Order, viết Review
 * - "seller" → sở hữu Shop, bán sản phẩm
 * - "admin"  → quản trị toàn hệ thống
 *
 * Lưu ý thiết kế quan trọng:
 * - Password KHÔNG BAO GIỜ trả về trong response (select: false)
 * - Dùng Mongoose middleware (pre-save) để hash password tự động
 * - addresses embed thẳng vào User (đọc cùng nhau luôn)
 */

const addressSchema = new mongoose.Schema(
    {
        fullName: {type: String, required: true, trim: true},
        phone: {type: String, required: true, trim: true},
        province: {type: String, required: true, trim: true},
        district: {type: String, required: true, trim: true},
        ward: {type: String, required: true, trim: true},
        street: {type: String, required: true, trim: true},
        isDefault: {type: Boolean, default: false},
    },
    {_id: true}
);

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [50, 'Name cannot exceed 50 characters'],
    },

    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true, // → tự tạo index
      lowercase: true, // Normalize trước khi lưu
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please enter a valid email'],
    },

    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters'],
      select: false, // ← QUAN TRỌNG: Mặc định KHÔNG trả password trong query
    },

    phone: {
      type: String,
      trim: true,
      match: [/^[0-9]{10,11}$/, 'Please enter a valid phone number'],
    },

    avatar: {
      type: String,
      default: 'https://via.placeholder.com/150', // Placeholder mặc định
    },

    role: {
      type: String,
      enum: {
        values: ['buyer', 'seller', 'admin'],
        message: 'Role must be buyer, seller, or admin',
      },
      default: 'buyer',
    },

    // Embed địa chỉ vào User (không tạo collection riêng)
    // Vì địa chỉ luôn được đọc cùng với thông tin user
    addresses: [addressSchema],

    isActive: {
      type: Boolean,
      default: true,
    },

    // Refresh token lưu ở đây để so sánh khi cần revoke
    // select: false để không bao giờ leak ra ngoài
    refreshToken: {
      type: String,
      select: false,
    },

    // Thống kê nhanh — tránh phải count mỗi lần query
    totalOrders: { type: Number, default: 0 },
    totalSpent: { type: Number, default: 0 },
  },
  {
    // timestamps: true → Mongoose tự thêm createdAt và updatedAt
    timestamps: true,

    // toJSON transform: loại bỏ các field nhạy cảm khi serialize
    toJSON: {
      transform(doc, ret) {
        delete ret.__v;       // Bỏ version key của Mongoose
        delete ret.password;  // Bảo vệ 2 lần (dù đã select: false)
        delete ret.refreshToken;
        return ret;
      },
    },
  }
);

// ===== INDEXES =====
// email đã có index do unique: true ở trên
// Thêm index cho các field hay dùng trong WHERE/filter
userSchema.index({ role: 1 });
userSchema.index({ isActive: 1 });
userSchema.index({ createdAt: -1 }); // -1 = descending (mới nhất lên đầu)

// ===== MONGOOSE MIDDLEWARE (Hooks) =====

/**
 * pre('save') — Chạy TRƯỚC KHI lưu document vào DB
 * Dùng để hash password tự động, không cần làm thủ công trong Service
 *
 * Lý do dùng isModified('password'):
 * Nếu user chỉ cập nhật tên thì không cần hash lại password
 */
userSchema.pre('save', async function (next) {
  // "this" trỏ tới document đang được lưu
  if (!this.isModified('password')) return next();

  // Salt rounds = 12 là cân bằng tốt giữa security và performance
  // (10 = nhanh hơn, 14 = chậm hơn nhưng an toàn hơn)
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

// ===== INSTANCE METHODS =====

/**
 * comparePassword — So sánh password nhập vào với hash trong DB
 * Dùng trong auth service khi user login
 *
 * @param {string} candidatePassword - Mật khẩu user nhập
 * @returns {Promise<boolean>}
 */
userSchema.methods.comparePassword = async function (candidatePassword) {
  // Cần explicitly select password vì select: false
  return bcrypt.compare(candidatePassword, this.password);
};

const User = mongoose.model('User', userSchema);

module.exports = User;