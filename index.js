const express = require('express');
const cors = require('cors');
const multer = require('multer');
const FormData = require('form-data');
const axios = require('axios');

const app = express();
app.use(cors());
app.use(express.json());

const DOOD_KEY = process.env.DOOD_KEY || '265955sw3m6psj7ac86xse';
const DOOD_API = 'https://doodapi.co/api';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 500 * 1024 * 1024 }
});

let petaVideo = {};
let daftarBaru = [];

async function ambilServerUpload() {
  const res = await axios.get(`${DOOD_API}/upload/server?key=${DOOD_KEY}`);
  console.log('Server upload:', res.data);
  if (res.data.status !== 200) throw new Error(res.data.msg || 'Gagal mengambil server upload');
  return res.data.hasil || res.data.result;
}

app.post('/api/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.json({ sukses: false, error: 'Tidak ada file yang diunggah' });
    console.log('Ukuran file diterima:', req.file.size, 'bytes, nama:', req.file.originalname);
    if (req.file.size === 0) return res.json({ sukses: false, error: 'File kosong, silakan pilih file lain' });

    const judul = req.body.title || req.file.originalname;
    const user = req.body.user || req.body.username || 'Anonim';

    const server = await ambilServerUpload();
    console.log('Mengirim ke server:', server);

    const form = new FormData();
    form.append('api_key', DOOD_KEY);
    form.append('file', req.file.buffer, {
      filename: req.file.originalname,
      contentType: req.file.mimetype || 'video/mp4'
    });

    const upRes = await axios.post(server, form, {
      headers: form.getHeaders(),
      maxBodyLength: Infinity,
      maxContentLength: Infinity,
      timeout: 600000
    });

    console.log('Jawaban Doodstream:', JSON.stringify(upRes.data));

    let data = upRes.data;
    let hasil = data.hasil || data.result || data;
    let item = Array.isArray(hasil) ? hasil[0] : hasil;

    let filecode = item?.['kode file'] || item?.filecode || item?.file_code || item?.code;
    let thumbnail = item?.single_img || item?.thumbnail || item?.thumb || '';

    if (!filecode) {
      return res.json({ sukses: false, error: 'Gagal mendapatkan kode file. Jawaban: ' + JSON.stringify(data) });
    }

    petaVideo[filecode] = { title: judul, user: user, username: user, thumbnail: thumbnail };
    daftarBaru.unshift({ id: filecode, title: judul, user: user, username: user, thumbnail: thumbnail, tanggal: Date.now() });

    res.json({ sukses: true, id: filecode, title: judul, thumbnail: thumbnail, link: `https://doodstream.com/d/${filecode}` });
  } catch (e) {
    console.error('Error upload:', e.response?.data || e.message);
    res.json({ sukses: false, error: e.response?.data?.msg || e.message });
  }
});

app.get('/api/videos', async (req, res) => {
  try {
    const listRes = await axios.get(`${DOOD_API}/file/list?key=${DOOD_KEY}&page=1&per_page=200`);
    if (listRes.data.status !== 200) return res.json(daftarBaru);

    const hasil = listRes.data.hasil?.files || listRes.data.hasil || listRes.data.result?.files || listRes.data.result || [];
    const dariDood = hasil.map(f => {
      const code = f['kode file'] || f.filecode || f.file_code || f.code;
      const simpanan = petaVideo[code] || {};
      return {
        id: code,
        title: simpanan.title || f.title || f.filename || f.name || 'Video Tanpa Judul',
        thumbnail: simpanan.thumbnail || f.single_img || f.thumbnail || f.thumb || f.image || `https://via.placeholder.com/320x180?text=${encodeURIComponent(simpanan.title || f.title || 'Video')}`,
        user: simpanan.user || simpanan.username || 'Anonim',
        username: simpanan.username || simpanan.user || 'Anonim',
        tanggal: f.uploaded || f.date || f.created || 0,
        link: `https://doodstream.com/d/${code}`,
        embed: `https://doodstream.com/e/${code}`
      };
    }).filter(v => v.id);

    const sudahAda = new Set(dariDood.map(v => v.id));
    const baruBelumAda = daftarBaru.filter(v => !sudahAda.has(v.id)).map(v => ({
      id: v.id,
      title: v.title,
      thumbnail: v.thumbnail || `https://via.placeholder.com/320x180?text=${encodeURIComponent(v.title)}`,
      user: v.user,
      username: v.username,
      tanggal: v.tanggal,
      link: `https://doodstream.com/d/${v.id}`,
      embed: `https://doodstream.com/e/${v.id}`
    }));

    const videos = [...baruBelumAda, ...dariDood.reverse()];
    res.json(videos);
  } catch (e) {
    console.error(e.response?.data || e.message);
    res.json(daftarBaru);
  }
});

app.delete('/api/videos/:id', async (req, res) => {
  try {
    const id = req.params.id;
    const delRes = await axios.get(`${DOOD_API}/file/delete?key=${DOOD_KEY}&file_code=${id}`);
    if (delRes.data.status === 200) {
      delete petaVideo[id];
      daftarBaru = daftarBaru.filter(v => v.id !== id);
      return res.json({ sukses: true });
    }
    res.json({ sukses: false, error: delRes.data.msg || 'Gagal menghapus' });
  } catch (e) {
    res.json({ sukses: false, error: e.message });
  }
});

app.get('/', (req, res) => {
  res.send('Server Doodstream aktif dan siap digunakan!');
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => console.log('Server berjalan di port ' + PORT));
