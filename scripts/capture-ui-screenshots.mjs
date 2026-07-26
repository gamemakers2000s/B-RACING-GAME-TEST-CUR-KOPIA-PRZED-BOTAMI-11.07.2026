import { chromium } from 'playwright';
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const RESOLUTIONS = [
  { name: 'small', width: 640, height: 360 },
  { name: 'medium', width: 836, height: 470 },
  { name: 'large', width: 1031, height: 580 },
];

const PROJECT_DIR = path.resolve(__dirname, '..');
const OUTPUT_DIR = path.resolve('C:\\Users\\Norbert\\Downloads\\LIVE RACING GAME', 'ui-screenshots');

// Ensure output directory exists
if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

// Helper to start the preview server
function startServer() {
  return new Promise((resolve, reject) => {
    const nodeExe = process.execPath;
    const viteBin = path.resolve(PROJECT_DIR, 'node_modules', 'vite', 'bin', 'vite.js');
    const proc = spawn(
      nodeExe,
      [viteBin, 'preview', '--mode', 'standalone', '--host', '127.0.0.1', '--port', '4173', '--strictPort'],
      {
        cwd: PROJECT_DIR,
        stdio: 'pipe',
      }
    );
function startServer() {
  return new Promise((resolve, reject) => {
    const proc = spawn(
      'node',
      [path.resolve(PROJECT_DIR, 'node_modules', 'vite', 'bin', 'vite.js'), 'preview', '--mode', 'standalone', '--host', '127.0.0.1', '--port', '4173', '--strictPort'],
      {
        cwd: PROJECT_DIR,
        stdio: 'pipe',
        shell: true,
      }
    );

    let resolved = false;
    const timeout = setTimeout(() => {
      if (!resolved) {
        resolved = true;
        proc.kill();
        reject(new Error('Server start timeout'));
      }
    }, 30000);

    const onData = (data) => {
      const str = data.toString();
      console.log('[server]', str.trim());
      if (str.includes('4173') || str.includes('Local:') || str.includes('ready') || str.includes('http://')) {
        if (!resolved) {
          resolved = true;
          clearTimeout(timeout);
          // Give it a moment to fully bind
          setTimeout(() => resolve(proc), 1500);
        }
      }
    };

    proc.stdout.on('data', onData);
    proc.stderr.on('data', onData);

    proc.on('error', (err) => {
      if (!resolved) {
        resolved = true;
        clearTimeout(timeout);
        reject(err);
      }
    });

    proc.on('exit', (code) => {
      if (!resolved) {
        resolved = true;
        clearTimeout(timeout);
        reject(new Error(`Server exited with code ${code}`));
      }
    });
  });
}

async function stabilizeUi(page, viewport) {
  await page.setViewportSize({ width: viewport.width, height: viewport.height });
  await page.evaluate(() => document.fonts.ready);
  await page.addStyleTag({
    content: `
      #editor-link,
      .perf-overlay,
      .lap-reset,
      .control-hint { display: none !important; }
      body > canvas { visibility: hidden !important; }
      .lobby__backdrop { backdrop-filter: none !important; }
      * { caret-color: transparent !important; }
    `,
  });
}

async function freezeGameLoop(page) {
  await page.evaluate(() => {
    const app = window.__GAME_DEBUG__?._app;
    if (app?._raf) {
      window.cancelAnimationFrame(app._raf);
      app._raf = 0;
    }
  });
}

async function freezeLobbyCanvases(page) {
  await page.evaluate(() => {
    for (const canvas of document.querySelectorAll('.lobby-screen:not([hidden]) canvas')) {
      const image = document.createElement('img');
      for (const attribute of canvas.attributes) {
        if (attribute.name !== 'width' && attribute.name !== 'height') {
          image.setAttribute(attribute.name, attribute.value);
        }
      }
      image.src = canvas.toDataURL('image/png');
      image.alt = '';
      image.style.width = `${canvas.clientWidth}px`;
      image.style.height = `${canvas.clientHeight}px`;
      canvas.replaceWith(image);
    }
  });
}

async function screenshot(page, name, viewport, selector = null) {
  const filename = `${name}_${viewport.name}_${viewport.width}x${viewport.height}.png`;
  const filepath = path.join(OUTPUT_DIR, filename);

  await page.evaluate(() => new Promise((resolve) => {
    window.requestAnimationFrame(() => window.requestAnimationFrame(resolve));
  }));

  if (selector) {
    const element = await page.locator(selector).first();
    await element.screenshot({ path: filepath });
  } else {
    await page.screenshot({ path: filepath, fullPage: false });
  }

  console.log(`Saved: ${filename}`);
  return filepath;
}

async function captureAll() {
  const server = await startServer();
  console.log('Preview server started on http://127.0.0.1:4173');

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
  });

  try {
    for (const resolution of RESOLUTIONS) {
      console.log(`\n--- Capturing at ${resolution.name}: ${resolution.width}x${resolution.height} ---`);

      // 1. Lobby
      {
        const page = await context.newPage();
        await page.addInitScript(() => localStorage.setItem('racing.settings.audioMuted', 'true'));
        await page.goto('http://127.0.0.1:4173/?test=0');
        await page.waitForSelector('[data-testid="lobby"]', { state: 'visible', timeout: 30000 });
        await stabilizeUi(page, resolution);
        await freezeGameLoop(page);
        await freezeLobbyCanvases(page);
        await screenshot(page, 'ui-lobby', resolution);
        await page.close();
      }

      // 2. Vehicle Picker
      {
        const page = await context.newPage();
        await page.addInitScript(() => localStorage.setItem('racing.settings.audioMuted', 'true'));
        await page.goto('http://127.0.0.1:4173/?test=0');
        await page.waitForSelector('[data-testid="lobby"]', { state: 'visible', timeout: 30000 });
        await stabilizeUi(page, resolution);
        await freezeGameLoop(page);
        await freezeLobbyCanvases(page);
        await page.getByTestId('lobby-status-vehicle').click();
        await page.waitForSelector('[data-testid="vehicle-picker"]', { state: 'visible', timeout: 5000 });
        await screenshot(page, 'ui-vehicle-picker', resolution);
        await page.close();
      }

      // 3. Track Select
      {
        const page = await context.newPage();
        await page.addInitScript(() => localStorage.setItem('racing.settings.audioMuted', 'true'));
        await page.goto('http://127.0.0.1:4173/?test=0');
        await page.waitForSelector('[data-testid="lobby"]', { state: 'visible', timeout: 30000 });
        await stabilizeUi(page, resolution);
        await freezeGameLoop(page);
        await freezeLobbyCanvases(page);
        await page.getByTestId('lobby-open-tracks').click();
        await page.waitForSelector('[data-testid="lobby-tracks"]', { state: 'visible', timeout: 5000 });
        await freezeLobbyCanvases(page);
        await screenshot(page, 'ui-track-select', resolution);
        await page.close();
      }

      // 4. Race HUD with minimap
      {
        const page = await context.newPage();
        await page.goto('http://127.0.0.1:4173/?mode=race&opponents=3&laps=3');
        await page.waitForFunction(() => window.__GAME_READY__ === true, { timeout: 30000 });
        // Step game forward
        for (let i = 0; i < 120; i++) {
          await page.evaluate(() => {
            const app = window.__GAME_DEBUG__?._app;
            if (app?.clock) app.clock.tick(1 / 60);
          });
        }
        await stabilizeUi(page, resolution);
        await freezeGameLoop(page);
        await screenshot(page, 'ui-race-hud', resolution);
        await page.close();
      }

      // 5. Pause Menu
      {
        const page = await context.newPage();
        await page.goto('http://127.0.0.1:4173/?mode=race&opponents=3');
        await page.waitForFunction(() => window.__GAME_READY__ === true, { timeout: 30000 });
        await stabilizeUi(page, resolution);
        await page.getByTestId('pause-toggle').click();
        await page.waitForSelector('[data-testid="pause-menu"]', { state: 'visible', timeout: 5000 });
        await screenshot(page, 'ui-pause', resolution, '.pause-menu__panel');
        await page.close();
      }

      // 6. Settings Menu
      {
        const page = await context.newPage();
        await page.goto('http://127.0.0.1:4173/?mode=race&opponents=3');
        await page.waitForFunction(() => window.__GAME_READY__ === true, { timeout: 30000 });
        await stabilizeUi(page, resolution);
        await page.getByTestId('settings-open').click();
        await page.waitForSelector('.settings-menu__panel', { state: 'visible', timeout: 5000 });
        await screenshot(page, 'ui-settings', resolution, '.settings-menu__panel');
        await page.close();
      }

      // 7. Race Results
      {
        const page = await context.newPage();
        await page.goto('http://127.0.0.1:4173/?mode=race&opponents=1&laps=2&difficulty=medium');
        await page.waitForFunction(() => window.__GAME_READY__ === true, { timeout: 30000 });
        await stabilizeUi(page, resolution);
        // Step a bit
        for (let i = 0; i < 30; i++) {
          await page.evaluate(() => {
            const app = window.__GAME_DEBUG__?._app;
            if (app?.clock) app.clock.tick(1 / 60);
          });
        }
        await page.evaluate(() => window.__GAME_DEBUG__.completeRaceLapForTest());
        await page.waitForSelector('[data-testid="race-results"]', { state: 'visible', timeout: 10000 });
        await screenshot(page, 'ui-race-results', resolution, '.race-results__panel');
        await page.close();
      }

      // 8. Sprint Results
      {
        const page = await context.newPage();
        await page.goto('http://127.0.0.1:4173/?track=sprint-straight&mode=solo');
        await page.waitForFunction(() => window.__GAME_READY__ === true, { timeout: 30000 });
        await stabilizeUi(page, resolution);
        await page.evaluate(() => {
          const app = window.__GAME_DEBUG__._app;
          const track = app.trackNavigation;
          const before = track.sampleAtS(track.length - 0.5);
          app.lapTimer.running = true;
          app.lapTimer.currentLapTime = 6.4;
          app.lapTimer.nextCheckpointIndex = app.lapTimer.checkpointGates.length;
          app.playerEntity.resetToPose({
            position: [before.position.x, 0.5, before.position.z],
            angle: Math.atan2(before.tangent.x, before.tangent.z),
          });
        });
        await page.evaluate(() => {
          const app = window.__GAME_DEBUG__._app;
          if (app?.clock) app.clock.tick(1 / 60);
        });
        await page.evaluate(() => {
          const app = window.__GAME_DEBUG__._app;
          const finish = app.trackNavigation.sampleAtS(app.trackNavigation.length);
          app.playerEntity.resetToPose({
            position: [finish.position.x, 0.5, finish.position.z],
            angle: Math.atan2(finish.tangent.x, finish.tangent.z),
          });
        });
        await page.evaluate(() => {
          const app = window.__GAME_DEBUG__._app;
          if (app?.clock) app.clock.tick(1 / 60);
        });
        await page.waitForSelector('[data-testid="sprint-results"]', { state: 'visible', timeout: 10000 });
        await screenshot(page, 'ui-sprint-results', resolution, '.race-results__panel');
        await page.close();
      }
    }

    console.log('\nAll screenshots captured successfully!');
    console.log(`Output directory: ${OUTPUT_DIR}`);
  } catch (err) {
    console.error('Error during capture:', err);
    process.exitCode = 1;
  } finally {
    await browser.close();
    server.kill();
    console.log('Server stopped.');
  }
}

captureAll().catch((err) => {
  console.error(err);
  process.exit(1);
});
