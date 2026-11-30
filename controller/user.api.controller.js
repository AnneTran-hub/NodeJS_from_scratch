const User = require('../models/mongoUser');
const result = require('../utils/response');

// GET /api/v1/users (chi admin)
exports.list = async (req, res) => {
    try {
        // Chi tra cac field can thiet, khong bao gio tra password
        const users = await User.find().select('name email role createdAt');
        return result.ok(res, users);
    } catch (err) {
        return result.fail(res, 500, 'Loi lay danh sach user');
    }
}
