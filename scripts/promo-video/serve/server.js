// Cyber Bless promo-video directory server.
// Serves D:\ws\app\cyber-bless\promo-videos (read-only) on 127.0.0.1 only.
// Public access is meant to go through the Cloudflare tunnel + Cloudflare Access.
'use strict';
const http = require('http');
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');

const ROOT = path.resolve(process.env.PROMO_ROOT || path.resolve(__dirname, '../../../promo-videos'));
const HOST = '127.0.0.1';
const PORT = Number(process.env.PROMO_PORT || 5368);
const HIDDEN_TOP = new Set(['_serve']); // server code/logs live here; never served
const VIDEO_EXT = new Set(['.mp4', '.m4v', '.mov', '.webm']);
const IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif']);

const MIME = {
  '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.mov': 'video/quicktime', '.webm': 'video/webm',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif',
  '.srt': 'text/plain; charset=utf-8', '.vtt': 'text/vtt; charset=utf-8',
  '.md': 'text/plain; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.csv': 'text/plain; charset=utf-8',
  '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.aac': 'audio/aac',
};

function log(...a) { console.log(new Date().toISOString(), ...a); }

// ---------- path safety ----------
async function resolveSafe(relUrlPath) {
  let rel;
  try { rel = decodeURIComponent(relUrlPath); } catch { return null; }
  if (rel.includes('\0')) return null;
  rel = rel.replace(/\\/g, '/');
  const parts = rel.split('/').filter(p => p.length > 0);
  if (parts.some(p => p === '.' || p === '..' || p.includes(':'))) return null;
  if (parts.length && HIDDEN_TOP.has(parts[0].toLowerCase())) return null;
  const abs = path.resolve(ROOT, ...parts);
  const rootLower = ROOT.toLowerCase();
  if (abs.toLowerCase() !== rootLower && !abs.toLowerCase().startsWith(rootLower + path.sep.toLowerCase())) return null;
  // Resolve symlinks/junctions and re-check containment.
  let real;
  try { real = await fsp.realpath(abs); } catch { return { abs, parts, missing: true }; }
  let realRoot;
  try { realRoot = await fsp.realpath(ROOT); } catch { realRoot = ROOT; }
  const rr = real.toLowerCase(), rroot = realRoot.toLowerCase();
  if (rr !== rroot && !rr.startsWith(rroot + path.sep.toLowerCase())) return null;
  const realParts = path.relative(realRoot, real).split(path.sep).filter(Boolean);
  if (realParts.length && HIDDEN_TOP.has(realParts[0].toLowerCase())) return null;
  return { abs: real, parts };
}

// ---------- mp4 metadata (duration, dimensions) ----------
const metaCache = new Map();
async function mp4Meta(file, st) {
  const key = file + '|' + st.size + '|' + st.mtimeMs;
  if (metaCache.has(key)) return metaCache.get(key);
  let meta = null;
  let fh;
  try {
    fh = await fsp.open(file, 'r');
    const size = st.size;
    const readBoxHeader = async (off) => {
      const b = Buffer.alloc(16);
      const { bytesRead } = await fh.read(b, 0, 16, off);
      if (bytesRead < 8) return null;
      let boxSize = b.readUInt32BE(0);
      const type = b.toString('latin1', 4, 8);
      let header = 8;
      if (boxSize === 1) { if (bytesRead < 16) return null; boxSize = Number(b.readBigUInt64BE(8)); header = 16; }
      else if (boxSize === 0) { boxSize = size - off; }
      if (boxSize < header) return null;
      return { boxSize, type, header };
    };
    // find moov at top level
    let off = 0, moov = null;
    while (off + 8 <= size) {
      const h = await readBoxHeader(off);
      if (!h) break;
      if (h.type === 'moov') { moov = { start: off + h.header, end: off + h.boxSize }; break; }
      off += h.boxSize;
    }
    if (moov) {
      meta = { duration: null, width: null, height: null };
      let p = moov.start;
      while (p + 8 <= moov.end) {
        const h = await readBoxHeader(p);
        if (!h) break;
        if (h.type === 'mvhd') {
          const b = Buffer.alloc(32);
          await fh.read(b, 0, 32, p + h.header);
          const version = b[0];
          if (version === 1) {
            const ts = b.readUInt32BE(20); const dur = Number(b.readBigUInt64BE(24));
            if (ts) meta.duration = dur / ts;
          } else {
            const ts = b.readUInt32BE(12); const dur = b.readUInt32BE(16);
            if (ts) meta.duration = dur / ts;
          }
        } else if (h.type === 'trak') {
          // tkhd: width/height are 16.16 fixed at the end of the box
          let q = p + h.header;
          const trakEnd = p + h.boxSize;
          while (q + 8 <= trakEnd) {
            const th = await readBoxHeader(q);
            if (!th) break;
            if (th.type === 'tkhd') {
              const b = Buffer.alloc(8);
              await fh.read(b, 0, 8, q + th.boxSize - 8);
              const w = b.readUInt32BE(0) / 65536, hh = b.readUInt32BE(4) / 65536;
              if (w > 0 && hh > 0 && !meta.width) { meta.width = Math.round(w); meta.height = Math.round(hh); }
            }
            q += th.boxSize;
          }
        }
        p += h.boxSize;
      }
    }
  } catch (e) { meta = null; }
  finally { if (fh) await fh.close().catch(() => {}); }
  metaCache.set(key, meta);
  return meta;
}

// ---------- scanning ----------
async function walk(dir, rel, out) {
  let entries;
  try { entries = await fsp.readdir(dir, { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    if (!rel && HIDDEN_TOP.has(e.name.toLowerCase())) continue;
    const abs = path.join(dir, e.name);
    const r = rel ? rel + '/' + e.name : e.name;
    if (e.isSymbolicLink()) continue;
    if (e.isDirectory()) { await walk(abs, r, out); continue; }
    if (!e.isFile()) continue;
    let st; try { st = await fsp.stat(abs); } catch { continue; }
    out.push({ abs, rel: r, name: e.name, size: st.size, mtime: st.mtime, st });
  }
}

function fileUrl(rel) { return '/f/' + rel.split('/').map(encodeURIComponent).join('/'); }
function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function fmtSize(n) { if (n >= 1 << 30) return (n / (1 << 30)).toFixed(2) + ' GB'; if (n >= 1 << 20) return (n / (1 << 20)).toFixed(1) + ' MB'; if (n >= 1024) return (n / 1024).toFixed(0) + ' KB'; return n + ' B'; }
function fmtDur(s) { if (s == null || !isFinite(s)) return ''; const t = Math.round(s * 10) / 10; const m = Math.floor(t / 60); const sec = (t - m * 60); return m > 0 ? m + '分' + sec.toFixed(1) + '秒' : sec.toFixed(1) + ' 秒'; }
function fmtTime(d) { return new Date(d.getTime() + 8 * 3600e3).toISOString().replace('T', ' ').slice(0, 16) + ' (UTC+8)'; }

function groupInfo(dirRel) {
  if (dirRel === 'samples/videos') return { title: '样片 · 成品视频', sub: 'samples/videos', order: 0 };
  if (dirRel.startsWith('samples/')) return { title: '样片 · ' + dirRel.slice('samples/'.length), sub: dirRel, order: 1 };
  if (dirRel.startsWith('_cache/work/')) return { title: '中间产物 · 剪辑后主体', sub: dirRel, order: 3 };
  if (dirRel.startsWith('_cache/raw/')) return { title: '中间产物 · 原始录制', sub: dirRel, order: 4 };
  if (dirRel.startsWith('_cache/bookends')) return { title: '中间产物 · 片头片尾', sub: dirRel, order: 5 };
  if (dirRel.startsWith('_cache')) return { title: '中间产物 · ' + dirRel, sub: dirRel, order: 6 };
  return { title: dirRel || '（根目录）', sub: dirRel, order: 2 };
}

const RITUAL_ZH = { 'crane': '折一只纸鹤', 'woodfish': '敲一敲木鱼', 'furin-wind-chime': '风铃一响', 'floating-lantern-loy-krathong': '叶舟寄意', 'lam-tsuen-wishing-tree': '林村抛愿', 'tibetan-water-bowls': '清水七供' };
function prettyName(base, rel) {
  // sample-01_折一只纸鹤_crane -> 折一只纸鹤
  const m = /^sample-\d+_([^_]+)_/.exec(base);
  if (m) return m[1];
  const parts = (rel || '').split('/');
  const ritual = parts.length >= 2 ? parts[parts.length - 2] : '';
  if (RITUAL_ZH[ritual]) return RITUAL_ZH[ritual] + ' · ' + base;
  return base;
}

async function buildIndex() {
  const files = [];
  await walk(ROOT, '', files);
  const byRel = new Map(files.map(f => [f.rel.toLowerCase(), f]));
  const videos = files.filter(f => VIDEO_EXT.has(path.extname(f.name).toLowerCase()));
  const groups = new Map();
  for (const v of videos) {
    const leafDir = path.posix.dirname(v.rel) === '.' ? '' : path.posix.dirname(v.rel);
    // Group intermediate renders by generation (work / raw / bookends), finished samples by their folder.
    const gm = /^(_cache\/(?:work|raw)\/[^/]+)\//.exec(v.rel) || /^(_cache\/bookends)\//.exec(v.rel);
    const dirRel = gm ? gm[1] : leafDir;
    const ext = path.extname(v.name);
    const base = v.name.slice(0, -ext.length);
    // cover: sibling covers/<base>.jpg, or <dir>/../covers/<base>.jpg, or same dir <base>.jpg/.png
    const parent = path.posix.dirname(dirRel) === '.' ? '' : path.posix.dirname(dirRel);
    const candidates = [];
    for (const cext of ['.jpg', '.jpeg', '.png', '.webp']) {
      candidates.push((parent ? parent + '/' : '') + 'covers/' + base + cext);
      candidates.push((dirRel ? dirRel + '/' : '') + base + cext);
      candidates.push((dirRel ? dirRel + '/' : '') + 'covers/' + base + cext);
    }
    let cover = null;
    for (const c of candidates) { const f = byRel.get(c.toLowerCase()); if (f) { cover = f.rel; break; } }
    const subs = files.filter(f => path.extname(f.name).toLowerCase() === '.srt' && f.name.startsWith(base + '.') && f.rel.startsWith((parent ? parent + '/' : '') + 'subtitles/'))
      .map(f => ({ rel: f.rel, lang: f.name.slice(base.length + 1, -4) }));
    const copy = files.find(f => f.rel.toLowerCase() === ((parent ? parent + '/' : '') + 'copy/' + base + '.md').toLowerCase());
    const meta = ['.mp4', '.m4v', '.mov'].includes(ext.toLowerCase()) ? await mp4Meta(v.abs, v.st) : null;
    const item = { ...v, base, dirRel, cover, subs, copy: copy ? copy.rel : null, duration: meta ? meta.duration : null, width: meta ? meta.width : null, height: meta ? meta.height : null };
    if (!groups.has(dirRel)) groups.set(dirRel, []);
    groups.get(dirRel).push(item);
  }
  const ordered = [...groups.entries()].map(([dir, items]) => ({ dir, info: groupInfo(dir), items: items.sort((a, b) => a.name.localeCompare(b.name, 'zh-Hans')) }))
    .sort((a, b) => a.info.order - b.info.order || a.dir.localeCompare(b.dir));
  const others = files.filter(f => !VIDEO_EXT.has(path.extname(f.name).toLowerCase())).sort((a, b) => a.rel.localeCompare(b.rel, 'zh-Hans'));
  return { groups: ordered, others, videoCount: videos.length };
}

function renderIndex(idx) {
  const sections = idx.groups.map(g => {
    const cards = g.items.map(v => {
      const url = fileUrl(v.rel);
      const poster = v.cover ? ' poster="' + esc(fileUrl(v.cover)) + '"' : '';
      const metaBits = [];
      if (v.duration != null) metaBits.push('时长 ' + fmtDur(v.duration));
      if (v.width && v.height) metaBits.push(v.width + '×' + v.height);
      metaBits.push(fmtSize(v.size));
      metaBits.push('更新 ' + fmtTime(v.mtime));
      const links = ['<a href="' + esc(url) + '" download>下载</a>', '<a href="' + esc(url) + '" target="_blank" rel="noopener">单独打开</a>'];
      for (const s of v.subs) links.push('<a href="' + esc(fileUrl(s.rel)) + '" target="_blank" rel="noopener">字幕 ' + esc(s.lang) + '</a>');
      if (v.copy) links.push('<a href="' + esc(fileUrl(v.copy)) + '" target="_blank" rel="noopener">文案</a>');
      const thumb = v.cover ? '<img class="thumb" loading="lazy" src="' + esc(fileUrl(v.cover)) + '" alt="">' : '';
      return '<article class="card">' +
        '<div class="player"><video controls playsinline webkit-playsinline preload="metadata"' + poster + ' src="' + esc(url) + '#t=0.1"></video></div>' +
        '<div class="info">' +
          '<div class="title-row">' + thumb + '<div><h3>' + esc(prettyName(v.base, v.rel)) + '</h3><div class="fname">' + esc(v.rel) + '</div></div></div>' +
          '<div class="meta">' + metaBits.map(esc).join(' · ') + '</div>' +
          '<div class="links">' + links.join('') + '</div>' +
        '</div></article>';
    }).join('\n');
    return '<section><h2>' + esc(g.info.title) + ' <span class="count">' + g.items.length + ' 个</span></h2><div class="dir">' + esc(g.info.sub || '/') + '</div><div class="grid">' + cards + '</div></section>';
  }).join('\n');

  const otherRows = idx.others.map(f => '<li><a href="' + esc(fileUrl(f.rel)) + '" target="_blank" rel="noopener">' + esc(f.rel) + '</a> <span class="meta">' + fmtSize(f.size) + '</span></li>').join('\n');

  return '<!doctype html><html lang="zh-Hans"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">' +
    '<meta name="robots" content="noindex,nofollow"><meta name="color-scheme" content="dark light">' +
    '<title>Cyber Bless 宣传视频</title><style>' +
    ':root{--bg:#0f1115;--card:#181b22;--fg:#e8e8ea;--muted:#9aa0aa;--line:#2a2e38;--accent:#8ab4ff}' +
    '@media (prefers-color-scheme: light){:root{--bg:#f5f5f7;--card:#fff;--fg:#1c1c1e;--muted:#6b6f76;--line:#e2e2e6;--accent:#0a58ca}}' +
    '*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.5 -apple-system,BlinkMacSystemFont,"PingFang SC","Segoe UI",Roboto,"Microsoft YaHei",sans-serif;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}' +
    'header{padding:18px 16px 6px;max-width:1200px;margin:0 auto}header h1{font-size:22px;margin:0 0 4px}header p{margin:0;color:var(--muted);font-size:13px}' +
    'main{max-width:1200px;margin:0 auto;padding:0 12px 40px}section{margin-top:22px}h2{font-size:18px;margin:0 4px 2px}.count{font-size:13px;color:var(--muted);font-weight:normal}' +
    '.dir{color:var(--muted);font-size:12px;margin:0 4px 10px;font-family:ui-monospace,Menlo,Consolas,monospace}' +
    '.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:14px}' +
    '.card{background:var(--card);border:1px solid var(--line);border-radius:14px;overflow:hidden;display:flex;flex-direction:column}' +
    '.player{background:#000;display:flex;justify-content:center}.player video{width:100%;max-height:72vh;aspect-ratio:1080/2340;object-fit:contain;display:block;background:#000}' +
    '.info{padding:10px 12px 12px}.title-row{display:flex;gap:10px;align-items:center}.thumb{width:34px;height:72px;object-fit:cover;border-radius:6px;flex:none}' +
    'h3{margin:0;font-size:16px}.fname{color:var(--muted);font-size:11px;word-break:break-all}.meta{color:var(--muted);font-size:12px;margin-top:6px}' +
    '.links{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}.links a{color:var(--accent);text-decoration:none;font-size:13px;border:1px solid var(--line);border-radius:999px;padding:3px 10px}' +
    'details{margin-top:28px;border-top:1px solid var(--line);padding-top:12px}summary{cursor:pointer;color:var(--muted)}details ul{padding-left:18px}details li{margin:3px 0;font-size:13px;word-break:break-all}details a{color:var(--accent);text-decoration:none}' +
    '</style></head><body>' +
    '<header><h1>Cyber Bless 宣传视频</h1><p>共 ' + idx.videoCount + ' 个视频 · 目录 D:\\ws\\app\\cyber-bless\\promo-videos · 页面每次打开都会重新扫描，刷新即可看到新生成的视频</p></header>' +
    '<main>' + (sections || '<p>没有找到视频。</p>') +
    '<details><summary>其他文件（封面、字幕、文案、清单等，' + idx.others.length + ' 个）</summary><ul>' + otherRows + '</ul></details>' +
    '</main></body></html>';
}

// ---------- file serving with Range support ----------
function parseRange(header, size) {
  if (!header) return null;
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!m) return null;
  let start, end;
  if (m[1] === '' && m[2] === '') return null;
  if (m[1] === '') { // suffix: last N bytes
    const n = Number(m[2]);
    if (!n) return { unsatisfiable: true };
    start = Math.max(0, size - n); end = size - 1;
  } else {
    start = Number(m[1]);
    end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1);
  }
  if (start >= size || start > end) return { unsatisfiable: true };
  return { start, end };
}

async function serveFile(req, res, target) {
  let st;
  try { st = await fsp.stat(target.abs); } catch { return send(res, 404, 'Not found'); }
  if (!st.isFile()) return send(res, 404, 'Not found');
  const ext = path.extname(target.abs).toLowerCase();
  const type = MIME[ext] || 'application/octet-stream';
  const etag = '"' + st.size.toString(16) + '-' + Math.floor(st.mtimeMs).toString(16) + '"';
  const headers = {
    'Content-Type': type,
    'Accept-Ranges': 'bytes',
    'Last-Modified': st.mtime.toUTCString(),
    'ETag': etag,
    'Cache-Control': 'private, max-age=0, must-revalidate',
    'X-Content-Type-Options': 'nosniff',
  };
  let range = null;
  const ifRange = req.headers['if-range'];
  if (req.headers.range && (!ifRange || ifRange === etag || ifRange === st.mtime.toUTCString())) range = parseRange(req.headers.range, st.size);
  if (!range && req.headers['if-none-match'] === etag) { res.writeHead(304, headers); return res.end(); }
  if (range && range.unsatisfiable) {
    res.writeHead(416, { ...headers, 'Content-Range': 'bytes */' + st.size });
    return res.end();
  }
  const start = range ? range.start : 0;
  const end = range ? range.end : st.size - 1;
  const len = st.size === 0 ? 0 : end - start + 1;
  if (range) headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + st.size;
  headers['Content-Length'] = len;
  res.writeHead(range ? 206 : 200, headers);
  if (req.method === 'HEAD' || len === 0) return res.end();
  const stream = fs.createReadStream(target.abs, { start, end });
  stream.on('error', () => res.destroy());
  res.on('close', () => stream.destroy());
  stream.pipe(res);
}

function send(res, code, body, type = 'text/plain; charset=utf-8') {
  res.writeHead(code, { 'Content-Type': type, 'Content-Length': Buffer.byteLength(body), 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(body);
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Method not allowed');
    const u = new URL(req.url, 'http://localhost');
    if (u.pathname === '/healthz') return send(res, 200, 'ok');
    if (u.pathname === '/' || u.pathname === '/index.html') {
      const html = renderIndex(await buildIndex());
      if (req.method === 'HEAD') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Length': Buffer.byteLength(html) }); return res.end(); }
      return send(res, 200, html, 'text/html; charset=utf-8');
    }
    if (u.pathname.startsWith('/f/')) {
      const target = await resolveSafe(u.pathname.slice(3));
      if (!target || target.missing) return send(res, 404, 'Not found');
      return serveFile(req, res, target);
    }
    return send(res, 404, 'Not found');
  } catch (e) {
    log('error', e && e.stack || e);
    if (!res.headersSent) send(res, 500, 'Internal error'); else res.destroy();
  }
});
server.headersTimeout = 60_000;
server.requestTimeout = 0; // long video streams
server.listen(PORT, HOST, () => log('promo video server listening on http://' + HOST + ':' + PORT + ' root=' + ROOT));
server.on('error', (e) => { log('listen error', e.message); process.exit(1); });
