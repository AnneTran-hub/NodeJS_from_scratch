const router = require('express').Router();
const c = require('../../controller/shop.api.controller');
const { checkToken } = require('../../middlewares/auth');

// Gắn tại /api trong app.js. Đặc tả: openapi.js, xem tại /docs

// Công khai
router.get('/products', c.listProducts);

// Cần Bearer JWT. Khai báo security trong openapi.js KHÔNG tự bảo vệ route:
// chính checkToken ở đây mới chặn request thiếu hoặc sai token.
router.get('/orders', checkToken, c.listOrders);
router.post('/orders', checkToken, c.createOrder);
router.get('/orders/:id', checkToken, c.getOrder);

module.exports = router;
