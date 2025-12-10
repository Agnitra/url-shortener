
const express = require('express');
const validUrl = require('valid-url'); // optional: npm install valid-url
const { customAlphabet } = require('nanoid');

const Url = require('../models/Url');
const redis = require('../config/redis');
const { createUrlLimiter } = require('../middleware/rateLimiter');

const router = express.Router();

const nanoid = customAlphabet(
  '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ',
  8
);

// CREATE short URL – POST /api/urls
router.post('/', createUrlLimiter, async (req, res) => {
  try {
    const { longUrl, expiresInDays } = req.body;

    if (!longUrl) return res.status(400).json({ error: 'longUrl is required' });
    // if using valid-url package
    // if (!validUrl.isUri(longUrl)) return res.status(400).json({ error: 'Invalid URL' });

    let shortCode = nanoid();

    // (Optional) ensure no collision
    let exists = await Url.findOne({ shortCode });
    while (exists) {
      shortCode = nanoid();
      exists = await Url.findOne({ shortCode });
    }

    let expiresAt = null;
    if (expiresInDays && Number(expiresInDays) > 0) {
      expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + Number(expiresInDays));
    }

    const newUrl = await Url.create({
      shortCode,
      longUrl,
      expiresAt
    });

    const shortUrl = `${process.env.BASE_URL}/${shortCode}`;

    res.status(201).json({
      shortUrl,
      shortCode,
      longUrl,
      expiresAt
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// READ URL details – GET /api/urls/:code
router.get('/:code', async (req, res) => {
  try {
    const { code } = req.params;
    const urlDoc = await Url.findOne({ shortCode: code });

    if (!urlDoc) return res.status(404).json({ error: 'Not found' });

    res.json({
      shortCode: urlDoc.shortCode,
      longUrl: urlDoc.longUrl,
      clicks: urlDoc.clicks,
      createdAt: urlDoc.createdAt,
      expiresAt: urlDoc.expiresAt
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// UPDATE URL – PATCH /api/urls/:code
router.patch('/:code', async (req, res) => {
  try {
    const { code } = req.params;
    const { longUrl, expiresInDays } = req.body;

    const urlDoc = await Url.findOne({ shortCode: code });
    if (!urlDoc) return res.status(404).json({ error: 'Not found' });

    if (longUrl) urlDoc.longUrl = longUrl;
    if (expiresInDays !== undefined) {
      if (Number(expiresInDays) > 0) {
        const expiresAt = new Date();
        expiresAt.setDate(expiresAt.getDate() + Number(expiresInDays));
        urlDoc.expiresAt = expiresAt;
      } else {
        urlDoc.expiresAt = null;
      }
    }

    await urlDoc.save();

    // Invalidate cache
    await redis.del(`url:${code}`);

    res.json({
      message: 'Updated',
      shortCode: urlDoc.shortCode,
      longUrl: urlDoc.longUrl,
      expiresAt: urlDoc.expiresAt
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// DELETE URL – DELETE /api/urls/:code
router.delete('/:code', async (req, res) => {
  try {
    const { code } = req.params;
    const deleted = await Url.findOneAndDelete({ shortCode: code });
    if (!deleted) return res.status(404).json({ error: 'Not found' });

    await redis.del(`url:${code}`);

    res.json({ message: 'Deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
