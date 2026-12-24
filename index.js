const express = require('express');
const cors = require('cors');
const multer = require('multer');
const FormData = require('form-data');
const axios = require('axios');

const app = express();
app.use(cors());
app.use(express.json());

const DOOD_KEY = process.env.DOOD_KEY || '265955sw3m6psj7ac86xse';
const DOOD_API = 'https://doodstream.com/api';

const upload = multer({ storage: multer.memoryStorage() });

let petaVideo = {};

async function ambilServerUpload() {
  const res = await axios.get(`${DOOD_API}/upload/server?key=${DOOD_KEY}`);
  console.log('Server upload:', res.data);
  if (res.data.status !== 200) throw new Error(res.data.msg || 'Gagal mengambil server upload');
  return res.data.result;
}

app.post('/api/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.json({ sukses: false, error: 'Tidak ada file yang diunggah' });
    
    const judul = req.body.title || req.file.originalname;
    const user = req.body.user || req.body.username || 'Anonim';
    
    const server = await ambilServerUpload();
    console.log('Mengirim ke server:', server);
    
    const form = new FormData();
    form.append('file', req.file.buffer, {
      filename: req.file.originalname,
      contentType: req.file.mimetype
    });

    const upRes = await axios.post(server, form, {
      headers: form.getHeaders(),
      maxBodyLength: Infinity,
      maxContentLength: Infinity
    });

    console.log('Jawaban Doodstream:', JSON.stringify(upRes.data));

    let data = upRes.data;
    let filecode = null;

    if (typeof data === 'string') {
      try { data = JSON.parse(data); } catch(e) {}
    }

    if (data) {
      filecode = data.result?.filecode 
              || data.result?.file_code 
              || data.result?.code 
              || data.filecode 
              || data.file_code 
              || data.code 
              || data.id
              || (typeof data.result === 'string' ? data.result : null);
    }

    if (!filecode) {
      return res.json({ sukses: false, error: 'Gagal mendapatkan kode file. Jawaban: ' + JSON.stringify(data) });
    }

    petaVideo[filecode] = { title: judul, user: user, username: user };

    res.json({ sukses: true, id: filecode, link: `https://doodstream.com/d/${filecode}` });
  } catch (e) {
    console.error('Error upload:', e.response?.data || e.message);
    res.json({ sukses: false, error: e.response?.data?.msg || e.message });
  }
});

app.get('/api/videos', async (req, res) => {
  try {
    const listRes = await axios.get(`${DOOD_API}/file/list?key=${DOOD_KEY}&page=1&per_page=100`);
    if (listRes.data.status !== 200) return res.json([]);
    
    const hasil = listRes.data.result?.files || listRes.data.result || [];
    const videos = hasil.map(f => {
      const code = f.filecode || f.file_code || f.code;
      const simpanan = petaVideo[code] || {};
      return {
        id: code,
        title: simpanan.title || f.title || f.filename || f.name || 'Video Tanpa Judul',
        thumbnail: f.thumbnail || f.thumb || f.image || f.single_img || `https://via.placeholder.com/320x180?text=${encodeURIComponent(simpanan.title || f.title || 'Video')}`,
        user: simpanan.user || simpanan.username || 'Anonim',
        username: simpanan.username || simpanan.user || 'Anonim',
        link: `https://doodstream.com/d/${code}`,
        embed: `https://doodstream.com/e/${code}`
      };
    }).filter(v => v.id);
    
    res.json(videos);
  } catch (e) {
    console.error(e.response?.data || e.message);
    res.json([]);
  }
});

app.delete('/api/videos/:id', async (req, res) => {
  try {
    const id = req.params.id;
    const delRes = await axios.get(`${DOOD_API}/file/delete?key=${DOOD_KEY}&file_code=${id}`);
    if (delRes.data.status === 200) {
      delete petaVideo[id];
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
