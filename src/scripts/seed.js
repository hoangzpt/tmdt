/**
 * Seed script — Tạo data mẫu để test
 * Chạy: node src/scripts/seed.js
 * (CHỈ chạy trong development, KHÔNG chạy production)
 */
require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');

const User = require('../models/User.model');
const Shop = require('../models/Shop.model');
const Product = require('../models/Product.model');
const Cart = require('../models/Cart.model');

const seedData = async () => {
  await connectDB();

  // Xóa data cũ
  await Promise.all([
    User.deleteMany({}),
    Shop.deleteMany({}),
    Product.deleteMany({}),
    Cart.deleteMany({}),
  ]);
  console.log('🗑️  Cleared old data');

  // Tạo seller
  const seller = await User.create({
    name: 'Nike Official',
    email: 'seller@test.com',
    password: 'password123',
    role: 'seller',
    phone: '0901234567',
  });

  // Tạo buyer
  const buyer = await User.create({
    name: 'Nguyen Van A',
    email: 'buyer@test.com',
    password: 'password123',
    role: 'buyer',
    phone: '0912345678',
    addresses: [
      {
        fullName: 'Nguyen Van A',
        phone: '0912345678',
        province: 'Hà Nội',
        district: 'Cầu Giấy',
        ward: 'Dịch Vọng',
        street: '123 Xuân Thủy',
        isDefault: true,
      },
    ],
  });

  // Tạo shop
  const shop = await Shop.create({
    owner: seller._id,
    name: 'Nike Official Store',
    description: 'Cửa hàng chính hãng Nike Việt Nam',
  });

  // Tạo sản phẩm
  const product = await Product.create({
    shop: shop._id,
    name: 'Giày Nike Air Max 270 React',
    description: 'Giày thể thao Nike Air Max 270 React chính hãng, êm ái, bền bỉ',
    price: 3500000,
    salePrice: 2800000,
    stock: 100,
    category: 'sports',
    images: ['https://via.placeholder.com/600x600'],
    specifications: new Map([
      ['Thương hiệu', 'Nike'],
      ['Xuất xứ', 'Việt Nam'],
      ['Chất liệu', 'Mesh + Cao su'],
    ]),
  });

  // Tạo cart cho buyer
  await Cart.create({
    user: buyer._id,
    items: [
      {
        product: product._id,
        shop: shop._id,
        quantity: 2,
        priceSnapshot: {
          originalPrice: product.price,
          salePrice: product.salePrice,
        },
      },
    ],
  });

  console.log('✅ Seed data created:');
  console.log(`   Seller: ${seller.email}`);
  console.log(`   Buyer:  ${buyer.email}`);
  console.log(`   Shop:   ${shop.name} (slug: ${shop.slug})`);
  console.log(`   Product: ${product.name}`);
  console.log(`   Discount: ${product.discountPercent}%`);

  mongoose.connection.close();
};

seedData().catch((err) => {
  console.error('❌ Seed failed:', err);
  process.exit(1);
});