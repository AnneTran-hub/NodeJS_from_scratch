// Model user bài MySQL (bảng users). Đăng nhập dùng models/mongoUser.js, không dùng file này.
const pool = require('../config/mysql');

async function findAll() {
    const [rows] = await pool.execute('SELECT * FROM users');
    return rows;
}

async function findById(id) {
    const [rows] = await pool.execute('SELECT * FROM users WHERE id = ?', [id]);
    return rows[0] || null;
}

async function create(username, fullname, email) {
    const [result] = await pool.execute(
        'INSERT INTO users (username, fullname, email) VALUES (?, ?, ?)',
        [username, fullname, email]
    );
    return result.insertId;
}

async function remove(id) {
    const [result] = await pool.execute('DELETE FROM users WHERE id = ?', [id]);
    return result.affectedRows > 0;
}

async function update(id, { username, fullname, email }) {
    await pool.execute(
        'UPDATE users SET username = ?, fullname = ?, email = ? WHERE id = ?',
        [username, fullname, email, id]
    );
    return findById(id);
}

module.exports = { findAll, findById, create, remove, update };
