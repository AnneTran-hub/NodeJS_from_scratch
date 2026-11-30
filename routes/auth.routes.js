const router = require('express').Router();
const c = require('../controller/auth.controller');
const { requireSameOrigin } = require('../middlewares/auth');

// view register / đăng kí
router.get('/register', c.registerForm);
router.post('/register', requireSameOrigin, c.register);          // bước 1: gửi OTP
router.get('/register/verify', c.registerVerifyForm);              // bước 2: form OTP + mật khẩu
router.post('/register/verify', requireSameOrigin, c.registerVerify); // bước 3: tạo user

// login
router.get('/login', c.loginForm);
router.post('/login', requireSameOrigin, c.login);

// logout
router.post('/logout', requireSameOrigin, c.logout);

// Quên mật khẩu & Đặt lại mật khẩu bằng OTP
router.get('/forgot-password', c.forgotPasswordForm);
router.post('/forgot-password', c.sendResetOtp);
router.get('/reset-password', c.resetPasswordForm);
router.post('/reset-password', c.resetPassword);


module.exports = router;
