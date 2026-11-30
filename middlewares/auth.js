const mongoose = require('mongoose');
const User = require('../models/mongoUser');
const { verifyToken } = require('../utils/jwt');
const { clearTokenCookie } = require('../utils/cookies');
const { origin } = require('../utils/auth-config');
const result = require('../utils/response');
 
exports.loadUser = async (req, res, next) => {
  req.user = null;
  res.locals.user = null;
  res.locals.sessionSeconds = null;
  const token = req.cookies.token;
  if (!token) return next();
  let payload;
  try {
    payload = verifyToken(token);
  } catch {
    clearTokenCookie(res);
    return next();
  }
  if (!payload || typeof payload !== 'object' ||
      !mongoose.isObjectIdOrHexString(payload.id)) {
    clearTokenCookie(res);
    return next();
  }
  try {
    const user = await User.findById(payload.id).lean();
    if (!user) clearTokenCookie(res);
    req.user = user;
    res.locals.user = user;
    // Số giây còn lại của token, tính theo đồng hồ server để header đếm ngược
    if (user) {
      res.locals.sessionSeconds =
        Math.max(0, payload.exp - Math.floor(Date.now() / 1000));
    }
    return next();
  } catch (err) {
    return next(err);
  }
};
exports.requireAuth = (req, res, next) => {
  if (req.user) return next();
  const target = encodeURIComponent(req.originalUrl);
  return res.redirect('/login?next=' + target);
};
 
exports.requireRole = (...roles) => (req, res, next) => {
  if (roles.includes(req.user?.role)) return next();
  return res.status(403).render('403', {
    title: 'Không có quyền truy cập'
  });
};
 
exports.requireSameOrigin = (req, res, next) => {
  if (req.get('origin') === origin) return next();
  return res.status(403).render('error', {
    status: 403,
    title: 'Yêu cầu bị từ chối',
    message: 'Nguồn gửi biểu mẫu không hợp lệ.'
  });
};

// Dành cho API: đọc header "Authorization: Bearer <token>", user nào đăng nhập cũng qua
exports.checkToken = async (req, res, next) => {
  const auth = req.headers.authorization || '';
  const [type, token] = auth.split(' ');
  if (type !== 'Bearer' || !token) {
    return result.fail(res, 401, 'Can Bearer token');
  }

  let payload;
  try {
    payload = verifyToken(token);
  } catch (err) {
    return result.fail(res, 401, 'Token sai hoac het han');
  }
  if (!payload || typeof payload !== 'object' ||
      !mongoose.isObjectIdOrHexString(payload.id)) {
    return result.fail(res, 401, 'Token sai');
  }

  try {
    const user = await User.findById(payload.id).lean();
    if (!user) {
      return result.fail(res, 401, 'Tai khoan khong con');
    }
    req.user = user;
    return next();
  } catch (err) {
    return result.fail(res, 500, 'Loi kiem tra tai khoan');
  }
};

// Tên dùng trong bài lab tích hợp API (routes/api/integrations.api.js):
// requireBearer chính là checkToken – cần header "Authorization: Bearer <JWT>"
exports.requireBearer = (req, res, next) => exports.checkToken(req, res, next);

// Dành cho API: như checkToken nhưng chỉ cho admin đi tiếp
exports.checkAdmin = (req, res, next) => {
  exports.checkToken(req, res, () => {
    if (req.user.role !== 'admin') {
      return result.fail(res, 403, 'Chi admin duoc truy cap');
    }
    return next();
  });
};

