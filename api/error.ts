// Vercel Function: /api/error. Writes browser crash reports to the Vercel runtime logs.
// Anyone can call this, so it accepts little, stores nothing and returns nothing.
const clean = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max).replace(/[\u0000-\u0009\u000b-\u001f]/g, ' ') : '');

export async function POST(request: Request) {
  const raw = await request.text();
  if (raw.length > 4000) return new Response(null, { status: 413 });
  try {
    const b = JSON.parse(raw) as Record<string, unknown> | null;
    console.error('client-crash', JSON.stringify({ message: clean(b?.message, 300), screen: clean(b?.screen, 40), stack: clean(b?.stack, 2000) }));
  } catch {
    return new Response(null, { status: 400 });
  }
  return new Response(null, { status: 204 });
}
