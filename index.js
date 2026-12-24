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

// AMBIL SEMUA VIDEO DARI BYSE BRO!
app.get('/api/videos', async (req, res) => {
  let listByse = [];
  try {
    if (BYSE_KEY) {
      const r = await fetch(`https://api.byse.sx/file/list?key=${BYSE_KEY}&per_hal=50`);
      const data = await r.json();
      console.log('List Byse bro:', JSON.stringify(data).slice(0,500));
      const hasil = data.result?.files || data.result || [];
      listByse = Array.isArray(hasil) ? hasil.map(v => ({
        id: v.file_code || v.filecode || v.id,
        title: v.title || v.name || v.filename || 'Tanpa Judul',
        thumbnail: v.thumb || v.thumbnail || v.image || `https://via.placeholder.com/320x180?text=${encodeURIComponent(v.title||v.name||'Video')}`
      })) : [];
    }
  } catch(e) { console.log('List error bro:', e.message); }
  res.json([...videoUploadan, ...listByse]);
});

// UPLOAD FILE KE BYSE BRO! CARA BENERNYA!
app.post('/api/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'File videonya mana bro?' });
    if (!BYSE_KEY) return res.status(500).json({ error: 'API Key belum disetting di Railway bro!' });

    // LANGKAH 1: AMBIL SERVER UPLOAD BRO!
    const srvRes = await fetch(`https://api.byse.sx/upload/server?key=${BYSE_KEY}`);
    const srvData = await srvRes.json();
    console.log('Server Byse bro:', srvData);
    const serverUrl = srvData.result;
    if (!serverUrl) return res.status(500).json({ error: 'Gagal ambil server Byse bro!', respon: srvData });

    // LANGKAH 2: UPLOAD FILE KE SERVER ITU BRO!
    const form = new FormData();
    form.append('kunci', BYSE_KEY);
    form.append('berkas', req.file.buffer, {
      filename: req.file.originalname,
      contentType: req.file.mimetype
    });

    const r = await fetch(serverUrl, {
      method: 'POST',
      body: form,
      headers: form.getHeaders()
    });
    const data = await r.json();
    console.log('Upload Byse bro:', data);

    const filecode = data.files?.[0]?.filecode || data.result?.filecode;
    if (!filecode) return res.status(500).json({ error: 'Byse gak kasih filecode bro!', respon: data });

    const judul = req.body.title || req.file.originalname;
    const videoBaru = {
      id: filecode,
      title: judul,
      thumbnail: `https://via.placeholder.com/320x180?text=${encodeURIComponent(judul)}`
    };
    videoUploadan.unshift(videoBaru);
    res.json({ sukses: true, video: videoBaru });
  } catch(e) {
    console.log('Upload error bro:', e);
    res.status(500).json({ error: e.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('Jalan di port ' + PORT));
