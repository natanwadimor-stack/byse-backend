const express = require('express');
const cors = require('cors');
const fetch = require('node-fetch');
const app = express();

app.use(cors());
app.use(express.json());

const BYSE_KEY = process.env.BYSE_API_KEY;
const BYSE_API = 'https://api.byse.sx/api';

app.get('/', (req, res) => {
  res.json({ status: 'Backend Byse Jalan Bro!', adaKey: !!BYSE_KEY });
});

app.get('/api/videos', async (req, res) => {
  try {
    if (!BYSE_KEY) {
      return res.status(500).json({ error: 'API Key belum disetting di Railway bro!' });
    }
    const r = await fetch(BYSE_API + '/videos', {
      headers: {
        'Authorization': 'Bearer ' + BYSE_KEY,
        'Content-Type': 'application/json'
      }
    });
    const data = await r.json();
    res.json(data);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/video/:id', async (req, res) => {
  try {
    const r = await fetch(BYSE_API + '/video/' + req.params.id, {
      headers: { 'Authorization': 'Bearer ' + BYSE_KEY }
    });
    const data = await r.json();
    res.json(data);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('Backend jalan di port ' + PORT));
