const User = require('../models/user');

// Danh sách user: GET /user
exports.getAll = async (req, res) => {
    try {
        const list = await User.findAll();
        res.json(list);
    } catch (err) {
        console.error('Lỗi lấy danh sách user:', err.code || err.message);
        return res.status(500).json({ message: 'Lỗi lấy danh sách user' });
    }
}

// Hiển thị trang form đăng kí: GET /user/add
exports.addUserPage = (req, res) => {
    res.render('register', { title: 'Đăng kí' });
}

// Nhận dữ liệu từ form / JSON và tạo user: POST /user/add
exports.createUser = async (req, res) => {
    const { username, fullname, email } = req.body || {};

    // Kiểm tra dữ liệu bắt buộc
    if (!username || !fullname || !email) {
        return res.status(400).json({ message: 'Thiếu username, fullname hoặc email' });
    }

    try {
        const newId = await User.create(username, fullname, email);
        res.status(201).json({ message: 'Tạo user thành công', id: newId });
    } catch (err) {
        console.error('Lỗi tạo user:', err.code || err.message);
        return res.status(500).json({ message: 'Lỗi tạo user' });
    }
}

// Xoá user theo id: POST /user/:id/delete
exports.deleteUser = async (req, res) => {
    try {
        // 1. Lấy id từ URL rồi gọi model để xoá
        const deleted = await User.remove(req.params.id);

        // 2. Không có dòng nào bị xoá → id không tồn tại
        if (!deleted) {
            return res.status(404).json({ message: 'Không tìm thấy user' });
        }

        // 3. Xoá thành công
        res.json({ message: 'Xoá user thành công' });
    } catch (err) {
        console.error('Lỗi xoá user:', err.code || err.message);
        return res.status(500).json({ message: 'Lỗi xoá user' });
    }
}
