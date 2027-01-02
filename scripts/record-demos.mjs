/**
 * 程式名稱：record-demos.mjs
 * 程式用途：使用 Playwright 批次錄製 VisioCortex 全部 13 個認知訓練模組的「自動操作展示」影片
 *
 * 用法範例：
 *   npm run build
 *   node scripts/record-demos.mjs
 *   node scripts/record-demos.mjs --ratio landscape --theme light --locale en
 *   node scripts/record-demos.mjs --modules schulte,mot,stroop --mp4 --speed 1.4
 */

import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from '@playwright/test';

const ALL_MODULES = [
  'schulte',
  'mot',
  'tmt',
  'stroop',
  'flanker',
  'sdmt',
  'go-no-go',
  'task-switch',
  'dual-n-back',
  'corsi',
  'rsvp',
  'change-detection',
  'attention-reset',
];

const DEMO_DONE_BADGE = {
  'zh-TW': '展示完成',
  en: 'Demo Complete',
  ja: 'デモ完了',
  es: 'Demo completada',
};

const RATIOS = {
  shorts: {
    viewport: { width: 540, height: 960 },
    deviceScaleFactor: 1,
    videoSize: { width: 540, height: 960 },
  },
  landscape: {
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
    videoSize: { width: 1280, height: 720 },
  },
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
section[data-auto-demo-layout="done"] {
  position: fixed !important;
  inset: 0 !important;
  z-index: 100 !important;
  display: grid !important;
  grid-template-rows: minmax(0, 1fr) !important;
  padding: clamp(0.75rem, 3vmin, 1.5rem) !important;
  background: var(--surface-canvas) !important;
}
section[data-auto-demo-layout="done"] > :not([data-auto-demo-stage]) {
  display: none !important;
}
section[data-auto-demo-layout="done"] > [data-auto-demo-stage] {
  position: relative !important;
  min-inline-size: 0 !important;
  min-block-size: 0 !important;
  overflow: clip !important;
}
section[data-auto-demo-layout="done"] [data-auto-demo-content] {
  position: absolute !important;
  inset-block-start: 50% !important;
  inset-inline-start: 50% !important;
  inline-size: min(100%, 64rem) !important;
  transform: translate(-50%, -50%) scale(var(--auto-demo-scale, 1)) !important;
}
section[data-auto-demo-layout="playing"] [data-auto-demo-content],
section[data-auto-demo-layout="done"] [data-auto-demo-content] {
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
    fontScale: 'normal',
    ratio: 'shorts',
    modules: ALL_MODULES,
    out: null,
    url: 'http://localhost:4173',
    noServer: false,
    clean: true,
    mp4: false,
    speed: 1.0,
    tailMs: 600,
    maxWaitMs: 90_000,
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
      case '--font-scale':
        opts.fontScale = next;
        i++;
        break;
      case '--ratio':
        opts.ratio = next;
        i++;
        break;
      case '--modules':
        opts.modules = next.split(',').map((s) => s.trim()).filter(Boolean);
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
      case '--no-clean':
        opts.clean = false;
        break;
      case '--clean':
        opts.clean = true;
        break;
      case '--mp4':
        opts.mp4 = true;
        break;
      case '--speed':
        opts.speed = Number(next);
        i++;
        break;
      case '--tail-ms':
        opts.tailMs = Number(next);
        i++;
        break;
      case '--max-wait-ms':
        opts.maxWaitMs = Number(next);
        i++;
        break;
      default:
        throw new Error(`未知參數：${arg}（使用 --help 查看說明）`);
    }
  }

  if (!DEMO_DONE_BADGE[opts.locale]) {
    throw new Error(`不支援的語系：${opts.locale}（可用：${Object.keys(DEMO_DONE_BADGE).join(', ')}）`);
  }
  if (!['light', 'dark', 'eyecare'].includes(opts.theme)) {
    throw new Error(`不支援的主題：${opts.theme}（可用：light, dark, eyecare）`);
  }
  if (!['slate', 'graphite', 'sage', 'warm'].includes(opts.palette)) {
    throw new Error(`不支援的深色配色：${opts.palette}（可用：slate, graphite, sage, warm）`);
  }
  if (!['normal', 'large', 'xlarge'].includes(opts.fontScale)) {
    throw new Error(`不支援的字型縮放：${opts.fontScale}（可用：normal, large, xlarge）`);
  }
  if (!RATIOS[opts.ratio]) {
    throw new Error(`不支援的比例：${opts.ratio}（可用：shorts, landscape）`);
  }
  if (!Number.isFinite(opts.speed) || opts.speed <= 0) {
    throw new Error(`--speed 必須為大於 0 的數字，收到：${opts.speed}`);
  }
  const invalid = opts.modules.filter((m) => !ALL_MODULES.includes(m));
  if (invalid.length > 0) {
    throw new Error(`未知模組 ID：${invalid.join(', ')}\n可用：${ALL_MODULES.join(', ')}`);
  }

  if (!opts.out) {
    const suffix = opts.clean ? '-clean' : '';
    opts.out = path.join('recordings', `${opts.ratio}-${opts.locale}-${opts.theme}${suffix}`);
  }
  return opts;
}

function printHelp() {
  console.log(`
VisioCortex 自動操作展示批次錄製腳本

選項：
  --locale <zh-TW|en|ja|es>      介面語系（預設：zh-TW）
  --theme <light|dark|eyecare>   外觀主題（預設：dark）
  --palette <slate|graphite|sage|warm>  深色配色盤（預設：slate）
  --font-scale <normal|large|xlarge>    字型大小（預設：normal）
  --ratio <shorts|landscape>     影片比例：shorts=9:16 (1080x1920), landscape=16:9 (1280x720)（預設：shorts）
  --modules <id1,id2,...>        只錄製指定模組（預設：全部 13 個）
  --out <dir>                    輸出資料夾（預設：recordings/<ratio>-<locale>-<theme>）
  --url <baseUrl>                伺服器網址（預設：http://localhost:4173）
  --no-server                    不自動啟動 vite preview，直接使用 --url
  --mp4                          若已安裝 ffmpeg，自動裁切片頭並轉出 H.264 MP4
  --speed <multiplier>           轉出 MP4 時的倍速，例如 1.4（預設：1.0）
  --tail-ms <ms>                 展示完成後多停留的毫秒數（預設：1500）
  --max-wait-ms <ms>             單一模組最長等待毫秒數（預設：90000）
  --help, -h                     顯示此說明

全部模組 ID：
  ${ALL_MODULES.join(', ')}
`);
}

function findFfmpeg() {
  const sys = spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' });
  if (sys.status === 0) return { bin: 'ffmpeg', hasX264: true };

  // Fallback to Playwright's bundled ffmpeg-win64.exe (VP9 webm only)
  const localAppData = process.env.LOCALAPPDATA;
  if (localAppData) {
    const pwDir = path.join(localAppData, 'ms-playwright');
    if (fs.existsSync(pwDir)) {
      const dirs = fs.readdirSync(pwDir).filter((d) => d.startsWith('ffmpeg-')).sort().reverse();
      for (const d of dirs) {
        const candidate = path.join(pwDir, d, 'ffmpeg-win64.exe');
        if (fs.existsSync(candidate)) {
          return { bin: candidate, hasX264: false };
        }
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
  const child = spawn(
    process.execPath,
    [viteBin, 'preview', '--port', String(port), '--strictPort'],
    { stdio: ['ignore', 'pipe', 'pipe'] },
  );
  child.stderr.on('data', (chunk) => {
    const text = chunk.toString().trim();
    if (text) console.error(`[vite preview] ${text}`);
  });
  return child;
}

function convertToMp4(webmPath, mp4Path, trimStartSec, speed) {
  const args = [
    '-y',
    '-ss', trimStartSec.toFixed(2),
    '-i', webmPath,
    '-an',
  ];
  if (Math.abs(speed - 1.0) > 0.01) {
    args.push('-vf', `setpts=PTS/${speed.toFixed(3)}`);
  }
  args.push(
    '-c:v', 'libx264',
    '-pix_fmt', 'yuv420p',
    '-preset', 'medium',
    '-crf', '20',
    '-movflags', '+faststart',
    mp4Path,
  );
  const res = spawnSync('ffmpeg', args, { stdio: 'inherit' });
  if (res.status !== 0) {
    throw new Error(`ffmpeg 轉檔失敗（結束碼 ${res.status}）：${webmPath}`);
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    printHelp();
    return;
  }

  const ratioCfg = RATIOS[opts.ratio];
  const doneBadgeText = DEMO_DONE_BADGE[opts.locale];
  const outDir = path.resolve(opts.out);
  fs.mkdirSync(outDir, { recursive: true });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'visiocortex-demos-'));

  const ffmpegInfo = findFfmpeg();
  const ffmpegReady = Boolean(opts.mp4 && ffmpegInfo?.hasX264);
  if (opts.mp4 && !ffmpegReady) {
    console.warn('⚠️ 系統未安裝含 H.264 的 ffmpeg，將改輸出裁切完成的 .webm。');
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
    fontScale: opts.fontScale,
    ratio: opts.ratio,
    videoSize: ratioCfg.videoSize,
    speed: opts.speed,
    clips: [],
  };

  try {
    for (let idx = 0; idx < opts.modules.length; idx++) {
      const moduleId = opts.modules[idx];
      const prefix = String(ALL_MODULES.indexOf(moduleId) + 1).padStart(2, '0');
      const baseName = `${prefix}-${moduleId}`;
      console.log(`\n[${idx + 1}/${opts.modules.length}] 錄製：${baseName}`);

      const context = await browser.newContext({
        viewport: ratioCfg.viewport,
        deviceScaleFactor: ratioCfg.deviceScaleFactor,
        bypassCSP: opts.clean,
        recordVideo: {
          dir: tmpDir,
          size: ratioCfg.videoSize,
        },
        serviceWorkers: 'block',
      });

      const recordStartMs = Date.now();
      let trimStartSec = 0;
      let demoDurationSec = 0;
      let status = 'ok';
      let errorMessage = null;

      await context.addInitScript(
        ({ locale, theme, palette, fontScale }) => {
          localStorage.setItem('ct-locale', locale);
          localStorage.setItem('ct-theme', theme);
          localStorage.setItem('ct-dark-palette', palette);
          localStorage.setItem('ct-font-scale', fontScale);
        },
        {
          locale: opts.locale,
          theme: opts.theme,
          palette: opts.palette,
          fontScale: opts.fontScale,
        },
      );

      const page = await context.newPage();
      const video = page.video();

      const rawTempTarget = path.join(tmpDir, `${baseName}-raw.webm`);
      const trimmedTempTarget = path.join(tmpDir, `${baseName}-trimmed.webm`);
      const webmTarget = path.join(outDir, `${baseName}.webm`);
      let savedVideo = false;
      try {
        await page.goto(opts.url, { waitUntil: 'networkidle' });
        const launchBtn = page.locator(`#launch-${moduleId}`);
        await launchBtn.waitFor({ state: 'visible', timeout: 15_000 });
        await launchBtn.click();

        const autoDemoBtn = page.locator('[data-testid="btn-auto-demo"]');
        await autoDemoBtn.waitFor({ state: 'visible', timeout: 15_000 });
        if (opts.clean) {
          await page.addStyleTag({ content: CLEAN_CSS });
        }
        await page.waitForTimeout(200);

        trimStartSec = Math.max(0, (Date.now() - recordStartMs) / 1000);
        const demoStartMs = Date.now();
        await autoDemoBtn.click();

        const banner = page.locator('[data-testid="auto-demo-banner"]');
        await banner.waitFor({ state: 'attached', timeout: 10_000 });
        if (!opts.clean) {
          await banner.scrollIntoViewIfNeeded().catch(() => {});
        }

        await page.waitForFunction(
          (expectedText) => {
            const el = document.querySelector('[data-testid="auto-demo-banner"]');
            return Boolean(el && el.textContent && el.textContent.includes(expectedText));
          },
          doneBadgeText,
          { timeout: opts.maxWaitMs, polling: 250 },
        );

        demoDurationSec = (Date.now() - demoStartMs) / 1000;
        await page.waitForTimeout(opts.tailMs);
      } catch (err) {
        status = 'error';
        errorMessage = err instanceof Error ? err.message : String(err);
        console.error(`  ✗ 錄製失敗：${errorMessage}`);
      } finally {
        await page.close();
        if (video) {
          try {
            await video.saveAs(rawTempTarget);
            savedVideo = fs.existsSync(rawTempTarget);
          } catch (saveErr) {
            if (status === 'ok') {
              status = 'error';
              errorMessage = saveErr instanceof Error ? saveErr.message : String(saveErr);
              console.error(`  ✗ 儲存影片失敗：${errorMessage}`);
            }
          }
        }
        await context.close();
      }

      let trimmed = false;
      if (status === 'ok' && savedVideo) {
        if (opts.clean && ffmpegInfo) {
          const cutAt = trimStartSec + 0.2;
          const keepDuration = Math.max(1.0, demoDurationSec - 0.55);
          trimWebm(ffmpegInfo.bin, rawTempTarget, trimmedTempTarget, cutAt, keepDuration, opts.speed);
          fs.copyFileSync(trimmedTempTarget, webmTarget);
          trimmed = true;
        } else {
          fs.copyFileSync(rawTempTarget, webmTarget);
        }
      }

      let mp4Target = null;
      if (status === 'ok' && savedVideo && ffmpegReady) {
        mp4Target = path.join(outDir, `${baseName}.mp4`);
        const mp4Cut = trimmed ? 0 : trimStartSec;
        const mp4Speed = trimmed ? 1.0 : opts.speed;
        console.log(`  → 轉檔 MP4`);
        convertToMp4(webmTarget, mp4Target, mp4Cut, mp4Speed);
      }

      manifest.clips.push({
        moduleId,
        status,
        webm: savedVideo ? path.basename(webmTarget) : null,
        mp4: mp4Target ? path.basename(mp4Target) : null,
        trimmed,
        trimStartSec: trimmed ? 0 : Number(trimStartSec.toFixed(2)),
        demoDurationSec: Number(demoDurationSec.toFixed(2)),
        error: errorMessage,
      });

      if (status === 'ok' && savedVideo) {
        console.log(`  ✓ 完成：${path.basename(webmTarget)}（展示約 ${demoDurationSec.toFixed(1)}s${trimmed ? '，已自動裁掉前導介面' : `，前導 ${trimStartSec.toFixed(1)}s`}）`);
      }
    }
  } finally {
    await browser.close();
    if (serverChild) {
      serverChild.kill();
    }
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  const manifestPath = path.join(outDir, 'manifest.json');
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');
  console.log(`\n全部完成！輸出目錄：${outDir}`);
  console.log(`清單與裁切時間戳：${manifestPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
