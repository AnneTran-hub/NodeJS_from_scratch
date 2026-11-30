const mongoose = require('mongoose');


const bookSchema = new mongoose.Schema({

    title: {
        type: String, required: true, trim: true,

        maxlength: 200
    },

    author: {
        type: String, required: true, trim: true,

        maxlength: 200
    },

    // Giá bán (VND). null/thiếu = chưa có giá, không được đặt mua
    price: {
        type: Number,
        default: null,
        min: 0,
        validate: {
            validator: value => value === null || Number.isSafeInteger(value),
            message: 'Giá phải là số nguyên VND không âm.'
        }
    },

    category: { type: String, maxlength: 100 },

    edition: { type: String, maxlength: 100 },

    description: { type: String, maxlength: 5000 },

    url: { type: String, maxlength: 2048 },

    image: { type: String, default: '/images/avatar1.png' },

    imagePublicId: { type: String, default: '' },

    createdAt: { type: Date, default: Date.now }

});


module.exports = mongoose.model('Book', bookSchema);