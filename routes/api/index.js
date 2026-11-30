const router = require('express').Router();
const c = require('../../controller/auth.api.controller');

// route /api/v1/books
router.use('/books', require('./book.api.js'))

// route /api/v1/products
router.use('/products', require('./product.api.js'))

// route /api/v1/users
router.use('/users', require('./user.api.js'))

// route /api/v1/orders
router.use('/orders', require('./order.api.js'))

// POST /api/v1/login => trả accessToken (JWT) trong JSON
router.post('/login', c.login);

// route /api/v1/provinces, /weather, /forecast
router.use('/', require('./integrations.api.js'))

module.exports = router;
