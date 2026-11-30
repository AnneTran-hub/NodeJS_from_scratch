const Cart = require('../models/cart');

// Đếm tổng số cuốn trong giỏ của user đang đăng nhập để header hiện badge.
// Đặt sau loadUser. Lỗi khi đếm không được làm hỏng trang => coi như 0.
module.exports = async (req, res, next) => {
  res.locals.cartCount = 0;
  if (!req.user) return next();
  try {
    const cart = await Cart.findOne({ user: req.user._id })
      .select('items.qty').lean();
    res.locals.cartCount = (cart?.items || [])
      .reduce((sum, x) => sum + x.qty, 0);
  } catch (err) {
    console.error('Khong dem duoc gio hang:', err.name);
  }
  return next();
};
