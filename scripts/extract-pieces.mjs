// Extracts cburnett piece SVGs (BSD/GPL/GFDL, Colin M.L. Burnett) from chessground into a TS module.
import { readFileSync, writeFileSync } from 'node:fs';
const css = readFileSync('node_modules/chessground/assets/chessground.cburnett.css', 'utf8');
const re = /piece\.(\w+)\.(white|black)\s*\{\s*background-image:\s*url\('([^']+)'\)/g;
const map = { pawn: 'p', knight: 'n', bishop: 'b', rook: 'r', queen: 'q', king: 'k' };
const out = {};
for (const m of css.matchAll(re)) out[(m[2] === 'white' ? 'w' : 'b') + map[m[1]]] = m[3];
writeFileSync('src/assets/pieces.ts',
  '// cburnett piece set by Colin M.L. Burnett (BSD licence), via chessground.\n' +
  'export const PIECE_IMG: Record<string, string> = ' + JSON.stringify(out, null, 1) + ';\n');
console.log(Object.keys(out).length, 'pieces');
