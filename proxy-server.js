/**
 * 로컬 CORS 프록시 서버
 * 공공데이터 API를 브라우저에서 호출할 때 CORS 오류를 피하기 위해 사용합니다.
 *
 * 사용법:
 *   1. 터미널에서: node proxy-server.js
 *   2. index.html에서 "로컬 프록시 사용" 체크 후 "API로 목록 불러오기" 클릭
 *
 * 종료: Ctrl+C
 */
const http = require('http');
const https = require('https');

const PORT = 8080;

function fetchUrl(url, callback) {
  const lib = url.startsWith('https') ? https : http;
  lib.get(url, { headers: { 'Accept': '*/*' } }, (res) => {
    let data = '';
    res.on('data', (chunk) => { data += chunk; });
    res.on('end', () => callback(null, data));
  }).on('error', (err) => callback(err));
}

const server = http.createServer((req, res) => {
  if (req.method !== 'GET') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Method Not Allowed');
    return;
  }

  const u = new URL(req.url, 'http://localhost:' + PORT);
  const targetUrl = u.searchParams.get('url');
  if (!targetUrl) {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Usage: /proxy?url=ENCODED_API_URL');
    return;
  }

  fetchUrl(targetUrl, (err, body) => {
    if (err) {
      res.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Proxy fetch error: ' + err.message);
      return;
    }
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*'
    });
    res.end(body);
  });
});

server.listen(PORT, () => {
  console.log('로컬 프록시 서버: http://localhost:' + PORT);
  console.log('index.html에서 "로컬 프록시 사용" 체크 후 API 버튼을 누르세요.');
});
