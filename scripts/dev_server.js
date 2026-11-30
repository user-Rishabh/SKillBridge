/**
 * SkillBridge Local Dev Server
 * Serves static files with cleanUrls + /notes/:topicId rewrites,
 * and runs /api/ask and /api/ai serverless handlers locally using .env.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const PORT = parseInt(process.env.PORT || '3000', 10);

function loadEnv() {
  const envPath = path.join(ROOT_DIR, '.env');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if ((val.startsWith("'") && val.endsWith("'")) || (val.startsWith('"') && val.endsWith('"'))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp'
};

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', chunk => chunks.push(chunk));
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

function wrapRes(nodeRes) {
  let statusCode = 200;
  return {
    status(code) {
      statusCode = code;
      return this;
    },
    json(payload) {
      nodeRes.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
      nodeRes.end(JSON.stringify(payload));
      return this;
    }
  };
}

function resolveStaticFile(urlPathname) {
  let cleanPath = decodeURIComponent(urlPathname.split('?')[0]);

  if (cleanPath === '/' || cleanPath === '') {
    return path.join(ROOT_DIR, 'index.html');
  }

  // Rewrite /notes, /tests, /videos, /my-notes, /placement to dashboard.html
  if (
    cleanPath === '/notes' || cleanPath.startsWith('/notes/') ||
    cleanPath === '/tests' || cleanPath.startsWith('/tests/') ||
    cleanPath === '/videos' || cleanPath.startsWith('/videos/') ||
    cleanPath === '/placement' || cleanPath.startsWith('/placement/') ||
    cleanPath === '/my-notes'
  ) {
    return path.join(ROOT_DIR, 'dashboard.html');
  }

  // Block direct browser access to server-only aptitude question banks
  if (cleanPath.startsWith('/content/aptitude/')) {
    return null;
  }

  const candidate = path.normalize(path.join(ROOT_DIR, cleanPath));
  if (!candidate.startsWith(ROOT_DIR)) return null; // prevent path traversal

  if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
    return candidate;
  }

  // Clean URL support (e.g. /onboarding -> /onboarding.html, /dashboard -> /dashboard.html)
  const htmlCandidate = candidate + '.html';
  if (fs.existsSync(htmlCandidate) && fs.statSync(htmlCandidate).isFile()) {
    return htmlCandidate;
  }

  return null;
}

loadEnv();

const askHandler = require('../api/ask.js');
const aiHandler = fs.existsSync(path.join(ROOT_DIR, 'api/ai.js')) ? require('../api/ai.js') : null;
const resumeAnalyzeHandler = require('../api/resume/analyze.js');
const journeyStatusHandler = require('../api/journey/status.js');
const foundationStartHandler = require('../api/foundation/start.js');
const foundationAnswerHandler = require('../api/foundation/answer.js');
const foundationAdvanceHandler = require('../api/foundation/advance.js');
const foundationReviewHandler = require('../api/foundation/review.js');
const interviewStartHandler = require('../api/interview/start.js');
const interviewNextTurnHandler = require('../api/interview/next-turn.js');
const interviewTurnsHandler = require('../api/interview/turns.js');
const interviewEndHandler = require('../api/interview/end.js');
const interviewHealthHandler = require('../api/interview/health.js');

const API_ROUTES = {
  '/api/ask': askHandler,
  '/api/ai': aiHandler,
  '/api/resume/analyze': resumeAnalyzeHandler,
  '/api/journey/status': journeyStatusHandler,
  '/api/foundation/start': foundationStartHandler,
  '/api/foundation/answer': foundationAnswerHandler,
  '/api/foundation/advance': foundationAdvanceHandler,
  '/api/foundation/review': foundationReviewHandler,
  '/api/interview/start': interviewStartHandler,
  '/api/interview/next-turn': interviewNextTurnHandler,
  '/api/interview/turns': interviewTurnsHandler,
  '/api/interview/end': interviewEndHandler,
  '/api/interview/health': interviewHealthHandler
};

const server = http.createServer(async (req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  // API routes
  const apiHandler = API_ROUTES[urlPath];
  if (apiHandler) {
    if (req.method === 'POST' || req.method === 'PATCH' || req.method === 'PUT') {
      try {
        req.body = await readJsonBody(req);
      } catch (e) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Invalid JSON body' }));
        return;
      }
    } else {
      req.body = {};
    }

    const wrapped = wrapRes(res);
    await apiHandler(req, wrapped);
    return;
  }

  // Static files
  const filePath = resolveStaticFile(req.url || '/');
  if (!filePath) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    'Cache-Control': 'no-store'
  });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, () => {
  console.log(`✅ SkillBridge dev server running at http://localhost:${PORT}`);
});
