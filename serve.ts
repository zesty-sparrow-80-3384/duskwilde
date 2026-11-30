// Duskwilde — dev server. Serves game/ on localhost so the game can be
// played and screenshotted in desktop Chrome. Not part of the hand-in.
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), 'game');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };
const PORT = Number(process.env.PORT || 8123);

createServer((req, res) => {
  let path = (req.url || '/').split('?')[0];
  if (path === '/') path = '/index.html';
  if (path === '/favicon.ico') { res.writeHead(204); res.end(); return; }
  const file = join(ROOT, path);
  if (!file.startsWith(ROOT) || !existsSync(file) || !statSync(file).isFile()) {
    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end('not found');
    return;
  }
  res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' });
  res.end(readFileSync(file));
}).listen(PORT, () => console.log('Duskwilde at http://localhost:' + PORT + '/'));
