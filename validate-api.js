const SwaggerParser = require('@apidevtools/swagger-parser');

// Kiểm tra cấu trúc, kiểu và $ref của đặc tả. KHÔNG gọi API thật,
// không chứng minh response server khớp tài liệu, không kiểm tra quyền.
SwaggerParser.validate(require('./openapi'))
  .then(() => console.log('OpenAPI hợp lệ về cấu trúc và tham chiếu.'))
  .catch(err => { console.error(err.message); process.exitCode = 1; });
