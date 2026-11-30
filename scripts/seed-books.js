require('dotenv').config();
// Giống app.js: dùng DNS công cộng để tra được địa chỉ mongodb+srv của Atlas
require('dns').setServers(['8.8.8.8', '1.1.1.1']);
const mongoose = require('mongoose');
const Book = require('../models/Book');

// 12 cuốn sách mẫu (6 IT, 3 Ky nang, 3 Van hoc)
// Mỗi phần tử gồm: [tên sách, tác giả, thể loại, edition (năm)]
const rows = [
  // Nhóm IT
  ['01 NodeJS co ban', 'Nguyen Van A', 'IT', '2026'],
  ['02 ExpressJS nang cao', 'Tran Van B', 'IT', '2026'],
  ['03 MongoDB toan tap', 'Le Van C', 'IT', '2025'],
  ['04 Lap trinh RESTful API', 'Pham Van D', 'IT', '2025'],
  ['05 ReactJS cho nguoi moi', 'Hoang Van E', 'IT', '2024'],
  ['06 Kien truc Microservices', 'Vu Van F', 'IT', '2024'],

  // Nhóm Ky nang
  ['07 Ky nang giao tiep', 'Nguyen Thi G', 'Ky nang', '2026'],
  ['08 Quan ly thoi gian', 'Tran Thi H', 'Ky nang', '2025'],
  ['09 Tu duy phan bien', 'Le Thi I', 'Ky nang', '2024'],

  // Nhóm Van hoc
  ['10 Dac nhan tam', 'Dale Carnegie', 'Van hoc', '2026'],
  ['11 Nha gia kim', 'Paulo Coelho', 'Van hoc', '2025'],
  ['12 Hoang tu be', 'Antoine de Saint-Exupery', 'Van hoc', '2024'],
];

async function seed() {
  if (!process.env.MONGO_URI) throw new Error('Thieu MONGO_URI trong .env');
  await mongoose.connect(process.env.MONGO_URI);
  console.log('Database:', mongoose.connection.name);

  for (const [name, author, category, edition] of rows) {
    const title = 'LAB11-SEED ' + name;
    // Chạy lại script không tạo trùng sách
    if (await Book.exists({ title })) continue;
    await Book.create({
      title,
      author,
      category,
      edition,
      description: 'Du lieu mau buoi 11',
      url: '',
      createdAt: new Date(edition + '-01-15T00:00:00Z'),
    });
  }

  const total = await Book.countDocuments({ title: /^LAB11-SEED / });
  console.log('So sach mau:', total);
}

seed().catch((err) => {
  console.error('Seed that bai:', err.message);
  process.exitCode = 1;
}).finally(async () => {
  await mongoose.disconnect();
});
