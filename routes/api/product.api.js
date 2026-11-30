const router = require('express').Router();
const c = require('../../controller/shop.api.controller');

// route /api/v1/products – công khai, sản phẩm = sách đã có giá bán

// GET /api/v1/products?sort=price_asc|price_desc
router.get('/', c.listProducts);
// GET /api/v1/products/:id
router.get('/:id', c.getProduct);

module.exports = router;
