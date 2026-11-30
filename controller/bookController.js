const mongoose = require('mongoose');
const Book = require('../models/Book');
// MỤC 6: Dùng service đã tạo ở mục 5 để upload và dọn ảnh.
const { uploadImage, deleteImage } = require('../services/image.service');

// Chỉ lấy sáu ô chữ của form. URL và mã ảnh do server tự gán sau upload.
function readBookFields(body = {}) {
    const fields = ['title', 'author', 'category', 'edition', 'description', 'url'];
    const data = {};

    for (const field of fields) {
        // Chỉ nhận chuỗi; thiếu ô hoặc gửi sai kiểu thì dùng chuỗi rỗng.
        data[field] = typeof body[field] === 'string' ? body[field].trim() : '';
    }
    return data;
}

// Nếu đã upload nhưng lưu sách thất bại, xóa ảnh mới để tránh ảnh thừa.
async function cleanupUploaded(uploaded) {
    if (!uploaded) return;

    try {
        await deleteImage(uploaded.public_id);
    } catch (error) {
        // Giữ mã ảnh trong log để có thể xóa thủ công khi cần.
        console.error('Cần dọn ảnh thủ công:', uploaded.public_id, error.message);
    }
}

exports.getAllBooks = async (req, res) => {
    try {
        const books = await Book.find();
        res.json(books);
    } catch (err) {
        res.status(500).json({ message: 'Lỗi lấy danh sách sách' });
    }
}

// book/getById/:id
exports.getBookById = async (req, res) => {
    if (!mongoose.isObjectIdOrHexString(req.params.id)) {
        return res.status(400).json({ message: 'ID không hợp lệ' });
    }
    try {
        const book = await Book.findById(req.params.id);
        if (!book) {
            return res.status(404).json({ message: 'Không tìm thấy sách' });
        }
        res.json(book);
    } catch (err) {
        res.status(500).json({ message: 'Lỗi lấy thông tin sách' });
    }
}

// Trang lỗi dùng chung cho các trang sách; không đưa err.message ra trình duyệt
function renderError(res, status, title, message) {
    return res.status(status).render('error', { status, title, message });
}

// bookPage -get localhost:3000/book
exports.getBookPage = async (req, res) => {
    try {
        const books = await Book.find();
        res.render('books', { books, title: 'Tủ sách' });
    } catch (err) {
        console.error('Lỗi tải danh sách sách:', err.message);
        renderError(res, 500, 'Lỗi tải danh sách', 'Chưa tải được danh sách sách. Vui lòng thử lại sau.');
    }
}

exports.getBookDetailPage = async (req, res) => {
    // ID sai định dạng (vd /book/abc) thì báo 404 luôn, không truy vấn DB
    if (!mongoose.isObjectIdOrHexString(req.params.id)) {
        return renderError(res, 404, 'Không tìm thấy sách', 'Mã sách không hợp lệ.');
    }
    try {
        const book = await Book.findById(req.params.id);
        if (!book) {
            return renderError(res, 404, 'Không tìm thấy sách', 'Cuốn sách bạn yêu cầu không tồn tại.');
        }
        res.render('book-detail', { book, title: book.title });
    } catch (err) {
        console.error('Lỗi tải chi tiết sách:', err.message);
        renderError(res, 500, 'Lỗi máy chủ', 'Chưa tải được thông tin sách. Vui lòng thử lại sau.');
    }
}

// MỤC 6: GET /book/add mở form trống để người dùng nhập sách mới.
exports.AddBookPage = (req, res) => {
    res.render('addbook', {
        title: 'Thêm sách',
        book: {},
        error: ''
    });
}

// MỤC 7: POST /book/add -> kiểm tra -> upload ảnh -> lưu sách -> chuyển trang.
exports.AddBook = async (req, res) => {
    const data = readBookFields(req.body);
    // Kiểm tra trước khi upload để không gửi ảnh cho một form còn thiếu dữ liệu.
    if (!data.title || !data.author) {
        return res.status(400).render('addbook', {
            title: 'Thêm sách',
            book: data,
            error: 'Vui lòng nhập tên sách và tác giả.'
        });
    }

    let uploaded; // Giữ kết quả upload để biết mã ảnh cần dọn khi có lỗi.
    let stage = 'upload'; // Đánh dấu đang upload hay lưu database để báo đúng lỗi.
    let newBook; // Giữ sách đã lưu để lấy _id khi chuyển trang.

    try {
        // Có ảnh: upload trước, rồi lấy đường dẫn HTTPS và mã ảnh.
        if (req.file) {
            // await đợi upload xong rồi mới thực hiện các dòng tiếp theo.
            uploaded = await uploadImage(req.file.buffer);
            data.image = uploaded.secure_url;
            data.imagePublicId = uploaded.public_id;
        }

        // Không chọn ảnh thì schema tự dùng ảnh mặc định.
        stage = 'database';
        //ghi dữ liệu vào mongoDB
        newBook = await Book.create(data);
    } catch (err) {
        // Ảnh có thể đã lên Cloudinary dù MongoDB chưa lưu được sách.
        await cleanupUploaded(uploaded);

        // ValidationError là lỗi dữ liệu không đúng schema (ví dụ tên quá dài).
        // 400: dữ liệu sai; 502: upload thất bại; 500: lỗi lưu sách khác.
        const validation = err.name === 'ValidationError';
        const status = validation ? 400 : (stage === 'upload' ? 502 : 500);
        const message = validation
            ? 'Thông tin chưa hợp lệ. Kiểm tra độ dài các ô.'
            : (stage === 'upload'
                ? 'Không tải được ảnh. Kiểm tra ảnh hoặc thử lại.'
                : 'Chưa lưu được sách. Vui lòng thử lại.');

        console.error('Thêm sách thất bại:', err.message);
        // Chỉ hiện lại ô chữ, không dùng URL ảnh vừa được dọn.
        return res.status(status).render('addbook', {
            title: 'Thêm sách',
            book: readBookFields(req.body),
            error: message
        });
    }

    // 303 chuyển sang GET trang chi tiết, tránh gửi lại POST khi tải lại trang.
    return res.redirect(303, '/book/' + newBook._id);
}
