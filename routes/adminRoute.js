const router = require('express').Router();
const mongoose = require('mongoose');
const { requireAuth, requireRole, requireSameOrigin } =
  require('../middlewares/auth');
const Book = require('../models/Book');
const User = require('../models/mongoUser');
const Order = require('../models/order');
const orderStatus = require('../utils/order-status');

// Áp dụng cho TOÀN BỘ các trang bắt đầu bằng /admin: phải đăng nhập và là admin
router.use(requireAuth, requireRole('admin'));

// GET /admin: số liệu thật từ DB
router.get('/', async (req, res, next) => {
  try {
    const [booksCount, usersCount, books] = await Promise.all([
      Book.countDocuments(),
      User.countDocuments(),
      Book.find().sort({ createdAt: -1 }).limit(10).lean()
    ]);
    res.render('admin/index', {
      title: 'Trang quản trị',
      stats: { books: booksCount, users: usersCount },
      books
    });
  } catch (err) {
    next(err);
  }
});

// GET /admin/users: danh sách người dùng, không lấy password
router.get('/users', async (req, res, next) => {
  try {
    const users = await User.find().sort({ createdAt: -1 }).lean();
    res.render('admin/users', { title: 'Quản lý người dùng', users });
  } catch (err) {
    next(err);
  }
});

// ===== Quản trị đơn hàng =====

const orderNotFound = (res) => res.status(404).render('error', {
  status: 404, title: 'Không tìm thấy đơn hàng',
  message: 'Đơn hàng không tồn tại.'
});

// GET /admin/orders?status=pending – danh sách đơn, lọc theo trạng thái
router.get('/orders', async (req, res) => {
  const status = orderStatus.STATUSES.includes(req.query.status)
    ? req.query.status : '';
  const filter = status ? { status } : {};
  const [orders, counts] = await Promise.all([
    Order.find(filter).select('-fingerprint -items')
      .populate('user', 'name email')
      .sort({ createdAt: -1 }).limit(100).lean(),
    Order.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }])
  ]);
  const countBy = Object.fromEntries(counts.map(x => [x._id, x.n]));
  res.render('admin/orders', { title: 'Quản lý đơn hàng', orders, status,
    countBy, totalCount: counts.reduce((s, x) => s + x.n, 0) });
});

// GET /admin/orders/:id – chi tiết đơn + các nút chuyển trạng thái hợp lệ
router.get('/orders/:id', async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) return orderNotFound(res);
  const order = await Order.findById(req.params.id).select('-fingerprint')
    .populate('user', 'name email').lean();
  if (!order) return orderNotFound(res);
  res.render('admin/order-detail', { title: 'Chi tiết đơn hàng', order,
    nextStatuses: orderStatus.nextOf(order.status) });
});

// POST /admin/orders/:id/status – đổi trạng thái theo luồng cho phép.
// Trạng thái hiện tại được kiểm tra trên server, không tin dữ liệu form.
router.post('/orders/:id/status', requireSameOrigin, async (req, res) => {
  const id = req.params.id;
  const target = req.body.status;
  if (!mongoose.isObjectIdOrHexString(id)) return orderNotFound(res);
  if (!orderStatus.STATUSES.includes(target)) {
    const err = new Error('Trạng thái không hợp lệ.');
    err.status = 400; err.expose = true; throw err;
  }
  const order = await Order.findById(id).select('status').lean();
  if (!order) return orderNotFound(res);

  // Gửi lại cùng yêu cầu (đã ở đúng trạng thái đích) => không báo lỗi
  if (order.status === target) return res.redirect(303, '/admin/orders/' + id);

  if (!orderStatus.canMove(order.status, target)) {
    return res.status(409).render('error', { status: 409,
      title: 'Không thể đổi trạng thái',
      message: `Không thể chuyển đơn từ "${orderStatus.label(order.status)}" ` +
        `sang "${orderStatus.label(target)}".` });
  }

  const set = { status: target };
  if (target === 'cancelled') {
    set.cancelledAt = new Date();
    set.cancelledBy = 'admin';
  }
  // Điều kiện status = trạng thái vừa đọc: nếu người mua vừa hủy
  // hoặc admin khác vừa đổi thì không ghi đè.
  const updated = await Order.findOneAndUpdate(
    { _id: id, status: order.status }, { $set: set }, { returnDocument: 'after' }
  );
  if (!updated) {
    return res.status(409).render('error', { status: 409,
      title: 'Đơn hàng vừa thay đổi',
      message: 'Trạng thái đơn vừa được cập nhật ở nơi khác. Mở lại đơn để kiểm tra.' });
  }
  return res.redirect(303, '/admin/orders/' + id);
});

module.exports = router;
