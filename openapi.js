const ref = name => ({ $ref: '#/components/schemas/' + name });
const json = schema => ({ 'application/json': { schema } });
const result = name => ({
  type: 'object', required: ['data'], properties: { data: ref(name) }
});
const error = description => ({
  description, content: json(ref('Error'))
});
const protectedApi = [{ bearerAuth: [] }];
module.exports = {
  openapi: '3.0.3',
  info: {
    title: 'Nhà sách thực hành API', version: '1.0.0',
    description: 'Giá VND do server tính. Đơn hàng thuộc người dùng đăng nhập.'
  },
  servers: [{ url: '/', description: 'Cùng máy chủ với Swagger UI' }],
  tags: [{ name: 'Books' }, { name: 'Products' }, { name: 'Orders' }],
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }
    },
    parameters: {
      ProductSort: {
        name: 'sort', in: 'query', required: false,
        description: 'price_asc: giá tăng dần; price_desc: giá giảm dần. ' +
          'Bỏ trống thì xếp theo tên. Giá trị khác trả 400.',
        schema: { type: 'string', enum: ['price_asc', 'price_desc'] }
      },
      ObjectIdPath: {
        name: 'id', in: 'path', required: true,
        description: 'MongoDB ObjectId gồm 24 ký tự hex',
        schema: { type: 'string', pattern: '^[a-fA-F0-9]{24}$',
          example: '6accd83a2d853ac47316b328' }
      }
    },
    schemas: {
      Book: {
        type: 'object', required: ['_id', 'title', 'author'],
        properties: {
          _id: { type: 'string', pattern: '^[a-fA-F0-9]{24}$' },
          title: { type: 'string', example: 'Eloquent JavaScript' },
          author: { type: 'string', example: 'Marijn Haverbeke' },
          category: { type: 'string' },
          edition: { type: 'string' },
          description: { type: 'string' },
          url: { type: 'string' },
          image: { type: 'string' },
          price: { type: 'integer', minimum: 0, nullable: true,
            description: 'null hoặc không có = chưa có giá bán' },
          createdAt: { type: 'string', format: 'date-time' }
        }
      },
      Error: {
        type: 'object', required: ['message'],
        properties: { message: { type: 'string', example: 'Cần token hợp lệ.' } }
      },
      Product: {
        type: 'object', required: ['_id', 'title', 'price'],
        properties: {
          _id: { type: 'string', pattern: '^[a-fA-F0-9]{24}$' },
          title: { type: 'string', example: 'Lập trình Node.js' },
          price: { type: 'integer', minimum: 0, example: 120000 }
        }
      },
      OrderItemInput: {
        type: 'object', required: ['productId', 'qty'],
        description: 'Không gửi giá: server đọc price từ MongoDB. ' +
          'Các dòng trùng productId (không phân biệt hoa thường) được gộp ' +
          'thành một dòng, qty cộng dồn; tổng qty sau khi gộp vượt 10 thì trả 400. ' +
          'Giới hạn 20 dòng tính trên mảng gửi lên, trước khi gộp.',
        properties: {
          productId: { type: 'string', pattern: '^[a-fA-F0-9]{24}$' },
          qty: { type: 'integer', minimum: 1, maximum: 10 }
        }
      },
      OrderInput: {
        type: 'object', required: ['requestId', 'address', 'items'],
        properties: {
          requestId: {
type: 'string', minLength: 16, maxLength: 80,
            pattern: '^[A-Za-z0-9_-]{16,80}$',
            description: 'Giữ nguyên khi thử lại cùng yêu cầu.'
          },
          address: { type: 'string', minLength: 5, maxLength: 300,
            description: 'Địa chỉ nhận hàng. Server bỏ khoảng trắng hai đầu ' +
              'rồi mới kiểm tra độ dài 5-300 và lưu bản đã bỏ khoảng trắng. ' +
              'Địa chỉ là một phần của nội dung đơn: cùng requestId mà khác ' +
              'địa chỉ sẽ nhận 409.',
            example: '123 Nguyễn Văn Cừ, TP.HCM' },
          items: { type: 'array', minItems: 1, maxItems: 20,
            items: ref('OrderItemInput') }
        }
      },
      OrderItem: {
        type: 'object', required: ['productId', 'title', 'unitPrice', 'qty'],
        properties: {
          productId: { type: 'string' }, title: { type: 'string' },
          unitPrice: { type: 'integer', minimum: 0 },
          qty: { type: 'integer', minimum: 1, maximum: 10 }
        }
      },
      Order: {
        type: 'object', required: ['_id', 'owner', 'items', 'total', 'status'],
        properties: {
          _id: { type: 'string' }, owner: { type: 'string' },
          requestId: { type: 'string' }, address: { type: 'string' },
          items: { type: 'array', items: ref('OrderItem') },
          total: { type: 'integer', minimum: 0 },
          status: { type: 'string',
            enum: ['pending', 'confirmed', 'shipping', 'completed', 'cancelled'],
            description: 'Đơn mới luôn là pending. Người mua có thể hủy trên web; ' +
              'admin chuyển pending → confirmed → shipping → completed.' },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' }
        }
      },
      OrderResult: {
        type: 'object', required: ['data', 'replayed'],
        properties: { data: ref('Order'), replayed: { type: 'boolean' } }
      }
    }
  },
  paths: {
    '/api/v1/books': {
      get: {
        tags: ['Books'], summary: 'Danh sách sách, tìm theo tên', security: [],
        parameters: [{
          name: 'q', in: 'query', required: false,
          description: 'Từ khóa có trong tên sách, không phân biệt hoa thường ' +
            '(ví dụ node). Bỏ trống thì trả toàn bộ danh sách.',
          schema: { type: 'string', maxLength: 100, example: 'node' }
        }],
        responses: {
          200: { description: 'Các sách khớp từ khóa (mảng rỗng nếu không có)',
            content: json({
              type: 'object', required: ['data'], properties: {
                data: { type: 'array', items: ref('Book') }
              }
            }) },
          400: error('q không phải chuỗi hoặc dài quá 100 ký tự'),
          500: error('Lỗi xử lý hoặc kết nối database')
        }
      }
    },
    '/api/v1/books/count': {
      get: {
        tags: ['Books'], summary: 'Đếm tổng số sách', security: [],
        responses: {
          200: { description: 'Tổng số sách trong MongoDB', content: json({
            type: 'object', required: ['total'], properties: {
              total: { type: 'integer', minimum: 0, example: 12 }
            }
          }) },
          500: error('Lỗi xử lý hoặc kết nối database')
        }
      }
    },
    '/api/v1/products': {
      get: {
        tags: ['Products'], summary: 'Danh sách sản phẩm (có sắp xếp theo giá)',
        security: [],
        parameters: [{ $ref: '#/components/parameters/ProductSort' }],
        responses: {
          200: { description: 'Các sản phẩm có giá bán', content: json({
            type: 'object', required: ['data'], properties: {
              data: { type: 'array', items: ref('Product') }
            }
          }) },
          400: error('sort khác price_asc và price_desc'),
          500: error('Lỗi xử lý hoặc kết nối database')
        }
      }
    },
    '/api/v1/products/{id}': {
      get: {
        tags: ['Products'], summary: 'Chi tiết sản phẩm', security: [],
        parameters: [{ $ref: '#/components/parameters/ObjectIdPath' }],
        responses: {
          200: { description: 'Sản phẩm có giá bán', content: json(result('Product')) },
          400: error('ID sai định dạng'),
          404: error('Không có sách này hoặc sách chưa có giá bán'),
          500: error('Lỗi xử lý hoặc kết nối database')
        }
      }
    },
    '/api/products': {
      get: {
        tags: ['Products'], summary: 'Danh sách sản phẩm', security: [],
        parameters: [{ $ref: '#/components/parameters/ProductSort' }],
        responses: {
          200: { description: 'Các sản phẩm hiện có', content: json({
            type: 'object', required: ['data'], properties: {
              data: { type: 'array', items: ref('Product') }
            }
          }) },
          400: error('sort khác price_asc và price_desc'),
          500: error('Lỗi xử lý hoặc kết nối database')
        }
      }
    },
    '/api/orders': {
      get: {
        tags: ['Orders'], summary: '20 đơn gần nhất của người đăng nhập',
        security: protectedApi,
        responses: {
          200: { description: 'Danh sách đơn', content: json({
            type: 'object', required: ['data'], properties: {
              data: { type: 'array', items: ref('Order') }
            }
          }) },
          401: error('Token thiếu, sai hoặc hết hạn'),
          500: error('Lỗi xử lý')
        }
      },
      post: {
        tags: ['Orders'], summary: 'Đặt hàng với khóa chống gửi lặp',
        security: protectedApi,
        requestBody: {
          required: true, content: { 'application/json': {
            schema: ref('OrderInput'), example: {
              requestId: 'checkout-swagger-0001',
              address: '123 Nguyễn Văn Cừ, TP.HCM',
              items: [{ productId: '507f1f77bcf86cd799439011', qty: 2 }]
            }
          } }
        },
        responses: {
          201: { description: 'Đã tạo đơn mới, replayed=false',
            content: json(ref('OrderResult')) },
          200: { description: 'Đơn đã tạo trước đó, replayed=true',
            content: json(ref('OrderResult')) },
          400: error('Body sai, qty sau khi gộp vượt 10, hoặc sản phẩm không tồn tại/chưa có giá'),
          401: error('Token không hợp lệ'),
          409: error('requestId đã dùng cho nội dung khác'),
          500: error('Lỗi xử lý')
        }
      }
    },
    '/api/orders/{id}': {
      get: {
        tags: ['Orders'], summary: 'Chi tiết đơn của mình',
        security: protectedApi,
        parameters: [{ name: 'id', in: 'path', required: true,
          schema: { type: 'string', pattern: '^[a-fA-F0-9]{24}$' } }],
        responses: {
          200: { description: 'Chi tiết đơn', content: json(result('Order')) },
          400: error('ID sai định dạng'),
          401: error('Token không hợp lệ'),
          404: error('Không tìm thấy hoặc đơn không thuộc người đăng nhập'),
          500: error('Lỗi xử lý')
        }
      }
    }
  }
};
