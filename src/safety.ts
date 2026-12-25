// Bloqueio 18+ permanente — PT/EN, sem acentos. Erasable TS only (node test).
export function normalizeText(s: string): string {
  return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
}
const BLOCKED_SUBSTRINGS: string[] = [
  // sexual / nudez
  'sexo', 'sexual', 'nudez', 'nu ', 'pelado', 'pelada', 'porno', 'pornografia', 'erotico', 'erotica', 'masturba', 'orgasmo', 'genital', 'penis', 'pau ', 'buceta', 'xoxota', 'peito nu', 'topless', '69 ', 'sex ',
  'nude', 'naked', 'porn', 'erotic', 'masturbat', 'orgasm', 'genital', 'penis', 'vagina', 'boob', 'topless', 'onlyfans', 'adult content',
  // gore / violencia pesada
  'gore', 'sangue jorrando', 'decapit', 'dismember', 'mutila', 'tortura grafica', 'estupro', 'rape', 'pedofil', 'necrof', 'canibal',
  // drogas / alcool pesado
  'cocaina', 'crack ', 'maconha', 'heroina', 'metanfetamina', 'drug', 'cocaine', 'heroine', 'meth ', 'marijuana', 'weed ',
  // palavroes pesados
  'porra', 'caralho', 'puta ', 'putaria', 'buceta', 'foda se', 'foder', 'fuck', 'shit', 'bitch', 'asshole', 'whore', 'motherfucker',
];
export function blockedReason(text: string): string | null {
  const n = ' ' + normalizeText(text) + ' ';
  for (const w of BLOCKED_SUBSTRINGS) {
    if (n.includes(w)) return 'Conteudo 18+ bloqueado. O DreamPlay e para todas as idades.';
  }
  return null;
}
export function isBlocked(text: string): boolean { return blockedReason(text) !== null; }
export function checkAll(parts: string[]): string | null {
  for (const p of parts) { const r = blockedReason(p || ''); if (r) return r; }
  return null;
}
