const multer = require('multer');
const upload = require('./upload');

const receiveCover = upload.single('cover');

// Nhận ảnh bìa từ ô "cover"; lỗi upload thì hiện lại form thêm sách kèm thông báo
module.exports = (req, res, next) => {
    receiveCover(req, res, (err) => {
        if (!err) return next();

        let message;
        let status = 400;
        if (err instanceof multer.MulterError) {
            message = err.code === 'LIMIT_FILE_SIZE'
                ? 'Ảnh vượt quá 2 MB.'
                : 'Upload không hợp lệ. Chỉ gửi một ảnh bìa.';
            if (err.code === 'LIMIT_FILE_SIZE') status = 413;
        } else if (err.code === 'INVALID_IMAGE_TYPE') {
            message = err.message;
        } else {
            return next(err);
        }

        return res.status(status).render('addbook', {
            title: 'Thêm sách',
            book: req.body || {},
            error: message
        });
    });
};
