const { ttlSeconds } = require('./auth-config');
const options = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  path: '/'
};
exports.setTokenCookie = (res, token) => {
  res.cookie('token', token, {
    ...options, maxAge: ttlSeconds * 1000
  });
};
exports.clearTokenCookie = (res) => {
  res.clearCookie('token', options);
};

