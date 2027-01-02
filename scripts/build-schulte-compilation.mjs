/**
 * 程式名稱：build-schulte-compilation.mjs
 * 程式用途：將 18 支舒爾特方格短影片合併為 1 支完整影片，加上開頭片頭、各關簡介字幕、難度標籤與結尾卡片，並輸出 YouTube 章節時間軸
 *
 * 用法：
 *   node scripts/build-schulte-compilation.mjs
 *   node scripts/build-schulte-compilation.mjs --speed 1.0
 */

import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { chromium } from '@playwright/test';

const CLIPS_DIR = path.resolve('recordings', 'schulte-series-zh-TW-dark');
const OUT_FILE = path.join(CLIPS_DIR, 'schulte-18-compilation.webm');
const CHAPTERS_FILE = path.join(CLIPS_DIR, 'chapters.txt');

const SHAPE_INFO = {
  grid: { title: '標準 5×5', note: '經典行列座標，練習依序掃描 1～25' },
  circle: { title: '圓形 Voronoi', note: '去除行列線索，數字 1 固定於中央錨點' },
  hexagon: { title: '正六邊形 Voronoi', note: '蜂巢幾何邊界，強化周邊餘光搜尋' },
  octagon: { title: '正八邊形 Voronoi', note: '多角對稱盤面，視覺定位更具挑戰' },
  diamond: { title: '菱形 Voronoi', note: '斜向輪廓干擾，打破水平掃描習慣' },
  square_voronoi: { title: '方形 Voronoi', note: '外方內有機切割，考驗純數字辨識' },
};

const SHUFFLE_INFO = {
  none: { badge: 'Lv.1 不洗牌', color: '#43655a', bg: 'rgba(67,101,90,0.28)', border: '#6b8e82', desc: '位置全程固定' },
  unclicked: { badge: 'Lv.2 只洗未點擊', color: '#f59e0b', bg: 'rgba(245,158,11,0.22)', border: '#fbbf24', desc: '每點一步，未點數字重排' },
  all: { badge: 'Lv.3 全部洗', color: '#f43f5e', bg: 'rgba(244,63,94,0.22)', border: '#fb7185', desc: '地獄級：每點一步整盤大洗牌' },
};

function parseArgs(argv) {
  const opts = { speed: 1.5 };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--speed' && argv[i + 1]) {
      opts.speed = Number(argv[i + 1]);
      i++;
    }
  }
  if (!Number.isFinite(opts.speed) || opts.speed <= 0) {
    throw new Error(`--speed 必須大於 0，收到：${opts.speed}`);
  }
  return opts;
}

function formatTimestamp(sec) {
  const total = Math.max(0, Math.floor(sec));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function startStaticServer(rootDir) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const reqPath = (req.url || '/').split('?')[0];
      if (reqPath === '/player.html') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(buildPlayerHtml());
        return;
      }
      const filePath = path.join(rootDir, path.basename(reqPath));
      if (!fs.existsSync(filePath)) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const stat = fs.statSync(filePath);
      const ext = path.extname(filePath);
      const mime = ext === '.webm' ? 'video/webm' : 'application/octet-stream';
      const range = req.headers.range;
      if (range) {
        const match = /bytes=(\d+)-(\d*)/.exec(range);
        const start = match ? parseInt(match[1], 10) : 0;
        const end = match && match[2] ? parseInt(match[2], 10) : stat.size - 1;
        res.writeHead(206, {
          'Content-Range': `bytes ${start}-${end}/${stat.size}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': end - start + 1,
          'Content-Type': mime,
        });
        fs.createReadStream(filePath, { start, end }).pipe(res);
      } else {
        res.writeHead(200, {
          'Content-Length': stat.size,
          'Accept-Ranges': 'bytes',
          'Content-Type': mime,
        });
        fs.createReadStream(filePath).pipe(res);
      }
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}` });
    });
  });
}

function buildPlayerHtml() {
  return `<!doctype html>
<html lang="zh-TW">
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 540px;
    height: 960px;
    overflow: hidden;
    background: #1b2432;
    color: #f1f5f9;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft JhengHei", "PingFang TC", sans-serif;
  }
  .stage {
    position: relative;
    width: 540px;
    height: 960px;
    overflow: hidden;
    background: #1b2432;
  }
  video#vid {
    position: absolute;
    inset: 0;
    width: 540px;
    height: 960px;
    object-fit: cover;
    display: block;
    background: #1b2432;
  }
  /* Hide the tiny built-in gray hint under the grid by covering it cleanly with our subtitle bar */
  .top-hud {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    padding: 46px 28px 20px;
    background: linear-gradient(180deg, rgba(27,36,50,0.98) 0%, rgba(27,36,50,0.92) 72%, rgba(27,36,50,0) 100%);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
    opacity: 0;
    transition: opacity 180ms ease;
    pointer-events: none;
  }
  .top-hud.show { opacity: 1; }
  .pill-row {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .lv-pill {
    padding: 5px 14px;
    border-radius: 999px;
    font-size: 16px;
    font-weight: 700;
    letter-spacing: 0.04em;
    border: 1.5px solid #6b8e82;
    background: rgba(67,101,90,0.28);
    color: #ffffff;
  }
  .counter-pill {
    padding: 5px 12px;
    border-radius: 999px;
    font-size: 15px;
    font-weight: 700;
    background: rgba(255,255,255,0.1);
    color: #cbd5e1;
    font-variant-numeric: tabular-nums;
  }
  .clip-title {
    font-size: 32px;
    font-weight: 800;
    letter-spacing: 0.02em;
    color: #f8fafc;
    text-align: center;
    text-shadow: 0 2px 10px rgba(0,0,0,0.35);
  }
  .bottom-hud {
    position: absolute;
    bottom: 0;
    left: 0;
    right: 0;
    padding: 28px 28px 46px;
    background: linear-gradient(0deg, rgba(27,36,50,1) 0%, rgba(27,36,50,0.96) 72%, rgba(27,36,50,0) 100%);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
    opacity: 0;
    transition: opacity 180ms ease;
    pointer-events: none;
  }
  .bottom-hud.show { opacity: 1; }
  .subtitle-main {
    font-size: 20px;
    font-weight: 700;
    color: #e2e8f0;
    text-align: center;
    line-height: 1.4;
  }
  .subtitle-sub {
    font-size: 15px;
    font-weight: 500;
    color: #94a3b8;
    text-align: center;
  }
  .progress-track {
    margin-top: 8px;
    width: 100%;
    height: 5px;
    border-radius: 999px;
    background: rgba(255,255,255,0.12);
    overflow: hidden;
  }
  .progress-fill {
    height: 100%;
    width: 0%;
    border-radius: 999px;
    background: linear-gradient(90deg, #6b8e82, #f59e0b, #fb7185);
    transition: width 220ms ease;
  }
  .card {
    position: absolute;
    inset: 0;
    background: radial-gradient(circle at 50% 35%, #263449 0%, #161e2b 100%);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 48px 36px;
    gap: 20px;
    text-align: center;
    opacity: 1;
    transition: opacity 280ms ease;
    z-index: 20;
  }
  .card.hidden {
    opacity: 0;
    pointer-events: none;
  }
  .brand-tag {
    padding: 7px 18px;
    border-radius: 999px;
    font-size: 15px;
    font-weight: 700;
    letter-spacing: 0.12em;
    color: #c5ebdd;
    background: rgba(67,101,90,0.35);
    border: 1.5px solid #6b8e82;
  }
  .card h1 {
    font-size: 40px;
    font-weight: 900;
    line-height: 1.28;
    color: #ffffff;
  }
  .card p {
    font-size: 20px;
    font-weight: 500;
    line-height: 1.6;
    color: #cbd5e1;
  }
  .tier-list {
    margin-top: 8px;
    display: flex;
    flex-direction: column;
    gap: 10px;
    width: 100%;
    max-width: 360px;
  }
  .tier-item {
    padding: 10px 16px;
    border-radius: 12px;
    font-size: 17px;
    font-weight: 700;
    display: flex;
    justify-content: space-between;
    border: 1.5px solid rgba(255,255,255,0.12);
    background: rgba(255,255,255,0.05);
  }
  .cta-box {
    margin-top: 12px;
    padding: 14px 22px;
    border-radius: 14px;
    background: rgba(255,255,255,0.08);
    border: 1.5px solid rgba(255,255,255,0.18);
    font-size: 16px;
    font-weight: 600;
    color: #e2e8f0;
    line-height: 1.5;
  }
</style>
</head>
<body>
<div class="stage">
  <video id="vid" muted playsinline preload="auto"></video>

  <div class="top-hud" id="topHud">
    <div class="pill-row">
      <span class="lv-pill" id="lvPill">Lv.1</span>
      <span class="counter-pill" id="counterPill">01 / 18</span>
    </div>
    <div class="clip-title" id="clipTitle">標準 5×5</div>
  </div>

  <div class="bottom-hud" id="bottomHud">
    <div class="subtitle-main" id="subMain"></div>
    <div class="subtitle-sub" id="subDesc"></div>
    <div class="progress-track"><div class="progress-fill" id="progressFill"></div></div>
  </div>

  <div class="card" id="introCard">
    <div class="brand-tag">VISIOCORTEX</div>
    <h1>舒爾特方格<br />18 種玩法合集</h1>
    <p>6 種幾何盤面 × 3 種洗牌難度<br />你能跟到第幾關？</p>
    <div class="tier-list">
      <div class="tier-item" style="border-color:#6b8e82"><span>Lv.1 不洗牌</span><span style="color:#a7f3d0">01–06</span></div>
      <div class="tier-item" style="border-color:#fbbf24"><span>Lv.2 只洗未點擊</span><span style="color:#fde68a">07–12</span></div>
      <div class="tier-item" style="border-color:#fb7185"><span>Lv.3 全部洗</span><span style="color:#fecdd3">13–18</span></div>
    </div>
  </div>

  <div class="card hidden" id="outroCard">
    <div class="brand-tag">VISIOCORTEX</div>
    <h1>你最想挑戰<br />哪一關？</h1>
    <p>留言告訴我你的選擇！<br />（免費・離線可用・無廣告）</p>
    <div class="cta-box">線上體驗<br />homekt.github.io/VisioCortex</div>
  </div>
</div>

<script>
  window.__playClip = (opts) => new Promise((resolve, reject) => {
    const vid = document.getElementById('vid');
    const topHud = document.getElementById('topHud');
    const bottomHud = document.getElementById('bottomHud');
    const introCard = document.getElementById('introCard');
    const outroCard = document.getElementById('outroCard');

    document.getElementById('lvPill').textContent = opts.badge;
    document.getElementById('lvPill').style.background = opts.bg;
    document.getElementById('lvPill').style.borderColor = opts.border;
    document.getElementById('counterPill').textContent = opts.counter;
    document.getElementById('clipTitle').textContent = opts.title;
    document.getElementById('subMain').textContent = opts.note;
    document.getElementById('subDesc').textContent = opts.desc;
    document.getElementById('progressFill').style.width = opts.progressPct + '%';

    vid.onended = null;
    vid.onerror = null;
    vid.pause();
    vid.src = opts.src;
    vid.playbackRate = opts.speed;

    const onReady = () => {
      vid.currentTime = 0;
      introCard.classList.add('hidden');
      outroCard.classList.add('hidden');
      topHud.classList.add('show');
      bottomHud.classList.add('show');
      vid.play().catch(reject);
    };

    vid.onloadeddata = onReady;
    vid.onended = () => resolve();
    vid.onerror = (e) => reject(new Error('Video error: ' + opts.src));
    vid.load();
  });

  window.__showOutro = () => {
    document.getElementById('topHud').classList.remove('show');
    document.getElementById('bottomHud').classList.remove('show');
    document.getElementById('outroCard').classList.remove('hidden');
  };
</script>
</body>
</html>`;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const manifestPath = path.join(CLIPS_DIR, 'manifest.json');
  if (!fs.existsSync(manifestPath)) {
    throw new Error(`找不到 ${manifestPath}，請先執行 node scripts/record-schulte-series.mjs`);
  }
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const clips = manifest.clips.filter((c) => c.status === 'ok' && c.file);
  if (clips.length === 0) throw new Error('manifest.json 中沒有可用的影片');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'visiocortex-compile-'));
  const rawTemp = path.join(tmpDir, 'compilation-raw.webm');
  const { server, url } = await startStaticServer(CLIPS_DIR);
  const browser = await chromium.launch({ headless: true });

  const chapters = [];
  const startClock = Date.now();
  const elapsedSec = () => (Date.now() - startClock) / 1000;

  try {
    const context = await browser.newContext({
      viewport: { width: 540, height: 960 },
      deviceScaleFactor: 1,
      recordVideo: {
        dir: tmpDir,
        size: { width: 540, height: 960 },
      },
    });
    const page = await context.newPage();
    const video = page.video();

    await page.goto(`${url}/player.html`, { waitUntil: 'load' });
    chapters.push(`${formatTimestamp(0)} 開頭介紹｜舒爾特方格 18 種玩法`);
    await page.waitForTimeout(2600);

    for (let i = 0; i < clips.length; i++) {
      const clip = clips[i];
      const shapeInfo = SHAPE_INFO[clip.shape];
      const shuffleInfo = SHUFFLE_INFO[clip.shuffle];
      const counter = `${String(i + 1).padStart(2, '0')} / ${String(clips.length).padStart(2, '0')}`;
      const progressPct = ((i + 1) / clips.length) * 100;

      const tSec = elapsedSec();
      chapters.push(`${formatTimestamp(tSec)} ${counter} ${shuffleInfo.badge}｜${shapeInfo.title}`);
      console.log(`[${counter}] 合成：${shuffleInfo.badge} · ${shapeInfo.title}（${opts.speed}x）`);

      await page.evaluate(
        (payload) => window.__playClip(payload),
        {
          src: `${url}/${clip.file}`,
          speed: opts.speed,
          badge: shuffleInfo.badge,
          bg: shuffleInfo.bg,
          border: shuffleInfo.border,
          counter,
          title: shapeInfo.title,
          note: shapeInfo.note,
          desc: shuffleInfo.desc,
          progressPct,
        },
      );
    }

    chapters.push(`${formatTimestamp(elapsedSec())} 結尾｜你最想挑戰哪一關？`);
    await page.evaluate(() => window.__showOutro());
    await page.waitForTimeout(2800);

    const totalSec = elapsedSec();
    await page.close();
    await video.saveAs(rawTemp);
    await context.close();

    fs.copyFileSync(rawTemp, OUT_FILE);
    fs.writeFileSync(CHAPTERS_FILE, chapters.join('\n') + '\n', 'utf8');

    const sizeMB = (fs.statSync(OUT_FILE).size / 1024 / 1024).toFixed(2);
    console.log(`\n完成！合成影片：${OUT_FILE}`);
    console.log(`大小：${sizeMB} MB，總長度約 ${formatTimestamp(totalSec)}（${totalSec.toFixed(1)}s）`);
    console.log(`YouTube 章節時間軸：${CHAPTERS_FILE}`);
  } finally {
    await browser.close();
    server.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
