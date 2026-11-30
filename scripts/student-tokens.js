// Tạo (nếu chưa có) 2 tài khoản student-a, student-b và in JWT để dán vào
// nút Authorize của Swagger UI (/docs). Chạy: npm run tokens:students
require('dotenv').config({ quiet: true });
// Node trên máy này dùng DNS 127.0.0.1 nên không tra được địa chỉ mongodb+srv của Atlas
require('dns').setServers(['8.8.8.8', '1.1.1.1']);
const { randomBytes } = require('node:crypto');
const mongoose = require('mongoose');
const User = require('../models/mongoUser');
const { signToken } = require('../utils/jwt');
const { ttlSeconds } = require('../utils/auth-config');

const STUDENTS = [
  { key: 'student-a', name: 'Student A', email: 'student-a@example.com' },
  { key: 'student-b', name: 'Student B', email: 'student-b@example.com' }
];

(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  try {
    for (const s of STUDENTS) {
      let user = await User.findOne({ email: s.email });
      if (!user) {
        // Mật khẩu ngẫu nhiên, chỉ in 1 lần lúc tạo (dùng nếu muốn đăng nhập web)
        const password = randomBytes(9).toString('base64url');
        user = await User.create({ name: s.name, email: s.email, password, role: 'user' });
        console.log(`Đã tạo ${s.key}: ${s.email} / mật khẩu: ${password}`);
      }
      console.log(`\nJWT ${s.key} (hết hạn sau ${ttlSeconds} giây):\n${signToken(user)}`);
    }
  } finally {
    await mongoose.disconnect();
  }
})().catch((err) => {
  console.error('Không tạo được token:', err.message);
  process.exitCode = 1;
});
