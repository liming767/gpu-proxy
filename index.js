const http = require('http');
const https = require('https');

const BACKEND_HOST = 'liming.pythonanywhere.com';
const PORT = process.env.PORT || 10000;

const HOP = new Set(['connection','keep-alive','proxy-authenticate','proxy-authorization','te','trailer','transfer-encoding','upgrade','host','content-length']);

http.createServer((req, res) => {
  const headers = {};
  for (const [k, v] of Object.entries(req.headers)) {
    if (!HOP.has(k.toLowerCase())) headers[k] = v;
  }
  headers['host'] = BACKEND_HOST;
  const xff = (req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  if (xff) headers['x-real-ip'] = xff;
  headers['x-forwarded-proto'] = 'https';

  const opts = {
    host: BACKEND_HOST,
    port: 443,
    method: req.method,
    path: req.url,
    headers,
    servername: BACKEND_HOST,
    timeout: 55000
  };

  const preq = https.request(opts, (pres) => {
    const outHeaders = {};
    for (const [k, v] of Object.entries(pres.headers)) {
      if (!HOP.has(k.toLowerCase())) outHeaders[k] = v;
    }
    res.writeHead(pres.statusCode || 502, outHeaders);
    pres.pipe(res);
  });

  preq.on('timeout', () => { preq.destroy(new Error('upstream timeout')); });
  preq.on('error', (e) => {
    if (!res.headersSent) {
      res.writeHead(502, {'content-type':'text/plain; charset=utf-8'});
      res.end('Bad Gateway: ' + e.message);
    } else { res.end(); }
  });

  req.pipe(preq);
}).listen(PORT, () => console.log('proxy on ' + PORT + ' -> ' + BACKEND_HOST));
