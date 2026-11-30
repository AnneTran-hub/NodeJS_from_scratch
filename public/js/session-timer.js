// Đếm ngược thời gian còn lại của phiên đăng nhập (JWT + cookie).
// Hết giờ thì chuyển về trang đăng nhập; server vẫn tự từ chối token hết hạn,
// đoạn này chỉ giúp người dùng không phải tự tải lại trang.
(function () {
  const timer = document.getElementById('session-timer');
  if (!timer) return;
  const text = document.getElementById('session-timer-text');
  const endAt = Date.now() + Number(timer.dataset.seconds) * 1000;

  function tick() {
    const left = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
    const mm = String(Math.floor(left / 60)).padStart(2, '0');
    const ss = String(left % 60).padStart(2, '0');
    text.textContent = mm + ':' + ss;
    if (left === 0) {
      clearInterval(id);
      const next = encodeURIComponent(location.pathname);
      location.assign('/login?expired=1&next=' + next);
    }
  }
  const id = setInterval(tick, 1000);
  tick();
})();
