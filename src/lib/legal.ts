export const LEGAL_PATHS = ['/privacy', '/terms', '/refunds'] as const;
export type LegalPath = (typeof LEGAL_PATHS)[number];
export const isLegalPath = (p: string): p is LegalPath => (LEGAL_PATHS as readonly string[]).includes(p);
