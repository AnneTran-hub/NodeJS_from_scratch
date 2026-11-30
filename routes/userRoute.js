const express = require('express');
const router = express.Router();
const userController = require('../controller/userController')

// danh sách user (MySQL): GET localhost:3000/user
router.get('/', userController.getAll)
// trang form thêm user: GET localhost:3000/user/add
router.get('/add', userController.addUserPage)
// tạo user mới: POST localhost:3000/user/add
router.post('/add', userController.createUser)
// xoá user theo id: POST localhost:3000/user/5/delete
router.post('/:id/delete', userController.deleteUser)

module.exports = router;