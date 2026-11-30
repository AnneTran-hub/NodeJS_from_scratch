// Load environment variables from .env file
// dotenv phải chạy trước mọi require dùng biến môi trường (jwt, auth-config...)
const dotenv = require('dotenv');
dotenv.config();
// Node trên máy này dùng DNS 127.0.0.1 nên không tra được địa chỉ mongodb+srv của Atlas
require('dns').setServers(['8.8.8.8', '1.1.1.1']);

const express = require('express')
const app = express()
const path = require('path');
const morgan = require('morgan');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const mongoose = require('mongoose');
const User = require('./models/mongoUser');
const { loadUser } = require('./middlewares/auth');
const result = require('./utils/response');
const { attachChat } = require('./realtime/chat');

// Cấu hình view engine là Pug
app.set('view engine' , 'pug');
app.set('views' , path.join(__dirname, 'views'));
// Nhãn/màu trạng thái đơn hàng dùng chung cho mọi view Pug
app.locals.orderStatus = require('./utils/order-status');

// Log và header bảo mật: đặt trước mọi route để áp dụng cho cả web lẫn API
app.use(morgan('combined'));
app.use(helmet({
  // Mặc định no-referrer khiến trình duyệt gửi "Origin: null" khi submit form,
  // làm requireSameOrigin chặn cả login/register hợp lệ
  referrerPolicy: { policy: 'same-origin' },
  contentSecurityPolicy: {
    directives: {
      scriptSrc: [
        "'self'",
        "https://cdn.jsdelivr.net"
      ],
      styleSrc: [
        "'self'",
        "https://cdn.jsdelivr.net"
      ],
      imgSrc: [
        "'self'",
        "data:",
        "https:"
      ]
    }
  }
}));

// Middleware để phân tích dữ liệu từ form
app.use(express.urlencoded({ extended: false, limit: '10kb' }));
// Middleware cho static files (CSS, JS, hình ảnh)
app.use(express.static(path.join(__dirname, 'public')));

// API routing: xác thực bằng Bearer token, không dùng cookie
app.use('/api/v1', express.json({ limit: '10kb' }), require('./routes/api'));

// Loi API tra JSON.
app.use('/api/v1', (err, req, res, next) => {
  result.fail(res, err.status || 500, 'Yeu cau bi loi');
});
app.use('/api/v1', (req, res) => {
  result.fail(res, 404, 'Khong co API nay');
});

// API theo đặc tả openapi.js (/api/products, /api/orders) – thử tại /docs
app.use('/api', express.json({ limit: '10kb' }), require('./routes/api/shop.api'));
app.use('/api', (err, req, res, next) => {
  // JSON sai cú pháp => 400; body quá lớn => 413
  const status = err.status === 400 || err.status === 413 ? err.status : 500;
  result.fail(res, status, status === 400 ? 'Body JSON không hợp lệ.'
    : status === 413 ? 'Body quá lớn.' : 'Lỗi xử lý.');
});
app.use('/api', (req, res) => {
  result.fail(res, 404, 'Không có API này.');
});

// parse cái cookies ra
app.use(cookieParser());
// kiểm tra xem có token trong cookies hay không
app.use(loadUser);
// số lượng sách trong giỏ cho badge trên icon giỏ hàng ở header
app.use(require('./middlewares/cartCount'));

const userRoute = require('./routes/userRoute');
app.use('/user', userRoute);

const bookRoute = require('./routes/bookRoute');
app.use('/book', bookRoute);
// giỏ hàng (cookie bookCart) và đặt hàng – cần đăng nhập web
app.use('/cart', require('./routes/cart.routes'));
app.use('/orders', require('./routes/order.routes'));

// trang quản trị: mọi đường dẫn /admin/* đều cần đăng nhập + role admin
const adminRoute = require('./routes/adminRoute');
app.use('/admin', adminRoute);

// login ; register ; logout
const auth = require('./routes/auth.routes')
app.use('/', auth);

app.get('/', (req, res) => {
    res.render('index', { title: 'Trang chủ' });
});

app.get('/about', (req, res) => {
    res.render('about', { title: 'Giới thiệu' });
});

const swaggerUi = require('swagger-ui-express');
const specification = require('./openapi');
app.get('/openapi.json', (req, res) => res.json(specification));
// Trang Swagger UI có thẻ <style> inline: chỉ riêng /docs cho phép style inline,
// script vẫn chỉ từ 'self' (swagger-ui-express phục vụ file JS cùng máy chủ)
app.use('/docs', helmet.contentSecurityPolicy({
  directives: {
    scriptSrc: ["'self'"],
    styleSrc: ["'self'", "'unsafe-inline'"],
    imgSrc: ["'self'", 'data:', 'https:']
  }
}), swaggerUi.serve, swaggerUi.setup(specification));

// Trang chat nhóm realtime (Socket.IO)
app.get('/chat', (_req, res) => {
    res.render('chat', { title: 'Chat nhóm' });
});

app.use((req, res) => {
    res.status(404).render('error', {
        status: 404, title: 'Không tìm thấy trang',
        message: 'Trang bạn yêu cầu không tồn tại.'
    });
});

// Không trả stack ra trình duyệt. Chỉ hiện err.message với lỗi 400
// do code tự tạo (err.expose, ví dụ cart.invalid); còn lại dùng thông báo chung
app.use((err, req, res, next) => {
    console.error(err.name, err.code || '', err.status || '');
    const status = [400, 409, 413].includes(err.status) ? err.status : 500;
    let message = 'Có lỗi xử lý. Vui lòng thử lại sau.';
    if (status === 413) message = 'Dữ liệu gửi quá lớn.';
    else if (status !== 500) message = err.expose && err.message
        ? err.message : 'Dữ liệu gửi lên không hợp lệ.';
    res.status(status).render('error', {
        status, title: 'Không thể xử lý yêu cầu', message
    });
});

// Chờ kết nối DB và chỉ mục unique email xong mới nhận request
async function start() {
    if (!process.env.MONGO_URI) {
        throw new Error('Thieu MONGO_URI');
    }
    await mongoose.connect(process.env.MONGO_URI);
    // Tạo xong các unique index (email, user+requestId, giỏ theo user) rồi mới nhận request
    await Promise.all([
        User.init(),
        require('./models/order').init(),
        require('./models/cart').init()
    ]);
    // Giữ lại HTTP server để Socket.IO gắn vào cùng cổng 3000
    const server = app.listen(3000, () => {
        console.log('Server is running on port 3000');
    });
    attachChat(server);
}
start().catch((err) => {
    console.error('Khoi dong that bai:', err.name, err.code || '', err.message);
    process.exit(1);
});
