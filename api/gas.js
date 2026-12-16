/**
 * DompetKu - Vercel Serverless Proxy menuju Google Apps Script Web App
 * File: api/gas.js
 * Env Wajib di Vercel Project Settings:
 *   - GAS_WEBAPP_URL : URL Web App GAS (berakhiran /exec)
 */

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    return res.status(405).json({
      success: false,
      error: 'Method tidak diizinkan. Gunakan POST.'
    });
  }

  var gasUrl = (process.env.GAS_WEBAPP_URL || '').trim();

  if (!gasUrl) {
    return res.status(500).json({
      success: false,
      error: 'Konfigurasi Vercel belum lengkap. Tambahkan Environment Variable GAS_WEBAPP_URL di Dashboard Vercel lalu Redeploy.'
    });
  }

  try {
    var body = req.body;
    if (typeof body === 'string') {
      body = JSON.parse(body || '{}');
    }
    body = body || {};

    var action = String(body.action || '').trim();
    if (!action) {
      return res.status(400).json({
        success: false,
        error: 'Parameter action wajib diisi.'
      });
    }

    var upstreamResp = await fetch(gasUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8'
      },
      redirect: 'follow',
      body: JSON.stringify({
        action: action,
        payload: body.payload
      })
    });

    var rawText = await upstreamResp.text();
    var trimmed = rawText.trim();

    if (!trimmed || trimmed.charAt(0) === '<') {
      return res.status(502).json({
        success: false,
        error: 'Google Apps Script mengembalikan halaman HTML, bukan JSON. Pastikan Web App di-deploy dengan akses "Siapa saja (Anyone)" dan URL GAS_WEBAPP_URL berakhiran /exec.'
      });
    }

    var parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch (parseErr) {
      return res.status(502).json({
        success: false,
        error: 'Respon Google Apps Script tidak valid JSON.'
      });
    }

    var statusCode = parsed && parsed.success === false ? 400 : 200;
    return res.status(statusCode).json(parsed);
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: 'Gagal menghubungi Google Apps Script: ' + (err && err.message ? err.message : String(err))
    });
  }
};
