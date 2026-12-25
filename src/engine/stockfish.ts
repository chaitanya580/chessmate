// Thin, promise-based wrapper around Stockfish 16 (WASM, single-threaded) running in a Web Worker.
// All evaluations are converted to White's point of view so the rest of the app never has to flip signs.

import { mateToCp, type Analysis, type EngineLine } from 'chess-move-explainer';

type Job = { fen: string; depth: number; movetime: number; multipv: number; resolve: (a: Analysis) => void; reject: (e: unknown) => void };

class StockfishEngine {
  private worker: Worker;
  private ready: Promise<void>;
  private queue: Job[] = [];
  private current: Job | null = null;
  private lines = new Map<number, EngineLine & { depth: number }>();
  private failed: string | null = null;

  constructor() {
    this.worker = new Worker('/stockfish/stockfish-nnue-16-single.js');
    this.ready = new Promise((resolve, reject) => {
      const onMsg = (e: MessageEvent) => {
        if (typeof e.data === 'string' && e.data.startsWith('readyok')) {
          this.worker.removeEventListener('message', onMsg);
          resolve();
        }
      };
      this.worker.addEventListener('message', onMsg);
      this.worker.addEventListener('error', (err) => {
        this.failed = String(err.message ?? err);
        reject(err);
      });
    });
    this.worker.addEventListener('message', (e) => this.onLine(String(e.data)));
    this.send('uci');
    this.send('setoption name Hash value 32');
    this.send('isready');
  }

  private send(cmd: string) {
    this.worker.postMessage(cmd);
  }

  analyse(fen: string, opts: { depth?: number; movetime?: number; multipv?: number } = {}): Promise<Analysis> {
    if (this.failed) return Promise.reject(new Error(this.failed));
    return new Promise((resolve, reject) => {
      this.queue.push({ fen, depth: opts.depth ?? 13, movetime: opts.movetime ?? 1500, multipv: opts.multipv ?? 1, resolve, reject });
      void this.pump();
    });
  }

  private async pump() {
    if (this.current || !this.queue.length) return;
    try {
      await this.ready;
    } catch (e) {
      this.queue.splice(0).forEach((j) => j.reject(e));
      return;
    }
    if (this.current || !this.queue.length) return;
    const job = this.queue.shift()!;
    this.current = job;
    this.lines.clear();
    this.send(`setoption name MultiPV value ${job.multipv}`);
    this.send(`position fen ${job.fen}`);
    this.send(`go depth ${job.depth} movetime ${job.movetime}`);
  }

  private onLine(line: string) {
    const job = this.current;
    if (!job) return;
    if (line.startsWith('info') && line.includes(' pv ')) {
      const depth = Number(/ depth (\d+)/.exec(line)?.[1] ?? 0);
      const mpv = Number(/ multipv (\d+)/.exec(line)?.[1] ?? 1);
      const cpM = / score cp (-?\d+)/.exec(line);
      const mateM = / score mate (-?\d+)/.exec(line);
      const pv = line.split(' pv ')[1].trim().split(/\s+/);
      const whiteToMove = job.fen.split(' ')[1] === 'w';
      const sign = whiteToMove ? 1 : -1;
      let cp = 0;
      let mate: number | null = null;
      if (mateM) {
        mate = Number(mateM[1]) * sign;
        cp = mateToCp(mate);
      } else if (cpM) {
        cp = Number(cpM[1]) * sign;
      }
      this.lines.set(mpv, { cp, mate, pv, depth });
    } else if (line.startsWith('bestmove')) {
      const best = line.split(' ')[1];
      const lines = [...this.lines.entries()].sort((a, b) => a[0] - b[0]).map(([, l]) => l);
      const depth = lines[0]?.depth ?? 0;
      job.resolve({
        fen: job.fen,
        depth,
        lines: lines.map(({ cp, mate, pv }) => ({ cp, mate, pv })),
        bestMove: best && best !== '(none)' ? best : null,
      });
      this.current = null;
      void this.pump();
    }
  }
}

let engine: StockfishEngine | null = null;
export function getEngine() {
  if (!engine) engine = new StockfishEngine();
  return engine;
}
