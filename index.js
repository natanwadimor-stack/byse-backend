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
let mapUser = {};
let hiddenIds = [];

app.get('/', (req, res) => {
  res.json({ status: 'Backend Berhasil Berjalan!', total: videoUploadan.length });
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
          user: mapUser[code] || v.user || v.username || 'Anonim'
        };
      });
    }
  } catch(e) { console.log('Gagal memuat daftar video:', e.message); }

  let semua = [...videoUploadan, ...listByse];
  let seen = new Set();
  let bersih = semua.filter(v => {
    if (!v.id || seen.has(v.id)) return false;
    if (hiddenIds.includes(v.id)) return false;
    seen.add(v.id);
    return true;
  });
  res.json(bersih);
});

app.delete('/api/videos/:id', async (req, res) => {
  let id = req.params.id;
  console.log('Menghapus video:', id);
  videoUploadan = videoUploadan.filter(v => v.id !== id);
  hiddenIds.push(id);
  try {
    if (BYSE_KEY) {
      await fetch(`https://api.byse.sx/file/delete?key=${BYSE_KEY}&file_code=${id}`);
      console.log('Berhasil mencoba penghapusan di server video:', id);
    }
  } catch(e) { console.log('Gagal menghapus di server video:', e.message); }
  res.json({ sukses: true });
});

app.post('/api/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'Silakan pilih file video terlebih dahulu.' });
    console.log('File masuk:', req.file.originalname, req.file.mimetype, req.file.size);

    const srvRes = await fetch(`https://api.byse.sx/upload/server?key=${BYSE_KEY}`);
    const srvData = await srvRes.json();
    const serverUrl = srvData.result;
    console.log('Server tujuan:', serverUrl);
    if (!serverUrl) return res.status(500).json({ error: 'Gagal mendapatkan server tujuan. Silakan coba lagi.', respon: srvData });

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
    console.log('Respon unggahan:', text);
    let data;
    try { data = JSON.parse(text); } catch(e) { data = { mentah: text }; }

    const filecode = data.files?.[0]?.filecode || data.result?.filecode || data.files?.[0]?.file_code;
    if (!filecode) {
      return res.status(500).json({ error: 'Server tidak memberikan kode file. Silakan periksa log Railway dan coba lagi.', respon: data });
    }

    const judul = req.body.title || req.file.originalname;
    const userUpload = req.body.user || req.body.username || 'Anonim';
    console.log('Diunggah oleh:', userUpload);
    mapUser[filecode] = userUpload;

    const videoBaru = {
      id: filecode,
      title: judul,
      thumbnail: `https://via.placeholder.com/320x180?text=${encodeURIComponent(judul)}`,
      user: userUpload
    };
    videoUploadan.unshift(videoBaru);
    res.json({ sukses: true, video: videoBaru });
  } catch(e) {
    console.log('Terjadi kesalahan saat mengunggah:', e);
    res.status(500).json({ error: e.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('Berjalan di port ' + PORT));
