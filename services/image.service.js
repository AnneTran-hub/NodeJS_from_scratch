const cloudinary = require('../config/cloudinary');

// Upload ảnh (buffer trong RAM từ multer) lên Cloudinary
function uploadImage(buffer) {
    return new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
            {
                folder: 'mshv/covers',
                resource_type: 'image',
                allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
                timeout: 60000
            },
            (error, result) => {
                if (error) return reject(error);
                if (!result) {
                    return reject(new Error('Thiếu kết quả upload'));
                }
                resolve(result);
            }
        );
        stream.on('error', reject);
        stream.end(buffer);
    });
}

// Xóa ảnh theo public_id; ảnh đã không còn ("not found") cũng coi là xong
function deleteImage(publicId) {
    if (!publicId) return Promise.resolve();
    return cloudinary.uploader.destroy(publicId, {
        resource_type: 'image', invalidate: true
    }).then((result) => {
        if (!['ok', 'not found'].includes(result.result)) {
            throw new Error('Chưa xóa được ảnh Cloudinary');
        }
        return result;
    });
}

module.exports = { uploadImage, deleteImage };
