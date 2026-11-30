const $ = id => document.getElementById(id);
const socket = io();
const joinForm = $('join-form');
const joinButton = $('join-button');
const sendButton = $('send-button');
const leaveButton = $('leave-button');
const chatPanel = $('chat-panel');
const chatInput = $('chat-text');
const messages = $('messages');

const MAX_LENGTH = 500;
const TYPING_IDLE_MS = 2000;     // Bài 4: ẩn "đang nhập" sau 2 giây không gõ
const TYPING_RESEND_MS = 1000;   // Bài 4: gõ liên tục thì nhắc lại mỗi 1 giây
const TYPING_SAFETY_MS = 3000;   // Bài 4: bên nhận tự ẩn nếu mất tín hiệu dừng

// ---------- Bài 3: bộ đếm ký tự ----------
function updateCount() {
  $('char-count').textContent = chatInput.value.length + '/' + MAX_LENGTH + ' ký tự';
}

// ---------- Bài 4: bên gửi báo "đang nhập" ----------
let lastTypingSent = 0;
let typingIdleTimer = null;

function stopTyping(notifyServer) {
  clearTimeout(typingIdleTimer);
  typingIdleTimer = null;
  if (notifyServer && lastTypingSent && socket.connected) socket.emit('typing:stop');
  lastTypingSent = 0;
}

function onTyping() {
  if (chatPanel.hidden || !socket.connected) return;
  if (!chatInput.value) return stopTyping(true);   // xóa hết chữ = ngừng nhập
  const now = Date.now();
  // Chỉ gửi tín hiệu, không gửi chatInput.value
  if (now - lastTypingSent >= TYPING_RESEND_MS) {
    socket.emit('typing');
    lastTypingSent = now;
  }
  clearTimeout(typingIdleTimer);
  typingIdleTimer = setTimeout(() => stopTyping(true), TYPING_IDLE_MS);
}

// ---------- Bài 4: bên nhận hiển thị "X đang nhập…" ----------
const typers = new Map();   // id kết nối -> { name, timer }

function renderTyping() {
  const names = [...typers.values()].map(t => t.name);
  $('typing-status').textContent =
    names.length === 0 ? '' :
    names.length === 1 ? names[0] + ' đang nhập…' :
    names.length === 2 ? names[0] + ' và ' + names[1] + ' đang nhập…' :
    'Nhiều người đang nhập…';
}

function clearTypers() {
  typers.forEach(t => clearTimeout(t.timer));
  typers.clear();
  renderTyping();
}

socket.on('chat:typing', ({ id, name, typing }) => {
  clearTimeout(typers.get(id)?.timer);
  if (typing && typeof name === 'string') {
    typers.set(id, { name, timer: setTimeout(() => { typers.delete(id); renderTyping(); }, TYPING_SAFETY_MS) });
  } else {
    typers.delete(id);
  }
  renderTyping();
});

// ---------- Màn hình nhập tên / phòng chat ----------
function showJoinScreen(status) {
  joinForm.hidden = false;
  chatPanel.hidden = true;
  sendButton.disabled = true;
  leaveButton.disabled = true;
  messages.replaceChildren();
  chatInput.value = '';
  updateCount();
  stopTyping(false);
  clearTypers();
  $('chat-status').textContent = '';
  $('join-status').textContent = status;
}

socket.on('connect', () => {
  joinButton.disabled = false;
  $('join-status').textContent = 'Nhập tên để vào phòng.';
});

socket.on('disconnect', () => {
  joinButton.disabled = true;
  showJoinScreen('Mất kết nối. Đang thử kết nối lại…');
});

joinForm.addEventListener('submit', event => {
  event.preventDefault();
  if (joinButton.disabled || !socket.connected) return;
  joinButton.disabled = true;
  socket.timeout(4000).emit('join', $('username').value, (timeout, error) => {
    if (timeout || error) {
      joinButton.disabled = !socket.connected;
      $('join-status').textContent = error || 'Chưa vào được. Hãy thử lại.';
      return;
    }
    joinForm.hidden = true;
    chatPanel.hidden = false;
    sendButton.disabled = false;
    leaveButton.disabled = false;
    $('chat-status').textContent = '';
    updateCount();
    chatInput.focus();
  });
});

socket.on('room:count', count => {
  $('room-status').textContent = count === 1
    ? 'Bạn đang chờ người khác vào phòng.'
    : count + ' người đang trong phòng.';
});

// ---------- Bài 2: rời phòng ----------
leaveButton.addEventListener('click', () => {
  if (leaveButton.disabled || !socket.connected) return;
  leaveButton.disabled = true;
  socket.timeout(4000).emit('leave', (timeout, error) => {
    if (timeout || error) {
      leaveButton.disabled = !socket.connected;
      $('chat-status').textContent = error || 'Chưa rời phòng được. Hãy thử lại.';
      return;
    }
    joinButton.disabled = false;
    showJoinScreen('Bạn đã rời phòng. Nhập tên để vào lại.');
    $('username').focus();
  });
});

// ---------- Gửi tin ----------
chatInput.addEventListener('input', () => {
  updateCount();
  onTyping();
});

$('chat-form').addEventListener('submit', event => {
  event.preventDefault();
  if (sendButton.disabled || !socket.connected) return;
  sendButton.disabled = true;
  const draft = chatInput.value;
  socket.timeout(4000).emit('chat:send', draft, (timeout, error) => {
    sendButton.disabled = !socket.connected;
    $('chat-status').textContent = error || (timeout ? 'Gửi tin thất bại.' : '');
    if (!timeout && !error) {
      stopTyping(false);   // server đã báo người khác ẩn "đang nhập"
      if (chatInput.value === draft) chatInput.value = '';
      updateCount();       // Bài 3: về 0/500 sau khi gửi thành công
    }
  });
});

// ---------- Bài 1: hiện giờ gửi HH:mm do server tạo ----------
function formatTime(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '--:--';
  const pad = n => String(n).padStart(2, '0');
  return pad(date.getHours()) + ':' + pad(date.getMinutes());
}

socket.on('chat:message', ({ name, text, sentAt }) => {
  const item = document.createElement('li');
  const time = document.createElement('time');
  time.dateTime = sentAt;
  time.textContent = formatTime(sentAt);
  // textContent: tên và nội dung luôn hiện dạng chữ, không chạy HTML
  item.append(time, ' · ' + name + ': ' + text);
  messages.append(item);
});
