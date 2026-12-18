/**
 * 학급 경제 나라 — 서비스 워커
 *  - 앱 화면(index.html·dashboard.html·phonics.html·hanja.html·아이콘 등)을 기기에 저장해 두고 빠르게 열어요.
 *  - 데이터(앱스크립트 API)는 절대 저장하지 않아요. 항상 서버에서 최신 정보를 받아요.
 *  - 화면(index.html·dashboard.html·phonics.html·hanja.html)은 "네트워크 먼저": 인터넷이 되면 언제나 새 버전, 안 되면 저장된 화면.
 *  - 아이콘·manifest를 바꿨다면 아래 CACHE 숫자를 올려 주세요(v5 → v6).
 */
const CACHE = 'ce-v10';
const SHELL = ['./', './index.html', './dashboard.html', './phonics.html', './hanja.html', './manifest.json', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // 앱스크립트(데이터)는 건드리지 않음 → 브라우저가 그대로 서버에 요청
  if (/script\.google(usercontent)?\.com$/.test(url.hostname)) return;

  // 파닉스 교실 소리 파일(audio/…mp3)도 건드리지 않음 → 브라우저가 바로 받아요(아이폰은 저장본으로 소리를 못 낼 때가 있어요)
  if (url.origin === self.location.origin && /\/audio\//.test(url.pathname)) return;

  // 화면(페이지): 네트워크 먼저(브라우저 저장본도 건너뛰고 새로 확인), 실패하면 기기에 저장해 둔 화면
  //   학급 경제 나라 = index.html / 우리반 대쉬보드 = dashboard.html / 파닉스 교실 = phonics.html / 한자 교실 = hanja.html (같은 앱 창 안에서 오가요)
  if (req.mode === 'navigate') {
    const page = /\/dashboard\.html$/.test(url.pathname) ? './dashboard.html' : /\/phonics\.html$/.test(url.pathname) ? './phonics.html' : /\/hanja\.html$/.test(url.pathname) ? './hanja.html' : './index.html';
    e.respondWith(
      fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' })
        .then(res => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(page, copy)); } return res; })
        .catch(() => caches.match(page))
    );
    return;
  }

  // 글꼴(구글 폰트)·PDF 미리보기 도구(cdnjs): 저장본 먼저, 없으면 받아서 저장
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com' || url.hostname === 'cdnjs.cloudflare.com') {
    e.respondWith(
      caches.match(req).then(hit => hit || fetch(req).then(res => {
        const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); return res;
      }))
    );
    return;
  }

  // 같은 사이트의 나머지 파일(아이콘·manifest): 저장본을 바로 쓰고 뒤에서 새로 받아 둠
  if (url.origin === self.location.origin) {
    e.respondWith(
      caches.match(req).then(hit => {
        const net = fetch(req).then(res => {
          if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
          return res;
        }).catch(() => hit);
        return hit || net;
      })
    );
  }
});
