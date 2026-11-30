const { Server } = require('socket.io');

const ROOM = 'group-chat';
// Bài 4: bỏ qua tín hiệu "đang nhập" gửi dày hơn mức này từ một kết nối
const TYPING_MIN_GAP_MS = 500;

function attachChat(server) {
  const io = new Server(server, { maxHttpBufferSize: 16 * 1024 });

  function publishCount() {
    const count = io.sockets.adapter.rooms.get(ROOM)?.size ?? 0;
    io.to(ROOM).emit('room:count', count);
  }

  // Bài 4: báo cho NGƯỜI KHÁC trong phòng ai đang/ngừng nhập.
  // Chỉ gửi id kết nối + tên hiển thị, không bao giờ gửi nội dung đang soạn.
  function publishTyping(socket, typing) {
    const payload = { id: socket.id, name: socket.data.name, typing };
    // Socket còn trong phòng: socket.to bỏ qua chính người gõ.
    // Socket đã rời phòng (leave/disconnect): io.to gửi cho những người còn lại.
    if (socket.rooms.has(ROOM)) socket.to(ROOM).emit('chat:typing', payload);
    else io.to(ROOM).emit('chat:typing', payload);
  }

  io.on('connection', socket => {
    socket.on('join', async (rawName, reply) => {
      if (typeof reply !== 'function') return;
      const name = typeof rawName === 'string' ? rawName.trim() : '';
      if (!name || name.length > 24) {
        return reply('Tên hiển thị phải có từ 1 đến 24 ký tự.');
      }
      if (socket.data.name) return reply('Bạn đã vào phòng.');
      socket.data.name = name;
      await socket.join(ROOM);
      reply(null);
      publishCount();
    });

    socket.on('chat:send', (rawText, reply) => {
      if (typeof reply !== 'function') return;
      if (!socket.rooms.has(ROOM)) return reply('Hãy vào phòng trước.');
      const text = typeof rawText === 'string' ? rawText.trim() : '';
      if (!text || text.length > 500) {
        return reply('Tin nhắn phải có từ 1 đến 500 ký tự.');
      }
      // Bài 4: gửi tin xong thì ẩn dòng "đang nhập" của người này
      publishTyping(socket, false);
      // Bài 1: server tạo thời điểm gửi để mọi tab hiển thị cùng một giờ
      io.to(ROOM).emit('chat:message', {
        name: socket.data.name, text, sentAt: new Date().toISOString()
      });
      reply(null);
    });

    // Bài 2: rời phòng nhưng vẫn giữ kết nối, quay về màn hình nhập tên
    socket.on('leave', async reply => {
      if (typeof reply !== 'function') return;
      if (!socket.rooms.has(ROOM)) return reply('Bạn chưa ở trong phòng.');
      await socket.leave(ROOM);
      publishTyping(socket, false);
      delete socket.data.name;          // cho phép vào lại bằng tên khác
      socket.data.lastTypingAt = 0;
      reply(null);
      publishCount();                   // người còn lại thấy số người giảm
    });

    // Bài 4: tín hiệu "đang nhập" (không kèm dữ liệu nào từ client)
    socket.on('typing', () => {
      if (!socket.rooms.has(ROOM)) return;
      const now = Date.now();
      if (now - (socket.data.lastTypingAt || 0) < TYPING_MIN_GAP_MS) return;
      socket.data.lastTypingAt = now;
      publishTyping(socket, true);
    });

    socket.on('typing:stop', () => {
      if (!socket.rooms.has(ROOM)) return;
      socket.data.lastTypingAt = 0;
      publishTyping(socket, false);
    });

    socket.on('disconnect', () => {
      if (socket.data.name) {
        publishTyping(socket, false);
        publishCount();
      }
    });
  });
}

module.exports = { attachChat };
