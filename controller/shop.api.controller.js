// API theo đặc tả openapi.js: /api/products, /api/orders, /api/orders/{id}
// Sản phẩm = sách đã có giá bán (Book.price là số nguyên >= 0).
const mongoose = require('mongoose');
const { createHash } = require('node:crypto');
const Book = require('../models/Book');
const Order = require('../models/order');
const result = require('../utils/response');

const validPrice = (p) => Number.isSafeInteger(p) && p >= 0;
const isId = (v) => typeof v === 'string' && /^[a-fA-F0-9]{24}$/.test(v);

// Document Order trong DB -> dạng Order của đặc tả (owner, items[].productId)
function toOrder(o) {
  return {
    _id: String(o._id),
    owner: String(o.user),
    requestId: o.requestId,
    address: o.address,
    items: o.items.map(x => ({
      productId: String(x.book), title: x.title,
      unitPrice: x.unitPrice, qty: x.qty
    })),
    total: o.total,
    status: o.status,
    createdAt: o.createdAt,
    updatedAt: o.updatedAt
  };
}

const toProduct = (b) => ({ _id: String(b._id), title: b.title, price: b.price });

// sort hợp lệ => thứ tự MongoDB; thêm _id để 2 sách cùng giá có thứ tự ổn định
const SORTS = {
  price_asc: { price: 1, _id: 1 },
  price_desc: { price: -1, _id: 1 }
};

// GET /api/products, /api/v1/products?sort=price_asc|price_desc
// Công khai, chỉ sách có giá hợp lệ. Không có sort => xếp theo tên.
exports.listProducts = async (req, res) => {
  const { sort } = req.query;
  if (sort !== undefined && !Object.hasOwn(SORTS, sort)) {
    return result.fail(res, 400, 'sort chỉ nhận price_asc hoặc price_desc.');
  }
  try {
    const books = await Book.find({ price: { $type: 'number', $gte: 0 } })
      .select('title price').sort(SORTS[sort] || { title: 1 }).lean();
    const data = books.filter(b => validPrice(b.price)).map(toProduct);
    return result.ok(res, data);
  } catch (err) {
    return result.fail(res, 500, 'Lỗi xử lý hoặc kết nối database.');
  }
};

// GET /api/v1/products/:id – 400 ID sai định dạng, 404 không có hoặc chưa có giá
exports.getProduct = async (req, res) => {
  if (!isId(req.params.id)) return result.fail(res, 400, 'ID sản phẩm sai định dạng.');
  try {
    const book = await Book.findById(req.params.id).select('title price').lean();
    if (!book || !validPrice(book.price)) {
      return result.fail(res, 404, 'Không tìm thấy sản phẩm.');
    }
    return result.ok(res, toProduct(book));
  } catch (err) {
    return result.fail(res, 500, 'Lỗi xử lý hoặc kết nối database.');
  }
};

// GET /api/orders – 20 đơn gần nhất của người đang đăng nhập
exports.listOrders = async (req, res) => {
  try {
    const orders = await Order.find({ user: req.user._id })
      .sort({ createdAt: -1 }).limit(20).lean();
    return res.json({ data: orders.map(toOrder) });
  } catch (err) {
    return result.fail(res, 500, 'Lỗi xử lý.');
  }
};

// GET /api/orders/:id – tìm theo cả _id và chủ đơn.
// Đơn của người khác trả 404 (không phải 403) để không lộ việc đơn đó tồn tại.
exports.getOrder = async (req, res) => {
  if (!isId(req.params.id)) return result.fail(res, 400, 'ID đơn hàng sai định dạng.');
  try {
    const order = await Order.findOne({ _id: req.params.id, user: req.user._id }).lean();
    if (!order) return result.fail(res, 404, 'Không tìm thấy đơn hàng.');
    return res.json({ data: toOrder(order) });
  } catch (err) {
    return result.fail(res, 500, 'Lỗi xử lý.');
  }
};

// Kiểm tra body và gộp productId trùng thành một dòng (cộng dồn qty).
// Trả { error } hoặc { requestId, address, rows } với rows sắp xếp theo bookId.
function readOrderBody(body) {
  const { requestId, address, items } = body || {};
  if (typeof requestId !== 'string' || !/^[A-Za-z0-9_-]{16,80}$/.test(requestId))
    return { error: 'requestId gồm 16-80 ký tự chữ, số, gạch ngang hoặc gạch dưới.' };
  if (typeof address !== 'string' || address.trim().length < 5 || address.trim().length > 300)
    return { error: 'Địa chỉ từ 5 đến 300 ký tự (sau khi bỏ khoảng trắng hai đầu).' };
  if (!Array.isArray(items) || items.length < 1 || items.length > 20)
    return { error: 'items phải có từ 1 đến 20 dòng.' };

  const qtyById = new Map();
  for (const item of items) {
    if (!item || !isId(item.productId) ||
        !Number.isSafeInteger(item.qty) || item.qty < 1 || item.qty > 10) {
      return { error: 'Mỗi dòng cần productId hợp lệ và qty là số nguyên 1-10.' };
    }
    const id = item.productId.toLowerCase();
    qtyById.set(id, (qtyById.get(id) || 0) + item.qty);
  }
  const rows = [...qtyById].map(([bookId, qty]) => ({ bookId, qty }))
    .sort((a, b) => a.bookId.localeCompare(b.bookId));
  if (rows.some(r => r.qty > 10))
    return { error: 'Tổng số lượng của một sản phẩm sau khi gộp tối đa 10.' };
  return { requestId, address: address.trim(), rows };
}

// POST /api/orders – đặt hàng với khóa chống gửi lặp (requestId)
// 201: đơn mới; 200 + replayed=true: gửi lại đúng nội dung; 409: cùng khóa khác nội dung
exports.createOrder = async (req, res) => {
  const input = readOrderBody(req.body);
  if (input.error) return result.fail(res, 400, input.error);
  const { requestId, address, rows } = input;
  // Cùng định dạng dấu vân tay với form web (routes/order.routes.js)
  const fingerprint = createHash('sha256')
    .update(JSON.stringify({ rows, address })).digest('hex');
  const filter = { user: req.user._id, requestId };

  const finish = (order, created) => {
    if (order.fingerprint !== fingerprint)
      return result.fail(res, 409, 'requestId đã dùng cho nội dung khác.');
    return res.status(created ? 201 : 200)
      .json({ data: toOrder(order), replayed: !created });
  };

  try {
    const existing = await Order.findOne(filter).lean();
    if (existing) return finish(existing, false);

    // Giá luôn đọc từ MongoDB, client không gửi giá
    const books = await Book.find({ _id: { $in: rows.map(r => r.bookId) } }).lean();
    const byId = new Map(books.map(b => [String(b._id), b]));
    const items = [];
    for (const r of rows) {
      const book = byId.get(r.bookId);
      if (!book || !validPrice(book.price))
        return result.fail(res, 400, 'Có sản phẩm không tồn tại hoặc chưa có giá bán.');
      items.push({ book: book._id, title: book.title, unitPrice: book.price, qty: r.qty });
    }
    const total = items.reduce((s, x) => s + x.unitPrice * x.qty, 0);
    if (!Number.isSafeInteger(total)) return result.fail(res, 400, 'Tổng tiền không hợp lệ.');

    try {
      const order = await Order.create({ ...filter, fingerprint, address, items, total });
      return finish(order.toObject(), true);
    } catch (err) {
      // Hai request đồng thời cùng requestId: unique index chặn bản thứ hai
      if (err.code !== 11000) throw err;
      const order = await Order.findOne(filter).lean();
      if (!order) throw err;
      return finish(order, false);
    }
  } catch (err) {
    return result.fail(res, 500, 'Lỗi xử lý.');
  }
};

module.exports.readOrderBody = readOrderBody;
