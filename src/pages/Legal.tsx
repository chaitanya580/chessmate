// Privacy policy, terms and refund policy. Keep these true to what the app does: update them whenever
// a new service starts receiving user data.
import { LEGAL_PATHS, type LegalPath } from '../lib/legal';
import { cx } from '../ui/primitives';

const EMAIL = 'chaitanyakoduri2005@gmail.com';
const UPDATED = '30 December 2026';

const PAGES: Record<LegalPath, { nav: string; title: string; intro: string; sections: [string, string[]][] }> = {
  '/privacy': {
    nav: 'Privacy', title: 'Privacy policy',
    intro: 'ChessMate is an independent chess-learning app run from India. This page says what we store, why, and how to have it removed.',
    sections: [
      ['If you play as a guest', ['Your games, lesson stars, puzzles and settings are saved only in your own browser. Clearing your browser data deletes them.']],
      ['If you create an account', [
        'We store your email address, your display name if you give one, your finished games with their reviews, and your lesson stars. We use them to sign you in and to show your progress on your other devices.',
        'Your password is handled by our account provider and stored only in scrambled (hashed) form. We cannot see it.',
      ]],
      ['If you send feedback', ['We store your answers, your first name if you give one, and whether we may quote you. We use them to improve ChessMate, and we quote them only if you ticked the box. Email us to have yours deleted.']],
      ['Page counts, product events and crash reports', [
        'We count page visits and a small number of product events with Vercel Web Analytics, which does not use cookies or identify you. The events tell us, in aggregate, whether people reach a first coached move, finish games and send feedback. They include only coarse details such as the opponent level or game outcome, never your name, email address, feedback text, game link or moves.',
        'If the app crashes, it sends us the error message, the technical trace and which screen you were on. We do not attach your name, email or games.',
      ]],
      ['Who processes data for us', [
        'Supabase hosts accounts, saved progress and feedback answers, in Mumbai, India. Vercel hosts the website, the page counts and the crash reports. Google Fonts delivers the fonts, so Google receives your IP address when the page loads.',
        'The AI coach is optional and only works when you are signed in. When it is available, it sends the facts about your move and any question you type to an AI provider, Groq or Anthropic, to write an answer. You can turn off AI wording in Settings. Please do not type personal details into your questions.',
        'We do not sell your data or show advertising.',
      ]],
      ['Children', ['If you are under 18, please ask a parent or guardian to create the account and agree to this policy for you. Playing as a guest needs no account.']],
      ['Your choices', [`Email ${EMAIL} to get a copy of your data, correct it, or delete your account and everything in it. You can also write to that address with any complaint.`]],
      ['Changes', ['If we change what we collect, we will update this page and its date.']],
    ],
  },
  '/terms': {
    nav: 'Terms', title: 'Terms of use',
    intro: 'By using ChessMate you agree to these terms.',
    sections: [
      ['The service', ['ChessMate is a learning tool. Its explanations come from a chess engine and automatic analysis. They can be wrong, and any rating shown is only an estimate.']],
      ['Fair use', ['Please do not try to break, overload or get around the limits of the service, access other people’s accounts, or use ChessMate to cheat in games elsewhere.']],
      ['Your account', ['Keep your password safe. You can stop using ChessMate at any time and ask us to delete your account. We may suspend accounts that break these terms.']],
      ['Availability', ['ChessMate is provided as it is. We try to keep it running and your progress safe, but we cannot promise that it will always be available or free of errors. Nothing here limits rights that the law gives you.']],
      ['Open-source parts', ['The chess engine is Stockfish 16, through stockfish.js, licensed under GPLv3. Its source code is at github.com/nmrugg/stockfish.js. The piece images are the cburnett set by Colin M.L. Burnett.']],
      ['Law and contact', [`These terms are governed by the laws of India. Questions: ${EMAIL}.`]],
    ],
  },
  '/refunds': {
    nav: 'Refunds', title: 'Refund policy',
    intro: 'ChessMate is free today. Nothing is for sale, so there is nothing to refund.',
    sections: [
      ['If paid plans launch', ['We will publish the prices, how to cancel and the refund terms on this page before anyone can pay.']],
      ['Contact', [`If you believe you were charged for ChessMate, email ${EMAIL}. We do not currently take payments.`]],
    ],
  },
};

export function LegalPage({ path, go }: { path: LegalPath; go: (p: string) => void }) {
  const page = PAGES[path];
  return (
    <article className="mx-auto max-w-2xl px-4 py-8 md:px-8">
      <nav className="mb-6 flex gap-2 text-sm" aria-label="Policies">
        {LEGAL_PATHS.map((p) => (
          <button key={p} onClick={() => go(p)} aria-current={p === path ? 'page' : undefined}
            className={cx('rounded-lg px-3 py-1.5', p === path ? 'bg-ink text-bg' : 'text-muted hover:text-ink')}>{PAGES[p].nav}</button>
        ))}
      </nav>
      <h1 className="display text-3xl">{page.title}</h1>
      <p className="mt-1 text-sm text-muted">Last updated {UPDATED}</p>
      <p className="mt-5">{page.intro}</p>
      {page.sections.map(([title, paras]) => (
        <section key={title} className="mt-7">
          <h2 className="font-semibold">{title}</h2>
          {paras.map((t) => <p key={t} className="mt-2 break-words leading-relaxed text-muted">{t}</p>)}
        </section>
      ))}
    </article>
  );
}
