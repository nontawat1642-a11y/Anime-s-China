
const express = require('express');
const fs = require('fs');
const path = require('path');
const multer = require('multer');

const app = express();
const PORT = process.env.PORT || 10000;

const ROOT = __dirname;
const DB_FILE = path.join(ROOT, 'db.json');
const UPLOAD_DIR = path.join(ROOT, 'uploads');
const INDEX_FILE = path.join(ROOT, 'index.html');

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

app.use(express.json({ limit: '10mb' }));

// ป้องกันไฟล์สำคัญ
app.use((req, res, next) => {
  const blocked = [
    '/server.js',
    '/db.json',
    '/package.json',
    '/package-lock.json',
    '/README.md'
  ];

  if (blocked.includes(req.path)) {
    return res.status(404).send('Not Found');
  }

  next();
});

// Database
function readDB() {
  try {
    if (!fs.existsSync(DB_FILE)) {
      const initial = { anime: [], ads: {} };
      fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2));
      return initial;
    }

    const data = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));

    if (!Array.isArray(data.anime)) data.anime = [];
    if (!data.ads) data.ads = {};

    return data;
  } catch (error) {
    console.error('DB read error:', error);
    return { anime: [], ads: {} };
  }
}

function saveDB(data) {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}

// Admin authentication
function adminAuth(req, res, next) {
  const password = process.env.ADMIN_PASSWORD;

  if (!password) {
    return res.status(500).json({
      error: 'ADMIN_PASSWORD ยังไม่ได้ตั้งค่าใน Render'
    });
  }

  if (req.headers['x-admin-password'] !== password) {
    return res.status(401).json({
      error: 'รหัสผ่านไม่ถูกต้อง'
    });
  }

  next();
}

// Upload configuration
const upload = multer({
  dest: UPLOAD_DIR,
  limits: {
    fileSize: 500 * 1024 * 1024
  }
});

// API: Get catalog
app.get('/api/catalog', (req, res) => {
  res.json(readDB());
});

// API: Add anime
app.post('/api/anime', adminAuth, (req, res) => {
  try {
    const data = readDB();

    const anime = {
      id: Date.now().toString(),
      ...req.body
    };

    data.anime.unshift(anime);
    saveDB(data);

    res.json(anime);
  } catch (error) {
    console.error('Add anime error:', error);
    res.status(500).json({ error: 'บันทึกข้อมูลไม่สำเร็จ' });
  }
});

// API: Delete anime
app.delete('/api/anime/:id', adminAuth, (req, res) => {
  try {
    const data = readDB();

    data.anime = data.anime.filter(
      item => String(item.id) !== String(req.params.id)
    );

    saveDB(data);
    res.sendStatus(204);
  } catch (error) {
    console.error('Delete error:', error);
    res.status(500).json({ error: 'ลบรายการไม่สำเร็จ' });
  }
});

// API: Upload video
app.post('/api/upload', adminAuth, upload.single('video'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'ไม่พบไฟล์ที่อัปโหลด' });
  }

  res.json({
    path: '/uploads/' + req.file.filename
  });
});

// API: Update ads
app.put('/api/ads', adminAuth, (req, res) => {
  try {
    const data = readDB();
    data.ads = req.body;
    saveDB(data);
    res.json(data.ads);
  } catch (error) {
    res.status(500).json({ error: 'บันทึกโฆษณาไม่สำเร็จ' });
  }
});

// Static files (ห้ามเปิด index อัตโนมัติ)
app.use(express.static(ROOT, {
  index: false,
  dotfiles: 'deny'
}));

// Explicit homepage
app.get('/', (req, res) => {
  if (!fs.existsSync(INDEX_FILE)) {
    return res.status(404).send('ไม่พบ index.html ใน Root โปรเจกต์');
  }

  res.sendFile(INDEX_FILE);
});

// 404
app.use((req, res) => {
  res.status(404).send('404 Not Found');
});

// Error handler
app.use((error, req, res, next) => {
  console.error(error);

  if (error instanceof multer.MulterError) {
    return res.status(400).json({
      error: 'อัปโหลดไม่สำเร็จ หรือไฟล์มีขนาดใหญ่เกินไป'
    });
  }

  res.status(500).json({ error: 'Internal Server Error' });
});

// Start server
app.listen(PORT, '0.0.0.0', () => {
  console.log('AnimeChina listening on ' + PORT);
});
