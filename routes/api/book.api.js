const router = require('express').Router();
const c = require('../../controller/book.api.controller');
const { checkAdmin } = require('../../middlewares/auth');

// route /api/v1/books

// GET /api/v1/books?q=node => danh sách sách, lọc theo tên nếu có q
router.get('/', c.list)
// GET /api/v1/books/count => { total }
// PHẢI đặt trước '/:id', nếu không "count" bị hiểu là một id => 400
router.get('/count', c.count)
// GET /api/v1/books/:id => lấy một sách theo _id
router.get('/:id', c.findid)
// POST /api/v1/books => tạo một sách mới (chi admin)
router.post('/', checkAdmin, c.create);
// PUT /api/v1/books/:id => cập nhật sách (chi admin)
router.put('/:id', checkAdmin, c.replace);
// DELETE /api/v1/books/:id => xóa sách (chi admin)
router.delete('/:id', checkAdmin, c.remove);

module.exports = router;
