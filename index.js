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
// ===== TAMBAHAN BRO: Peta User Biar Video BYSX Tau Punya Siapa =====
let mapUser = {};

app.get('/', (req, res) => {
  res.json({ status: 'Backend Jalan Bro!', total: videoUploadan.length });
});

app.get('/api/videos', async (req, res) => {
  let listByse = [];
  try {
    if (BYSE_KEY) {
      const r = await fetch(`https://api.byse.sx/file/list?key=${BYSE_KEY}&per_hal=50`);
      const data = await r.json();
      const hasil = data.result?.files || [];
      listByse = hasil.map(v => {
        let code = v.file_code || v.filecode || v.id;
        return {
          id: code,
          title: v.title || v.name || 'Tanpa Judul',
          thumbnail: v.thumb || v.thumbnail || `https://via.placeholder.com/320x180?text=${encodeURIComponent(v.title||'Video')}`,
          // ===== TAMBAHAN BRO: Ambil nama user dari peta =====
          user: mapUser[code] || v.user || v.username || 'Anonim'
        };
      });
    }
  } catch(e) { console.log('List error bro:', e.message); }
  res.json([...videoUploadan, ...listByse]);
});

app.post('/api/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'File videonya mana bro?' });
    console.log('File masuk bro:', req.file.originalname, req.file.mimetype, req.file.size);

    // AMBIL SERVER BRO!
    const srvRes = await fetch(`https://api.byse.sx/upload/server?key=${BYSE_KEY}`);
    const srvData = await srvRes.json();
    const serverUrl = srvData.result;
    console.log('Server bro:', serverUrl);
    if (!serverUrl) return res.status(500).json({ error: 'Gagal ambil server bro!', respon: srvData });

    // UPLOAD BRO! KIRIM DUA NAMA FIELD BIAR PASTI MASUK!
    const form = new FormData();
    form.append('kunci', BYSE_KEY);
    form.append('key', BYSE_KEY);
    form.append('berkas', req.file.buffer, {
      filename: req.file.originalname,
      contentType: req.file.mimetype
    });
    form.append('file', req.file.buffer, {
      filename: req.file.originalname,
      contentType: req.file.mimetype
    });

    const r = await fetch(serverUrl, {
      method: 'POST',
      body: form,
      headers: form.getHeaders()
    });
    const text = await r.text();
    console.log('Upload respon mentah bro:', text);
    let data;
    try { data = JSON.parse(text); } catch(e) { data = { mentah: text }; }

    const filecode = data.files?.[0]?.filecode || data.result?.filecode || data.files?.[0]?.file_code;
    if (!filecode) {
      return res.status(500).json({ error: 'Byse gak kasih filecode bro! Cek log Railway bro!', respon: data });
    }

    const judul = req.body.title || req.file.originalname;
    // ===== TAMBAHAN BRO: Ambil nama user dari web lu =====
    const userUpload = req.body.user || req.body.username || 'Anonim';
    console.log('Upload dari user bro:', userUpload);
    mapUser[filecode] = userUpload;

    const videoBaru = {
      id: filecode,
      title: judul,
      thumbnail: `https://via.placeholder.com/320x180?text=${encodeURIComponent(judul)}`,
      // ===== TAMBAHAN BRO: Simpen user di video baru =====
      user: userUpload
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
