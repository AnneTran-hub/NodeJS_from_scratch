const multer = require('multer');

const ALLOWED = ['image/jpeg', 'image/png', 'image/webp'];

// Giữ file trong RAM (memoryStorage) để chuyển thẳng lên Cloudinary, không ghi ra đĩa
const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 2 * 1024 * 1024,
        files: 1,
        fields: 6,
        fieldSize: 32 * 1024,
        parts: 7
    },
    fileFilter: (req, file, cb) => {
        if (ALLOWED.includes(file.mimetype)) {
            return cb(null, true);
        }
        const err = new Error('Chỉ nhận ảnh JPG, PNG hoặc WEBP.');
        err.code = 'INVALID_IMAGE_TYPE';
        cb(err);
    }
});

module.exports = upload;
