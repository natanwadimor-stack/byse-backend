const express = require('express');
const cors = require('cors');
const fetch = require('node-fetch');
const multer = require('multer');
const FormData = require('form-data');
const app = express();
app.use(cors());
app.use(express.json());

const BYSE_KEY = process.env.BYSE_API_KEY;
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 500 * 1024 * 1024 } });

let videoUploadan = [];

app.get('/', (req, res) => {
  res.json({ status: 'Backend Jalan Bro!', total: videoUploadan.length });
});

// AMBIL SEMUA VIDEO
app.get('/api/videos', async (req, res) => {
  let listByse = [];
  try {
    if (BYSE_KEY) {
      const r = await fetch('https://api.byse.sx/api/videos', {
        headers: { 'Authorization': 'Bearer ' + BYSE_KEY }
      });
      const data = await r.json();
      listByse = data.result || data.data || [];
    }
  } catch(e) { console.log('Byse error bro:', e.message); }
  res.json([...videoUploadan, ...listByse]);
});

// UPLOAD FILE KE BYSE BRO!
app.post('/api/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'File videonya mana bro?' });
    if (!BYSE_KEY) return res.status(500).json({ error: 'API Key belum disetting di Railway bro!' });

    const form = new FormData();
    form.append('file', req.file.buffer, {
      filename: req.file.originalname,
      contentType: req.file.mimetype
    });
    form.append('key', BYSE_KEY);

    // Kirim ke Byse bro! Videonya nyimpen di akun Byse lu bro!
    const r = await fetch('https://api.byse.sx/api/upload', {
      method: 'POST',
      body: form,
      headers: form.getHeaders()
    });
    const data = await r.json();
    console.log('Respon Byse bro:', data);

    // Ambil ID video dari respon Byse bro!
    const idBaru = data.result?.id || data.id || data.file_id || data.code;
    if (!idBaru) {
      return res.status(500).json({ error: 'Byse gak kasih ID bro!', respon: data });
    }

    const judul = req.body.title || req.file.originalname;
    const videoBaru = {
      id: idBaru,
      title: judul,
      thumbnail: data.result?.thumb || data.thumb || `https://via.placeholder.com/320x180?text=${encodeURIComponent(judul)}`
    };
    videoUploadan.unshift(videoBaru);
    res.json({ sukses: true, video: videoBaru });
  } catch(e) {
    res.status(500).json({ error: e.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('Jalan di port ' + PORT));
