// Copies the Stockfish WASM build into /public so it can run as a Web Worker.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
const src = 'node_modules/stockfish/src';
if (!existsSync(src)) { console.log('stockfish not installed yet'); process.exit(0); }
mkdirSync('public/stockfish', { recursive: true });
for (const f of readdirSync(src)) {
  if (/^stockfish-nnue-16-single\.(js|wasm)$/.test(f)) writeFileSync(`public/stockfish/${f}`, readFileSync(`${src}/${f}`));
}
console.log('Stockfish copied to public/stockfish');
