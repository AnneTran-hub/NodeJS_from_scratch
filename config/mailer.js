const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.MAIL_USER,
    pass: process.env.MAIL_PASS
  }
});

const FROM = () => process.env.MAIL_FROM || process.env.MAIL_USER;

// Dữ liệu người dùng (tên, địa chỉ...) phải escape trước khi chèn vào HTML email
const escapeHtml = (v) => String(v).replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[c]));

const vnd = (n) => new Intl.NumberFormat('vi-VN').format(n) + ' ₫';

function otpHtml(heading, intro, otp) {
  return `
    <div style="font-family: Arial, sans-serif; line-height: 1.6; max-width: 480px;">
      <h2 style="color: #1e3a5f; margin-bottom: 8px;">${heading}</h2>
      <p>${intro}</p>
      <p>Mã OTP của bạn là:</p>
      <div style="font-size: 28px; font-weight: bold; letter-spacing: 6px;
                  color: #1d4ed8; padding: 12px 16px; background: #eff6ff;
                  border-radius: 8px; display: inline-block;">
        ${otp}
      </div>
      <p style="margin-top: 12px; color: #4b5563;">
        Mã có hiệu lực trong <strong>5 phút</strong>. Không chia sẻ mã này cho bất kỳ ai.
      </p>
    </div>
  `;
}

// OTP quên mật khẩu (giữ nguyên tên hàm cũ)
async function sendOtpEmail(toEmail, otp) {
  return transporter.sendMail({
    from: FROM(),
    to: toEmail,
    subject: '[LinhKien.vn] Mã OTP khôi phục mật khẩu',
    html: otpHtml('Khôi phục mật khẩu',
      'Bạn vừa yêu cầu đặt lại mật khẩu tài khoản <strong>LinhKien.vn</strong>.', otp)
  });
}

// OTP xác thực email khi đăng ký mới
async function sendRegisterOtpEmail(toEmail, name, otp) {
  return transporter.sendMail({
    from: FROM(),
    to: toEmail,
    subject: '[LinhKien.vn] Mã OTP xác thực đăng ký',
    html: otpHtml('Xác thực đăng ký',
      `Xin chào <strong>${escapeHtml(name)}</strong>, cảm ơn bạn đã đăng ký tài khoản <strong>LinhKien.vn</strong>.`,
      otp)
  });
}

// Email xác nhận đã đặt đơn hàng
async function sendOrderConfirmationEmail(toEmail, order) {
  const rows = order.items.map((it) => `
      <tr>
        <td style="padding: 6px 8px; border-bottom: 1px solid #e5e7eb;">${escapeHtml(it.name)}</td>
        <td style="padding: 6px 8px; border-bottom: 1px solid #e5e7eb; text-align: center;">${it.quantity}</td>
        <td style="padding: 6px 8px; border-bottom: 1px solid #e5e7eb; text-align: right;">${vnd(it.price)}</td>
        <td style="padding: 6px 8px; border-bottom: 1px solid #e5e7eb; text-align: right;">${vnd(it.lineTotal)}</td>
      </tr>`).join('');

  const html = `
    <div style="font-family: Arial, sans-serif; line-height: 1.6; max-width: 600px;">
      <h2 style="color: #1e3a5f; margin-bottom: 4px;">Xác nhận đặt hàng thành công</h2>
      <p>Xin chào <strong>${escapeHtml(order.customer.name)}</strong>,</p>
      <p>LinhKien.vn đã nhận được đơn hàng <strong>${order.code}</strong>
         lúc ${new Date(order.createdAt).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}.</p>

      <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
        <thead>
          <tr style="background: #eff6ff;">
            <th style="padding: 6px 8px; text-align: left;">Sản phẩm / dịch vụ</th>
            <th style="padding: 6px 8px;">SL</th>
            <th style="padding: 6px 8px; text-align: right;">Đơn giá</th>
            <th style="padding: 6px 8px; text-align: right;">Thành tiền</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
        <tfoot>
          <tr><td colspan="3" style="padding: 6px 8px; text-align: right;">Tạm tính</td>
              <td style="padding: 6px 8px; text-align: right;">${vnd(order.subtotal)}</td></tr>
          <tr><td colspan="3" style="padding: 6px 8px; text-align: right;">Phí vận chuyển</td>
              <td style="padding: 6px 8px; text-align: right;">${vnd(order.service.shippingFee)}</td></tr>
          <tr><td colspan="3" style="padding: 6px 8px; text-align: right;"><strong>Tổng cộng</strong></td>
              <td style="padding: 6px 8px; text-align: right; color: #1d4ed8;"><strong>${vnd(order.total)}</strong></td></tr>
        </tfoot>
      </table>

      <h3 style="color: #1e3a5f; margin-bottom: 4px;">Thông tin dịch vụ</h3>
      <ul style="padding-left: 18px; margin-top: 0;">
        <li>Vận chuyển: ${escapeHtml(order.service.shipping)}</li>
        <li>Thanh toán: ${escapeHtml(order.service.payment)}</li>
        <li>Bảo hành: ${escapeHtml(order.service.warranty)}</li>
        <li>Địa chỉ nhận hàng: ${escapeHtml(order.customer.address)}</li>
        ${order.note ? `<li>Ghi chú: ${escapeHtml(order.note)}</li>` : ''}
      </ul>
      <p style="color: #4b5563;">Đây là email tự động, vui lòng trả lời email này nếu bạn cần hỗ trợ.</p>
    </div>
  `;

  return transporter.sendMail({
    from: FROM(),
    to: toEmail,
    subject: `[LinhKien.vn] Xác nhận đơn hàng ${order.code}`,
    html
  });
}

module.exports = {
  transporter, sendOtpEmail, sendRegisterOtpEmail, sendOrderConfirmationEmail
};
