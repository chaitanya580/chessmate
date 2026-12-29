import { useState, type FormEvent, type ReactNode } from 'react';
import { Check } from 'lucide-react';
import { Button, Segmented } from '../ui/primitives';
import { supabase } from '../lib/supabase';
import { trackProductEvent } from '../lib/analytics';

type Level = 'new' | 'beginner' | 'regular';
type Again = 'yes' | 'maybe' | 'no';

const FIELD = 'mt-2 w-full rounded-xl bg-surface px-3 py-2.5 ring-1 ring-line placeholder:text-muted/70';

function Question({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="font-medium">{label}</span>
      {hint && <span className="block text-sm text-muted">{hint}</span>}
      {children}
    </label>
  );
}

export function FeedbackPage({ go }: { go: (p: string) => void }) {
  const [level, setLevel] = useState<Level | ''>('');
  const [again, setAgain] = useState<Again | ''>('');
  const [quote, setQuote] = useState(false);
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error' | 'missing'>('idle');

  const send = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const text = (name: string) => String(data.get(name) ?? '').trim();
    if (!level || !again) return setState('missing');
    if (!supabase) return setState('error');
    setState('sending');
    const { error } = await supabase.from('feedback').insert({
      level, play_again: again, may_quote: quote,
      learned: text('learned'), confusing: text('confusing'), reason: text('reason'), first_name: text('name'),
    });
    if (!error) trackProductEvent('feedback_submitted', { level, playAgain: again, mayQuote: quote });
    setState(error ? 'error' : 'sent');
  };

  if (state === 'sent') {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center md:px-8">
        <Check size={32} className="mx-auto text-brand" aria-hidden="true" />
        <h1 className="display mt-3 text-3xl" role="status">Thank you, that really helps.</h1>
        <p className="mt-2 text-muted">I read every answer.</p>
        <Button variant="primary" size="lg" className="mt-6" onClick={() => go('/play')}>Play another game</Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-8 md:px-8">
      <h1 className="display text-3xl">How was ChessMate?</h1>
      <p className="mt-2 text-muted">Play a few moves first, then tell me what you honestly think. It takes about two minutes.</p>
      <Button className="mt-4" onClick={() => go('/play')}>Play first</Button>

      <form onSubmit={send} className="mt-8 space-y-7">
        <div>
          <p className="mb-2 font-medium">How well do you know chess?</p>
          <Segmented<Level | ''> label="Chess level" value={level} onChange={setLevel} options={[
            { value: 'new', label: 'New to it' }, { value: 'beginner', label: 'I know the moves' }, { value: 'regular', label: 'I play often' },
          ]} />
        </div>
        <Question label="What is one thing the coach explained to you?" hint="In your own words. “Nothing” is a fine answer.">
          <textarea name="learned" required maxLength={1000} rows={3} className={FIELD} />
        </Question>
        <Question label="What was confusing or annoying?">
          <textarea name="confusing" maxLength={1000} rows={3} className={FIELD} />
        </Question>
        <div>
          <p className="mb-2 font-medium">Would you play again this week?</p>
          <Segmented<Again | ''> label="Play again" value={again} onChange={setAgain} options={[
            { value: 'yes', label: 'Yes' }, { value: 'maybe', label: 'Maybe' }, { value: 'no', label: 'No' },
          ]} />
        </div>
        <Question label="Why?">
          <textarea name="reason" maxLength={1000} rows={2} className={FIELD} />
        </Question>
        <Question label="First name" hint="Optional.">
          <input name="name" maxLength={40} autoComplete="given-name" className={FIELD} />
        </Question>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" checked={quote} onChange={(e) => setQuote(e.target.checked)} className="mt-0.5 h-4 w-4" />
          <span>You may quote my answers, with my first name if I gave one, when presenting ChessMate.</span>
        </label>
        {state === 'missing' && <p role="alert" className="text-sm text-bad">Please choose your chess level and whether you would play again.</p>}
        {state === 'error' && <p role="alert" className="text-sm text-bad">That didn’t send. Please try again in a moment.</p>}
        <Button type="submit" variant="primary" size="lg" disabled={state === 'sending'}>{state === 'sending' ? 'Sending…' : 'Send'}</Button>
        <p className="text-xs text-muted">Please leave out private details. See the <a className="underline" href="#/privacy">privacy policy</a>.</p>
      </form>
    </div>
  );
}
