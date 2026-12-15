import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {Readable} from 'node:stream';
import {fileURLToPath} from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const AUDIO_BASE = 'https://seerah-worker.1dark2006darkaoui.workers.dev/';

const ALLOWED_AUDIO_FILES = new Set([
  '001 - العالم قبل الإسلام.mp3',
  '002 - مولد النبي وبداية شبابه.mp3',
  '003 - 01 - وصف النبي صلي الله عليه وسلم وزواجه من السيدة خديجة.mp3',
  '003 - 02 - وصف النبي صلي الله عليه وسلم وزواجه من السيدة خديجة.mp3',
  '004 - نزول الوحي علي النبي والدعوة السرية بمكة.mp3',
  '005 - بداية الجهر بالدعوة.mp3',
  '006 - بداية فترة استضعاف المسلمين في مكة والهجرة إلي الحبشة.mp3',
  '007 - إسلام عمر بن الخطاب ووفاة أبو طالب عم النبي.mp3',
  '008 - عام الحزن ورحلة النبي إلي الطائف.mp3',
  '009 - رحلة الإسراء والمعراج.mp3',
  '010 - الطواف علي القبائل وبيعة العقبة الأولي.mp3',
  '011 - أحداث الهجرة إلي المدينة.mp3',
  '012 - بداية العهد المدني وتأسيس مدينة للمسلمين.mp3',
  '013 - مجتمع المدينة ومفهوم الجهاد في سبيل الله.mp3',
  '014 - غزوة بدر.mp3',
  '015 - أحداث ما بين بدر وأحد.mp3',
  '016 - غزوة أحد.mp3',
  '017 - حادثة الإفك.mp3',
  '018 - غزوة الخندق.mp3',
  '019 - صلح الحديبية.mp3',
  '020 - غزوة خيبر.mp3',
  '021 - أحداث ما قبل فتح مكة.mp3',
  '022 - فتح مكة.mp3',
  '023 - غزوة حنين وحصار الطائف.mp3',
  '024 - غزوة تبوك.mp3',
  '025 - وفاة النبي.mp3',
]);

async function startServer() {
  const app = express();

  app.get('/api/audio', async (req, res) => {
    const file = typeof req.query.file === 'string' ? req.query.file : '';
    if (!ALLOWED_AUDIO_FILES.has(file)) {
      res.status(400).json({error: 'Requested audio file is not valid.'});
      return;
    }

    const upstreamUrl = new URL(encodeURIComponent(file), AUDIO_BASE).href;
    const controller = new AbortController();

    res.on('close', () => {
      if (!res.writableEnded) {
        controller.abort();
      }
    });

    try {
      const headers = new Headers();
      if (typeof req.headers.range === 'string' && req.headers.range.trim()) {
        headers.set('Range', req.headers.range);
      }

      const upstream = await fetch(upstreamUrl, {
        headers,
        signal: controller.signal,
      });

      if (!upstream.ok && upstream.status !== 206) {
        res.status(upstream.status).json({error: 'Failed to fetch upstream audio.'});
        return;
      }

      res.status(upstream.status);
      for (const headerName of [
        'content-type',
        'content-length',
        'content-range',
        'accept-ranges',
        'etag',
      ]) {
        const value = upstream.headers.get(headerName);
        if (value) {
          res.setHeader(headerName, value);
        }
      }
      if (!upstream.headers.get('content-type')) {
        res.setHeader('Content-Type', 'audio/mpeg');
      }
      res.setHeader('Cache-Control', 'public, max-age=86400');

      if (!upstream.body) {
        res.end();
        return;
      }

      const nodeStream = Readable.fromWeb(upstream.body as Parameters<typeof Readable.fromWeb>[0]);
      nodeStream.on('error', () => {
        if (!res.headersSent) {
          res.status(502).end();
        } else {
          res.end();
        }
      });
      nodeStream.pipe(res);
    } catch (error) {
      if (controller.signal.aborted) {
        return;
      }
      console.error('Audio proxy error:', error);
      if (!res.headersSent) {
        res.status(502).json({error: 'Unable to download audio file.'});
      }
    }
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Not found');
      }
    });
  } else {
    const {createServer: createViteServer} = await import('vite');
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrDisabled ? false : true,
        ws: {server: httpServer},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Asseerah server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
