const express = require('express');
const morgan = require('morgan');
const helmet = require('helmet');
const cors = require('cors');

const urlRoutes = require('./routes/urlRoutes');

const app = express();

app.use(helmet());
app.use(cors());
app.use(morgan('dev'));
app.use(express.json());

// API routes
app.use('/api/urls', urlRoutes);

// Redirect route – must be at the end, generic
const Url = require('./models/Url');
const redis = require('./config/redis');

app.get('/:code', async (req, res) => {
  try {
    const { code } = req.params;

    // 1. Check cache
    const cached = await redis.get(`url:${code}`);
    if (cached) {
      const longUrl = cached;
      // increment clicks in background (non-critical)
      Url.updateOne({ shortCode: code }, { $inc: { clicks: 1 } }).catch(() => {});
      return res.redirect(longUrl);
    }

    // 2. Check DB
    const urlDoc = await Url.findOne({ shortCode: code });
    if (!urlDoc) return res.status(404).send('URL not found');

    // Check expiry
    if (urlDoc.expiresAt && urlDoc.expiresAt < new Date()) {
      return res.status(410).send('URL expired'); // 410 Gone
    }

    // 3. Cache & redirect
    await redis.set(`url:${code}`, urlDoc.longUrl, 'EX', 60 * 60); // cache 1 hour
    urlDoc.clicks += 1;
    await urlDoc.save();

    return res.redirect(urlDoc.longUrl);
  } catch (err) {
    console.error(err);
    res.status(500).send('Server error');
  }
});

module.exports = app;
