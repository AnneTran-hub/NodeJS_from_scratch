const mongoose = require('mongoose');

// Đăng ký đang chờ xác thực OTP. Chưa phải tài khoản thật:
// chỉ khi nhập đúng OTP mới tạo document trong collection users.
const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, unique: true,
    lowercase: true, trim: true },
  otpHash: { type: String, required: true },
  attempts: { type: Number, default: 0 },
  lastSentAt: { type: Date, default: Date.now },
  // TTL index: MongoDB tự xoá document sau thời điểm expiresAt
  expiresAt: { type: Date, required: true, index: { expires: 0 } }
});

module.exports = mongoose.model('PendingRegistration', schema);
