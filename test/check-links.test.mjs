import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { gone, check } from '../scripts/check-links.mjs';

assert.ok(gone(404) && gone(410) && gone('nohost'));
assert.ok(!gone(200) && !gone(429) && !gone(503) && !gone('error'), 'busy or slow servers never count as gone');

// A local server: /ok answers, /gone is 404, /nohead refuses HEAD but answers GET, /busy is 503.
const srv = createServer((q, r) => { r.statusCode = q.url === '/ok' ? 200 : q.url === '/gone' ? 404 : q.url === '/nohead' ? (q.method === 'HEAD' ? 405 : 200) : 503; r.end(); });
await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
const b = `http://127.0.0.1:${srv.address().port}`;
const dead = await check(['/ok', '/gone', '/nohead', '/busy'].map(p => b + p));
assert.deepEqual([...dead], [b + '/gone']);
srv.close();
console.log('ok');
