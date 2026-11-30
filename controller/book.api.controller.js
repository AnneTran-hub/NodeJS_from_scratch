const mongoose = require('mongoose');
const Book = require('../models/Book');
const result = require('../utils/response');

// Các trường client được phép gửi lên khi tạo / sửa sách.
// image, imagePublicId, createdAt do server quản lý nên không nhận từ body.
const EDITABLE = ['title', 'author', 'category', 'edition', 'description', 'url'];

function pickBookFields(body = {}) {
    const data = {};
    for (const field of EDITABLE) {
        if (body[field] === undefined) continue;
        if (typeof body[field] !== 'string') return { error: field + ' phai la chuoi' };
        data[field] = body[field].trim();
    }
    return { data };
}

// Thoát ký tự đặc biệt để q được tìm như chữ thường, không bị hiểu là regex
// (ví dụ "c++" hay "(" không làm lỗi truy vấn)
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// GET /api/v1/books?q=node => sách có title chứa "node", không phân biệt hoa thường
// Bỏ q (hoặc q rỗng) => toàn bộ danh sách
exports.list = async (req, res) => {
    const { q } = req.query;
    // ?q=a&q=b sẽ thành mảng => từ chối
    if (q !== undefined && typeof q !== 'string') {
        return result.fail(res, 400, 'q phai la chuoi');
    }
    const keyword = (q || '').trim();
    if (keyword.length > 100) {
        return result.fail(res, 400, 'q toi da 100 ky tu');
    }
    const filter = keyword
        ? { title: { $regex: escapeRegex(keyword), $options: 'i' } }
        : {};
    try {
        const books = await Book.find(filter);
        return result.ok(res, books);
    } catch (err) {
        return result.fail(res, 500, 'Loi lay danh sach');
    }
}

// GET /api/v1/books/count => { "total": 12 }
exports.count = async (req, res) => {
    try {
        const total = await Book.countDocuments();
        return res.json({ total });
    } catch (err) {
        return result.fail(res, 500, 'Loi dem sach');
    }
}

// GET /api/v1/books/:id
exports.findid = async(req,res) => {
    if (!mongoose.isObjectIdOrHexString(req.params.id)) {
        return result.fail(res, 400, 'ID khong hop le');
    //return res.status(400).json({ message: 'ID khong hop le' });
    }
    try {
        const book = await Book.findById(req.params.id);
        if (!book) {
            return result.fail(res, 404, 'Khong co sach');
        //return res.status(404).json({ message: 'Khong co sach' });
        }

        return result.ok(res, book);
        //res.json(book);
    } catch (err) {
        return result.fail(res, 500, 'Loi lay sach');
    }
}

// POST /api/v1/books (chi admin)
exports.create = async (req, res) => {
    const { data, error } = pickBookFields(req.body);
    if (error) return result.fail(res, 400, error);
    if (!data.title || !data.author) {
        return result.fail(res, 400, 'Nhap title va author');
    }
    try {
        const book = await Book.create(data);
        return result.create(res, book);
    } catch (err) {
        if (err.name === 'ValidationError') {
            return result.fail(res, 400, 'Du lieu sach khong hop le', err.message);
        }
        return result.fail(res, 500, 'Loi tao sach');
    }
}

// PUT /api/v1/books/:id (chi admin) - cập nhật các trường gửi lên
exports.replace = async (req, res) => {
    if (!mongoose.isObjectIdOrHexString(req.params.id)) {
        return result.fail(res, 400, 'ID khong hop le');
    }
    const { data, error } = pickBookFields(req.body);
    if (error) return result.fail(res, 400, error);
    if (Object.keys(data).length === 0) {
        return result.fail(res, 400, 'Khong co du lieu de cap nhat');
    }
    try {
        // runValidators: kiểm tra lại required, maxlength của schema khi update
        const book = await Book.findByIdAndUpdate(
            req.params.id,
            { $set: data },
            { returnDocument: 'after', runValidators: true }
        );
        if (!book) {
            return result.fail(res, 404, 'Khong co sach');
        }
        return result.ok(res, book);
    } catch (err) {
        if (err.name === 'ValidationError') {
            return result.fail(res, 400, 'Du lieu sach khong hop le', err.message);
        }
        return result.fail(res, 500, 'Loi cap nhat sach');
    }
}

// DELETE /api/v1/books/:id (chi admin)
exports.remove = async (req, res) => {
    if (!mongoose.isObjectIdOrHexString(req.params.id)) {
        return result.fail(res, 400, 'ID khong hop le');
    }
    try {
        const book = await Book.findByIdAndDelete(req.params.id);
        if (!book) {
            return result.fail(res, 404, 'Khong co sach de xoa');
        }
        // 204 No Content: xóa thành công, không có body
        return res.status(204).end();
    } catch (err) {
        return result.fail(res, 500, 'Loi xoa sach');
    }
}
