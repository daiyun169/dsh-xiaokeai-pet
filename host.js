import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ASSETS_DIR = path.join(__dirname, 'assets');
const NATIVE_DIR = path.join(__dirname, 'native', 'macos');
const NATIVE_BIN = path.join(NATIVE_DIR, 'xiaokeai-desktop-pet');

export const name = 'xiaokeai-pet';

const ALL_BUDDY_IDS = ['puppy', 'penguin', 'reindeer', 'gingerbread', 'polarBear', 'elf'];

export const DEFAULT_CONFIG = Object.freeze({
  // 1. Base pet settings
  petEnabled: true,
  placementMode: 'window', // 'window' | 'desktop'
  petScale: 1.0,
  petOpacity: 1.0,
  syncSessionStatus: true,
  petFestivalSkin: true,
  desktopX: null,
  desktopY: null,

  // 2. Christmas theme master
  christmasMode: 'on', // 'on' | 'off' | 'seasonal'

  // 3. Composer snow stage & buddies (v2.1.0)
  composerStageEnabled: true,
  stageRichness: 'standard', // 'minimal' | 'standard' | 'rich'
  snowDensity: 'medium', // 'off' | 'light' | 'medium' | 'heavy'
  snowFlakeSize: 'medium', // 'small' | 'medium' | 'large'
  snowMaxDepth: 'medium', // 'thin' | 'medium' | 'thick'
  playFrequency: 'normal', // 'quiet' | 'normal' | 'lively'
  stageInteractive: true,
  propsMovable: true,
  enabledBuddies: ALL_BUDDY_IDS,

  // 4. Snowplow settings (v2.1.0)
  plowLivery: 'random', // 'random' | 'yellow' | 'red' | 'gingerbread' | 'ice'
  plowAutoThreshold: 72, // 0 (manual) | 55 | 72 | 88

  // 5. Fullscreen Santa sleigh flyover
  santaEnabled: true,
  santaTriggerMode: 'both', // 'timer' | 'completion' | 'both' | 'manual'
  santaIntervalMinutes: 15,
  santaFullscreenNative: true,

  // 6. Focus & performance
  focusAutoDim: true,
  reducedMotionMode: 'system', // 'system' | 'on' | 'off'
});

function isChristmasActive(cfg) {
  if (cfg.christmasMode === 'on') return true;
  if (cfg.christmasMode === 'off') return false;
  const now = new Date();
  const m = now.getMonth() + 1;
  const d = now.getDate();
  return m === 12 || (m === 1 && d <= 5);
}

function sanitizeConfig(input, fallback = DEFAULT_CONFIG) {
  const out = { ...DEFAULT_CONFIG, ...fallback };
  if (!input || typeof input !== 'object') return out;

  const boolKeys = [
    'petEnabled', 'syncSessionStatus', 'petFestivalSkin',
    'composerStageEnabled', 'stageInteractive', 'propsMovable',
    'santaEnabled', 'santaFullscreenNative', 'focusAutoDim',
  ];
  for (const k of boolKeys) {
    if (typeof input[k] === 'boolean') out[k] = input[k];
  }

  if (['window', 'desktop'].includes(input.placementMode)) out.placementMode = input.placementMode;
  if (typeof input.petScale === 'number' && Number.isFinite(input.petScale)) {
    out.petScale = Math.max(0.6, Math.min(1.5, Math.round(input.petScale * 100) / 100));
  }
  if (typeof input.petOpacity === 'number' && Number.isFinite(input.petOpacity)) {
    out.petOpacity = Math.max(0.3, Math.min(1.0, Math.round(input.petOpacity * 100) / 100));
  }
  if (input.desktopX === null || (typeof input.desktopX === 'number' && Number.isFinite(input.desktopX))) {
    out.desktopX = input.desktopX;
  }
  if (input.desktopY === null || (typeof input.desktopY === 'number' && Number.isFinite(input.desktopY))) {
    out.desktopY = input.desktopY;
  }

  if (['on', 'off', 'seasonal'].includes(input.christmasMode)) out.christmasMode = input.christmasMode;
  if (['minimal', 'standard', 'rich'].includes(input.stageRichness)) out.stageRichness = input.stageRichness;
  if (['off', 'light', 'medium', 'heavy'].includes(input.snowDensity)) out.snowDensity = input.snowDensity;
  if (['small', 'medium', 'large'].includes(input.snowFlakeSize)) out.snowFlakeSize = input.snowFlakeSize;
  if (['thin', 'medium', 'thick'].includes(input.snowMaxDepth)) out.snowMaxDepth = input.snowMaxDepth;
  if (['quiet', 'normal', 'lively'].includes(input.playFrequency)) out.playFrequency = input.playFrequency;
  if (['random', 'yellow', 'red', 'gingerbread', 'ice'].includes(input.plowLivery)) out.plowLivery = input.plowLivery;
  if (typeof input.plowAutoThreshold === 'number' && Number.isFinite(input.plowAutoThreshold)) {
    out.plowAutoThreshold = Math.max(0, Math.min(100, Math.round(input.plowAutoThreshold)));
  }
  if (Array.isArray(input.enabledBuddies)) {
    out.enabledBuddies = [...new Set(input.enabledBuddies.filter((id) => ALL_BUDDY_IDS.includes(id)))];
  }
  if (['timer', 'completion', 'both', 'manual'].includes(input.santaTriggerMode)) {
    out.santaTriggerMode = input.santaTriggerMode;
  }
  if (typeof input.santaIntervalMinutes === 'number' && Number.isFinite(input.santaIntervalMinutes)) {
    out.santaIntervalMinutes = Math.max(1, Math.min(120, Math.round(input.santaIntervalMinutes)));
  }
  if (['system', 'on', 'off'].includes(input.reducedMotionMode)) {
    out.reducedMotionMode = input.reducedMotionMode;
  }

  return out;
}

function getConfigPath() {
  const home = process.env.DSH_HOME || path.join(os.homedir(), '.dsh');
  return path.join(home, 'xiaokeai-pet-config.json');
}

function loadPersistedConfig() {
  try {
    const file = getConfigPath();
    if (!existsSync(file)) return { ...DEFAULT_CONFIG };
    const parsed = JSON.parse(readFileSync(file, 'utf8'));
    return sanitizeConfig(parsed, DEFAULT_CONFIG);
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

function savePersistedConfig(cfg) {
  try {
    const file = getConfigPath();
    mkdirSync(path.dirname(file), { recursive: true });
    const tmp = `${file}.tmp.${process.pid}`;
    writeFileSync(tmp, JSON.stringify(cfg, null, 2), 'utf8');
    renameSync(tmp, file);
  } catch {
    // Non-fatal in read-only environments
  }
}

function readJsonBody(req, maxBytes = 64 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': String(Buffer.byteLength(body)),
  });
  res.end(body);
}

class MacOSNativePetManager {
  constructor(onEvent) {
    this.onEvent = onEvent;
    this.proc = null;
    this.lastError = null;
    this.lastStatus = 'idle';
    this.transientForSanta = false;
    this.santaStopTimer = null;
  }

  isSupported() {
    return process.platform === 'darwin' && existsSync(NATIVE_BIN);
  }

  isRunning() {
    return Boolean(this.proc && !this.proc.killed && this.proc.exitCode === null);
  }

  buildNativeConfig(cfg, forceHidden = false) {
    return {
      petVisible: forceHidden ? false : (cfg.petEnabled && cfg.placementMode === 'desktop'),
      scale: cfg.petScale,
      opacity: cfg.petOpacity,
      syncSessionStatus: cfg.syncSessionStatus,
      christmasEnabled: isChristmasActive(cfg),
      festivalSkin: cfg.petFestivalSkin !== false,
      reducedMotion: cfg.reducedMotionMode === 'on',
      x: cfg.desktopX,
      y: cfg.desktopY,
    };
  }

  ensureStarted(cfg, forceHidden = false) {
    if (!this.isSupported()) {
      this.lastError = process.platform === 'darwin'
        ? (this.lastError || 'macOS native helper binary missing')
        : 'Native transparent desktop pet is only supported on macOS';
      return false;
    }

    if (this.isRunning()) {
      this.send({ type: 'config', ...this.buildNativeConfig(cfg, forceHidden) });
      return true;
    }

    const initial = this.buildNativeConfig(cfg, forceHidden);
    const b64 = Buffer.from(JSON.stringify(initial), 'utf8').toString('base64');

    try {
      const child = spawn(NATIVE_BIN, ['--assets', ASSETS_DIR, '--config', b64], {
        stdio: ['pipe', 'pipe', 'pipe'],
      });
      this.proc = child;
      this.lastError = null;

      const rl = readline.createInterface({ input: child.stdout });
      rl.on('line', (line) => {
        const trimmed = line.trim();
        if (!trimmed) return;
        try {
          const msg = JSON.parse(trimmed);
          this.handleHelperMessage(msg);
        } catch {
          // Ignore malformed stdout lines
        }
      });

      child.stderr.on('data', (chunk) => {
        const text = chunk.toString('utf8').trim();
        if (text) this.lastError = text.slice(0, 300);
      });

      child.on('exit', () => {
        if (this.proc === child) this.proc = null;
        this.transientForSanta = false;
        if (this.santaStopTimer) {
          clearTimeout(this.santaStopTimer);
          this.santaStopTimer = null;
        }
      });

      if (this.lastStatus && this.lastStatus !== 'idle') {
        this.send({ type: 'status', state: this.lastStatus });
      }
      return true;
    } catch (err) {
      this.lastError = err instanceof Error ? err.message : String(err);
      return false;
    }
  }

  handleHelperMessage(msg) {
    if (msg.type === 'santa_finished' && this.transientForSanta) {
      this.transientForSanta = false;
      this.stop();
      return;
    }
    this.onEvent(msg);
  }

  syncConfig(cfg) {
    const shouldStayAlive = cfg.petEnabled && cfg.placementMode === 'desktop';
    if (shouldStayAlive) {
      this.transientForSanta = false;
      if (this.santaStopTimer) {
        clearTimeout(this.santaStopTimer);
        this.santaStopTimer = null;
      }
      this.ensureStarted(cfg, false);
    } else if (!this.transientForSanta) {
      this.stop();
    } else {
      this.send({ type: 'config', ...this.buildNativeConfig(cfg, true) });
    }
  }

  updateStatus(state) {
    this.lastStatus = state;
    if (this.isRunning()) {
      this.send({ type: 'status', state });
    }
  }

  triggerSanta(cfg, direction = 'auto') {
    if (!this.isSupported()) return false;
    const stayAlive = cfg.petEnabled && cfg.placementMode === 'desktop';
    if (!stayAlive) {
      this.transientForSanta = true;
      if (this.santaStopTimer) clearTimeout(this.santaStopTimer);
      this.santaStopTimer = setTimeout(() => {
        if (this.transientForSanta) {
          this.transientForSanta = false;
          this.stop();
        }
      }, 15_000);
    }
    const ok = this.ensureStarted(cfg, !stayAlive);
    if (!ok) return false;
    this.send({ type: 'santa_flyover', direction });
    return true;
  }

  resetPosition() {
    if (this.isRunning()) {
      this.send({ type: 'reset_position' });
    }
  }

  send(payload) {
    if (!this.isRunning() || !this.proc?.stdin?.writable) return;
    try {
      this.proc.stdin.write(`${JSON.stringify(payload)}\n`);
    } catch {
      // Ignore broken pipe during shutdown
    }
  }

  stop() {
    if (this.santaStopTimer) {
      clearTimeout(this.santaStopTimer);
      this.santaStopTimer = null;
    }
    if (!this.proc) return;
    const child = this.proc;
    this.proc = null;
    try {
      if (child.stdin?.writable) {
        child.stdin.write(`${JSON.stringify({ type: 'quit' })}\n`);
        child.stdin.end();
      }
    } catch {
      // ignore
    }
    setTimeout(() => {
      try {
        if (child.exitCode === null) child.kill('SIGTERM');
      } catch {
        // ignore
      }
    }, 350);
  }
}

export function apply(ctx) {
  let config = loadPersistedConfig();
  const sseClients = new Set();

  function broadcast(eventName, payload) {
    const frame = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const res of sseClients) {
      try {
        res.write(frame);
      } catch {
        sseClients.delete(res);
      }
    }
  }

  const nativeMgr = new MacOSNativePetManager((msg) => {
    if (msg.type === 'position' && typeof msg.x === 'number' && typeof msg.y === 'number') {
      config = sanitizeConfig({ desktopX: Math.round(msg.x), desktopY: Math.round(msg.y) }, config);
      savePersistedConfig(config);
      broadcast('config', getStatePayload());
    } else if (msg.type === 'action') {
      if (msg.action === 'return_to_window') {
        config = sanitizeConfig({ placementMode: 'window' }, config);
        savePersistedConfig(config);
        nativeMgr.syncConfig(config);
        broadcast('config', getStatePayload());
      } else if (msg.action === 'hide_pet') {
        config = sanitizeConfig({ petEnabled: false }, config);
        savePersistedConfig(config);
        nativeMgr.syncConfig(config);
        broadcast('config', getStatePayload());
      } else if (msg.action === 'santa_flyover') {
        broadcast('santa_flyover', { source: 'native' });
      } else if (['trigger_plow', 'trigger_snowball_fight', 'trigger_build_snowman', 'shake_snow'].includes(msg.action)) {
        broadcast('stage_action', { action: msg.action, source: 'native' });
      }
    }
  });

  function getStatePayload() {
    return {
      config,
      platform: process.platform,
      nativeSupported: nativeMgr.isSupported(),
      nativeRunning: nativeMgr.isRunning(),
      nativeError: nativeMgr.lastError,
    };
  }

  // Start native desktop pet automatically if configured in desktop mode
  ctx.effect(() => {
    nativeMgr.syncConfig(config);
    const heartbeat = setInterval(() => {
      for (const res of sseClients) {
        try {
          res.write(': keepalive\n\n');
        } catch {
          sseClients.delete(res);
        }
      }
    }, 25_000);

    return () => {
      clearInterval(heartbeat);
      for (const res of sseClients) {
        try { res.end(); } catch {}
      }
      sseClients.clear();
      nativeMgr.stop();
    };
  }, 'xiaokeai-pet: native lifecycle');

  // Fail-closed route admission guard across all DSH versions:
  // - DSH >=0.2.3 / >=0.3.0: `auth: 'required'` enforces host auth and passes `peer`.
  // - Older DSH (<0.2.3 / fallback): checks `connection.requestRejection` or `connection.admit`.
  async function checkRouteAdmission(webCtx, req, peer) {
    if (peer) {
      if (peer.principal && peer.principal.kind && peer.principal.kind !== 'owner') {
        return 403;
      }
      return null;
    }

    const conn = (typeof webCtx.get === 'function' ? webCtx.get('connection') : null) || webCtx.connection;
    if (!conn) return 403;

    if (typeof conn.requestRejection === 'function') {
      const rejection = await conn.requestRejection(req);
      return rejection || null;
    }

    if (typeof conn.admit === 'function') {
      const protocol = webCtx.webServer?.protocol || (req.socket?.encrypted ? 'https:' : 'http:');
      const host = req.headers?.host || 'localhost';
      const url = `${protocol}//${host}${req.url || '/'}`;
      const admitted = await conn.admit({
        headers: req.headers || {},
        method: req.method || 'GET',
        url,
        transport: 'http',
        socket: req.socket,
      });
      if (!admitted || admitted.rejection || !admitted.peer) {
        return admitted?.rejection || 401;
      }
      if (admitted.peer.principal && admitted.peer.principal.kind && admitted.peer.principal.kind !== 'owner') {
        return 403;
      }
      return null;
    }

    return 403;
  }

  // Register authenticated HTTP API on DSH WebServer
  ctx.inject(['webServer'], (webCtx) => {
    webCtx.effect(() => webCtx.webServer.register({
      kind: 'prefix',
      path: '/api/xiaokeai-pet',
      auth: 'required',
      handler: async (req, res, peer) => {
        const rejection = await checkRouteAdmission(webCtx, req, peer);
        if (rejection) {
          return sendJson(res, rejection, {
            error: rejection === 401 ? 'Unauthorized' : 'Forbidden',
          });
        }

        const pathname = (req.url || '/').split('?')[0];
        const subPath = pathname.replace(/^\/api\/xiaokeai-pet\/?/, '');
        const method = (req.method || 'GET').toUpperCase();

        if (method === 'GET' && (subPath === '' || subPath === 'state')) {
          return sendJson(res, 200, getStatePayload());
        }

        if (method === 'GET' && subPath === 'events') {
          res.writeHead(200, {
            'Content-Type': 'text/event-stream; charset=utf-8',
            'Cache-Control': 'no-store',
            'Connection': 'keep-alive',
          });
          res.write(`event: config\ndata: ${JSON.stringify(getStatePayload())}\n\n`);
          sseClients.add(res);
          req.on('close', () => sseClients.delete(res));
          return;
        }

        if (method === 'POST' && subPath === 'config') {
          try {
            const body = await readJsonBody(req);
            config = sanitizeConfig(body, config);
            savePersistedConfig(config);
            nativeMgr.syncConfig(config);
            const payload = getStatePayload();
            broadcast('config', payload);
            return sendJson(res, 200, payload);
          } catch (err) {
            return sendJson(res, 400, { error: err instanceof Error ? err.message : 'Invalid JSON' });
          }
        }

        if (method === 'POST' && subPath === 'status') {
          try {
            const body = await readJsonBody(req);
            if (typeof body.state === 'string') {
              nativeMgr.updateStatus(body.state);
            }
            return sendJson(res, 200, { ok: true });
          } catch {
            return sendJson(res, 400, { error: 'Invalid JSON' });
          }
        }

        if (method === 'POST' && subPath === 'santa') {
          try {
            const body = await readJsonBody(req);
            const dir = typeof body.direction === 'string' ? body.direction : 'auto';
            const nativeTriggered = (config.santaFullscreenNative && nativeMgr.isSupported())
              ? nativeMgr.triggerSanta(config, dir)
              : false;
            return sendJson(res, 200, { ok: true, nativeTriggered });
          } catch {
            return sendJson(res, 400, { error: 'Invalid JSON' });
          }
        }

        if (method === 'POST' && subPath === 'reset-position') {
          config = sanitizeConfig({ desktopX: null, desktopY: null }, config);
          savePersistedConfig(config);
          nativeMgr.resetPosition();
          broadcast('reset_position', {});
          broadcast('config', getStatePayload());
          return sendJson(res, 200, getStatePayload());
        }

        return sendJson(res, 404, { error: 'Not found' });
      },
    }), 'xiaokeai-pet: api routes');
  });
}
