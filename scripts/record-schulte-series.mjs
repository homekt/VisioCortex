/**
 * 程式名稱：record-schulte-series.mjs
 * 程式用途：批次錄製舒爾特方格 18 種玩法（標準 5×5 + 5 種 25 格 Voronoi 變體 × 3 種洗牌模式）純淨短影片
 *
 * 用法範例：
 *   npm run build
 *   node scripts/record-schulte-series.mjs --shapes circle
 *   node scripts/record-schulte-series.mjs
 *   node scripts/record-schulte-series.mjs --shapes grid,hexagon --shuffles unclicked,all
 */

import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from '@playwright/test';

const ALL_SHAPES = ['grid', 'circle', 'hexagon', 'octagon', 'diamond', 'square_voronoi'];
const ALL_SHUFFLES = ['none', 'unclicked', 'all'];

const SHAPE_LABELS = {
  grid: '標準5x5',
  circle: '圓形Voronoi',
  hexagon: '六邊形Voronoi',
  octagon: '八邊形Voronoi',
  diamond: '菱形Voronoi',
  square_voronoi: '方形Voronoi',
};

const SHUFFLE_LABELS = {
  none: '不洗牌',
  unclicked: '只洗未點擊',
  all: '全部洗',
};

const DEMO_DONE_BADGE = {
  'zh-TW': '展示完成',
  en: 'Demo Complete',
  ja: 'デモ完了',
  es: 'Demo completada',
};

const CLEAN_CSS = `
[data-app-chrome],
[data-testid="auto-demo-banner"] {
  display: none !important;
}
html, body {
  overflow: hidden !important;
  background: var(--surface-canvas) !important;
}
section[data-auto-demo-layout="playing"] {
  grid-template-rows: minmax(0, 1fr) !important;
  padding: clamp(0.75rem, 3vmin, 1.5rem) !important;
  background: var(--surface-canvas) !important;
}
section[data-auto-demo-layout="playing"] [data-auto-demo-content] {
  border-color: transparent !important;
  box-shadow: none !important;
  background: transparent !important;
  padding: 0.5rem !important;
}
`;

function parseArgs(argv) {
  const opts = {
    locale: 'zh-TW',
    theme: 'dark',
    palette: 'slate',
    shapes: ALL_SHAPES,
    shuffles: ALL_SHUFFLES,
    out: path.join('recordings', 'schulte-series-zh-TW-dark'),
    url: 'http://localhost:4173',
    noServer: false,
    maxWaitMs: 45_000,
    speed: 1.0,
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const next = argv[i + 1];
    switch (arg) {
      case '--help':
      case '-h':
        opts.help = true;
        break;
      case '--locale':
        opts.locale = next;
        i++;
        break;
      case '--theme':
        opts.theme = next;
        i++;
        break;
      case '--palette':
        opts.palette = next;
        i++;
        break;
      case '--shapes':
        opts.shapes = next.split(',').map((s) => s.trim()).filter(Boolean);
        i++;
        break;
      case '--shuffles':
        opts.shuffles = next.split(',').map((s) => s.trim()).filter(Boolean);
        i++;
        break;
      case '--out':
        opts.out = next;
        i++;
        break;
      case '--url':
        opts.url = next;
        i++;
        break;
      case '--no-server':
        opts.noServer = true;
        break;
      case '--speed':
        opts.speed = Number(next);
        i++;
        break;
      default:
        throw new Error(`未知參數：${arg}`);
    }
  }

  const badShapes = opts.shapes.filter((s) => !ALL_SHAPES.includes(s));
  if (badShapes.length) throw new Error(`未知圖型：${badShapes.join(', ')}`);
  const badShuffles = opts.shuffles.filter((s) => !ALL_SHUFFLES.includes(s));
  if (badShuffles.length) throw new Error(`未知洗牌模式：${badShuffles.join(', ')}`);
  if (!DEMO_DONE_BADGE[opts.locale]) throw new Error(`不支援語系：${opts.locale}`);
  return opts;
}

function findFfmpeg() {
  const sys = spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' });
  if (sys.status === 0) return 'ffmpeg';
  const localAppData = process.env.LOCALAPPDATA;
  if (localAppData) {
    const pwDir = path.join(localAppData, 'ms-playwright');
    if (fs.existsSync(pwDir)) {
      const dirs = fs.readdirSync(pwDir).filter((d) => d.startsWith('ffmpeg-')).sort().reverse();
      for (const d of dirs) {
        const candidate = path.join(pwDir, d, 'ffmpeg-win64.exe');
        if (fs.existsSync(candidate)) return candidate;
      }
    }
  }
  return null;
}

function trimWebm(ffmpegBin, inputPath, outputPath, trimStartSec, durationSec, speed = 1.0) {
  const args = [
    '-y',
    '-ss', trimStartSec.toFixed(2),
    '-i', inputPath,
  ];
  if (durationSec && durationSec > 0.5) {
    args.push('-t', durationSec.toFixed(2));
  }
  args.push('-an');
  if (Math.abs(speed - 1.0) > 0.01) {
    args.push('-vf', `setpts=PTS/${speed.toFixed(3)}`);
  }
  args.push(
    '-c:v', 'libvpx-vp9',
    '-b:v', '1500k',
    '-crf', '28',
    '-deadline', 'good',
    '-cpu-used', '4',
    '-row-mt', '1',
    outputPath,
  );
  const res = spawnSync(ffmpegBin, args, { stdio: 'pipe' });
  if (res.status !== 0) {
    throw new Error(`ffmpeg 裁切失敗：${res.stderr?.toString() || res.status}`);
  }
}

async function waitForServer(url, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`等待伺服器逾時：${url}`);
}

function startPreviewServer(port) {
  const viteBin = path.resolve('node_modules', 'vite', 'bin', 'vite.js');
  if (!fs.existsSync(path.resolve('dist', 'index.html'))) {
    throw new Error('找不到 dist/index.html，請先執行 npm run build');
  }
  return spawn(
    process.execPath,
    [viteBin, 'preview', '--port', String(port), '--strictPort'],
    { stdio: ['ignore', 'pipe', 'pipe'] },
  );
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(`
用法：node scripts/record-schulte-series.mjs [選項]
  --shapes <list>     可用：${ALL_SHAPES.join(', ')}
  --shuffles <list>   可用：${ALL_SHUFFLES.join(', ')}
  --locale <code >    zh-TW | en | ja | es（預設 zh-TW）
  --theme <mode>      light | dark | eyecare（預設 dark）
  --out <dir>         輸出資料夾（預設 recordings/schulte-series-zh-TW-dark）
  --speed <num>       倍速（預設 1.0）
`);
    return;
  }

  const outDir = path.resolve(opts.out);
  fs.mkdirSync(outDir, { recursive: true });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'visiocortex-schulte-'));
  const ffmpegBin = findFfmpeg();
  const doneBadgeText = DEMO_DONE_BADGE[opts.locale];

  const combos = [];
  for (const shuffle of opts.shuffles) {
    for (const shape of opts.shapes) {
      combos.push({ shape, shuffle });
    }
  }

  let serverChild = null;
  if (!opts.noServer) {
    const parsedUrl = new URL(opts.url);
    const port = parsedUrl.port ? Number(parsedUrl.port) : 4173;
    console.log(`啟動預覽伺服器（port ${port}）...`);
    serverChild = startPreviewServer(port);
    await waitForServer(opts.url);
  }

  const browser = await chromium.launch({ headless: true });
  const manifest = {
    createdAt: new Date().toISOString(),
    locale: opts.locale,
    theme: opts.theme,
    palette: opts.palette,
    speed: opts.speed,
    videoSize: { width: 540, height: 960 },
    clips: [],
  };

  try {
    for (let i = 0; i < combos.length; i++) {
      const { shape, shuffle } = combos[i];
      const shapeIdx = String(ALL_SHAPES.indexOf(shape) + 1).padStart(2, '0');
      const shuffleIdx = ALL_SHUFFLES.indexOf(shuffle) + 1;
      const baseName = `L${shuffleIdx}-${shapeIdx}-${shape}-${shuffle}`;
      console.log(`\n[${i + 1}/${combos.length}] 錄製：${baseName}（${SHAPE_LABELS[shape]} · ${SHUFFLE_LABELS[shuffle]}）`);

      const context = await browser.newContext({
        viewport: { width: 540, height: 960 },
        deviceScaleFactor: 1,
        bypassCSP: true,
        recordVideo: {
          dir: tmpDir,
          size: { width: 540, height: 960 },
        },
        serviceWorkers: 'block',
      });

      await context.addInitScript(
        ({ locale, theme, palette }) => {
          localStorage.setItem('ct-locale', locale);
          localStorage.setItem('ct-theme', theme);
          localStorage.setItem('ct-dark-palette', palette);
        },
        { locale: opts.locale, theme: opts.theme, palette: opts.palette },
      );

      const page = await context.newPage();
      const video = page.video();
      const recordStartMs = Date.now();
      let trimStartSec = 0;
      let demoDurationSec = 0;
      let status = 'ok';
      let errorMessage = null;

      const rawTemp = path.join(tmpDir, `${baseName}-raw.webm`);
      const trimmedTemp = path.join(tmpDir, `${baseName}-trimmed.webm`);
      const finalPath = path.join(outDir, `${baseName}.webm`);
      let savedVideo = false;

      try {
        await page.goto(opts.url, { waitUntil: 'networkidle' });
        await page.locator('#launch-schulte').click();
        await page.locator('[data-testid="schulte-mode-grid"]').waitFor({ state: 'visible', timeout: 15_000 });

        if (shape === 'grid') {
          await page.locator('[data-testid="schulte-mode-grid"]').click();
        } else {
          await page.locator('[data-testid="schulte-mode-voronoi"]').click();
          await page.locator(`[data-testid="voronoi-shape-${shape}"]`).click();
          await page.locator('[data-testid="voronoi-count-25"]').click();
        }

        await page.locator(`[data-testid="schulte-shuffle-${shuffle}"]`).click();
        await page.waitForTimeout(200);
        await page.addStyleTag({ content: CLEAN_CSS });
        await page.waitForTimeout(200);

        const autoDemoBtn = page.locator('[data-testid="btn-auto-demo"]');
        trimStartSec = Math.max(0, (Date.now() - recordStartMs) / 1000);
        const demoStartMs = Date.now();
        await autoDemoBtn.click();

        await page.locator('[data-testid="auto-demo-banner"]').waitFor({ state: 'attached', timeout: 10_000 });
        await page.waitForFunction(
          (expectedText) => {
            const el = document.querySelector('[data-testid="auto-demo-banner"]');
            return Boolean(el && el.textContent && el.textContent.includes(expectedText));
          },
          doneBadgeText,
          { timeout: opts.maxWaitMs, polling: 200 },
        );

        demoDurationSec = (Date.now() - demoStartMs) / 1000;
        await page.waitForTimeout(250);
      } catch (err) {
        status = 'error';
        errorMessage = err instanceof Error ? err.message : String(err);
        console.error(`  ✗ 失敗：${errorMessage}`);
      } finally {
        await page.close();
        if (video) {
          try {
            await video.saveAs(rawTemp);
            savedVideo = fs.existsSync(rawTemp);
          } catch (e) {
            if (status === 'ok') {
              status = 'error';
              errorMessage = e instanceof Error ? e.message : String(e);
            }
          }
        }
        await context.close();
      }

      if (status === 'ok' && savedVideo) {
        if (ffmpegBin) {
          const cutAt = trimStartSec + 0.2;
          const keepDuration = Math.max(1.0, demoDurationSec - 1.15);
          trimWebm(ffmpegBin, rawTemp, trimmedTemp, cutAt, keepDuration, opts.speed);
          fs.copyFileSync(trimmedTemp, finalPath);
        } else {
          fs.copyFileSync(rawTemp, finalPath);
        }
        console.log(`  ✓ 完成：${path.basename(finalPath)}（展示約 ${(demoDurationSec - 1.15).toFixed(1)}s）`);
      }

      manifest.clips.push({
        shape,
        shapeLabel: SHAPE_LABELS[shape],
        shuffle,
        shuffleLabel: SHUFFLE_LABELS[shuffle],
        status,
        file: status === 'ok' && savedVideo ? path.basename(finalPath) : null,
        durationSec: Number(Math.max(0, demoDurationSec - 1.15).toFixed(2)),
        error: errorMessage,
      });
    }
  } finally {
    await browser.close();
    if (serverChild) serverChild.kill();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  const manifestPath = path.join(outDir, 'manifest.json');
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');
  console.log(`\n完成！輸出目錄：${outDir}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
