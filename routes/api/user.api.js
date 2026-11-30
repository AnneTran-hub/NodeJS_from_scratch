const router = require('express').Router();
const { checkAdmin } = require('../../middlewares/auth');
const c = require('../../controller/user.api.controller');

// route api/v1/users
// GET /api/v1/users => danh sach user (chi admin)
router.get('/', checkAdmin, c.list);

module.exports = router;
