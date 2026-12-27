// Writes the landing page into dist/index.html, so search engines, AI assistants and slow phones get the
// text without running the app. Runs at the end of `npm run build`. The app then replaces this copy.
import { readFileSync, writeFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { LandingPage } from '../src/pages/Landing';

const FILE = 'dist/index.html';
const SLOT = '<div id="root"></div>';

const page = renderToStaticMarkup(<LandingPage go={() => {}} />);
const html = readFileSync(FILE, 'utf8');
if (html.split(SLOT).length !== 2) throw new Error(`${FILE} must contain ${SLOT} exactly once`);
if (!page.includes('Understand')) throw new Error('The landing page came out without its headline');

writeFileSync(FILE, html.replace(SLOT, () => `<div id="root"><div id="prerendered">${page}</div></div>`));
console.log(`Landing page written into ${FILE} (${Math.round(page.length / 1024)} kB)`);
