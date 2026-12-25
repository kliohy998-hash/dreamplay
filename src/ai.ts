import type { MiniSpec, Template } from './types';
import { checkAll } from './safety';

export interface GenParams {
  prompt: string; category: string; template: Template;
  character: string; color1: string; color2: string;
  speed: number; targetScore: number; levels: number; seed: number;
}

function mulberry(seed: number) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DEFAULT_ITEMS = ['🚀','⭐','🍎','🎈','🐼','🌈','🍕','🎮'];
const TOPICS: Record<string, string[]> = {
  espaco: ['🚀','🪐','⭐','👽','🌙','☄️'], robo: ['🤖','🔋','⚙️','🛠️','💡','📡'],
  animal: ['🐼','🦊','🐸','🦉','🐢','🦄'], corrida: ['🏎️','🏁','🛞','💨','🏆','⏱️'],
  futebol: ['⚽','🥅','🏆','👕','📣','🎽'], pizza: ['🍕','🧀','🍅','🔥','👨‍🍳','🍄'],
  oceano: ['🐙','🦈','🐠','🌊','🐚','🦀'], magica: ['🧙','✨','🔮','🦄','🪄','🌟'],
  musica: ['🎵','🎸','🥁','🎤','🎧','🎹'], meme: ['😂','🤣','😎','🐸','💥','🤪'],
};

export function localBuild(p: GenParams): { title: string; description: string; spec: MiniSpec } {
  const rnd = mulberry(p.seed);
  const lower = p.prompt.toLowerCase();
  let items = [...DEFAULT_ITEMS];
  for (const k of Object.keys(TOPICS)) if (lower.includes(k)) { items = TOPICS[k]; break; }
  // embaralha deterministico pela seed
  for (let i = items.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [items[i], items[j]] = [items[j], items[i]]; }
  const words = p.prompt.trim().split(/\s+/).filter(Boolean);
  const titleWords = words.slice(0, 4).join(' ') || 'Minha criação';
  const title = titleWords.charAt(0).toUpperCase() + titleWords.slice(1);
  const questions = [
    { q: `Qual é o tema da sua criação?`, options: [p.prompt.slice(0, 28) || 'Minha ideia', 'Receitas de bolo', 'Horário de ônibus', 'Preço do dólar'], answer: 0 },
    { q: 'O que acontece quando você toca no personagem?', options: ['Ele ganha pontos', 'A tela apaga', 'O celular desliga', 'Nada acontece'], answer: 0 },
    { q: 'Para que serve o botão Reiniciar?', options: ['Começar de novo', 'Apagar o app', 'Comprar algo', 'Fechar a conta'], answer: 0 },
    { q: 'Quem pode jogar depois de publicar?', options: ['Qualquer pessoa no Explorar', 'Só o criador', 'Ninguém', 'Só com cartão'], answer: 0 },
  ];
  // rotaciona opcoes conforme seed para regenerar variar
  const rot = Math.floor(rnd() * 4);
  questions.forEach(q => { const ans = q.options[q.answer]; const arr = [...q.options]; arr.splice(q.answer, 1); arr.splice(rot % 4, 0, ans); q.answer = arr.indexOf(ans); q.options = arr; });
  const story = [
    { id: 'start', text: `${p.character} acorda e vê: "${p.prompt.slice(0, 90)}". O que faz primeiro?`, choices: [{ label: 'Explorar o lugar', next: 'explore' }, { label: 'Falar com um amigo', next: 'friend' }] },
    { id: 'explore', text: 'No caminho encontra itens brilhantes e um desafio divertido.', choices: [{ label: 'Aceitar o desafio', next: 'end_good' }, { label: 'Voltar para casa', next: 'end_home' }] },
    { id: 'friend', text: 'Um amigo conta um segredo: praticar todo dia ajuda a vencer.', choices: [{ label: 'Praticar bastante', next: 'end_good' }, { label: 'Descansar um pouco', next: 'end_home' }] },
    { id: 'end_good', text: 'Fim feliz! Você concluiu a história e ganhou pontos de aventura.', choices: [] },
    { id: 'end_home', text: 'Você voltou para casa. A aventura pode recomeçar quando quiser!', choices: [] },
  ];
  return {
    title: title.slice(0, 60),
    description: p.prompt.slice(0, 180),
    spec: {
      template: p.template, color1: p.color1, color2: p.color2, character: p.character,
      speed: p.speed, targetScore: p.targetScore, levels: p.levels,
      items: items.slice(0, 8), questions, story,
    },
  };
}

function sanitizeSpec(raw: unknown, p: GenParams): MiniSpec | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const tpl = r.template;
  const allowed: Template[] = ['catch', 'quiz', 'story', 'memory', 'clicker'];
  const template = allowed.includes(tpl as Template) ? (tpl as Template) : p.template;
  const strArr = (v: unknown, fallback: string[], max: number) =>
    Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').map((s) => s.slice(0, 40)).slice(0, max) : fallback;
  const items = strArr(r.items, DEFAULT_ITEMS, 8);
  const qsRaw = Array.isArray(r.questions) ? r.questions : [];
  const questions = qsRaw.slice(0, 6).map((q: unknown) => {
    const o = (q || {}) as Record<string, unknown>;
    const options = strArr(o.options, ['Sim', 'Não'], 4);
    const answer = typeof o.answer === 'number' && o.answer >= 0 && o.answer < options.length ? Math.floor(o.answer) : 0;
    return { q: String(o.q || 'Pergunta?').slice(0, 160), options: options.length >= 2 ? options : ['Sim', 'Não'], answer };
  });
  const storyRaw = Array.isArray(r.story) ? r.story : [];
  const story = storyRaw.slice(0, 10).map((n: unknown, i: number) => {
    const o = (n || {}) as Record<string, unknown>;
    const ch = Array.isArray(o.choices) ? o.choices.slice(0, 3).map((c: unknown) => {
      const co = (c || {}) as Record<string, unknown>;
      return { label: String(co.label || 'Continuar').slice(0, 60), next: String(co.next || 'start').slice(0, 40) };
    }) : [];
    return { id: String(o.id || (i === 0 ? 'start' : 'n' + i)).slice(0, 40), text: String(o.text || 'Continue a história.').slice(0, 300), choices: ch };
  });
  const local = localBuild(p);
  return {
    template, color1: p.color1, color2: p.color2,
    character: typeof r.character === 'string' && r.character.trim() ? r.character.slice(0, 4) : p.character,
    speed: p.speed, targetScore: p.targetScore, levels: p.levels,
    items: items.length >= 4 ? items : local.spec.items,
    questions: questions.length >= 2 ? questions : local.spec.questions,
    story: story.length >= 2 && story.some((s) => s.id === 'start') ? story : local.spec.story,
  };
}

export interface AiResult { title: string; description: string; spec: MiniSpec; origin: 'ia_pollinations' | 'local_sem_ia'; note: string }

export async function generateWithAI(p: GenParams): Promise<AiResult> {
  const blocked = checkAll([p.prompt]);
  if (blocked) throw new Error(blocked);
  const instruction = [
    'Voce vai criar a especificacao de um miniapp infantil seguro (para criancas de 12 anos, sem violencia, sem conteudo adulto).',
    'Responda SOMENTE com JSON valido, sem markdown, com as chaves: title, description, template, character, items, questions, story.',
    'template deve ser um de: catch, quiz, story, memory, clicker.',
    'items: array de 4 a 8 emojis curtos. questions: array com q, options (4 textos curtos), answer (indice 0-3). story: array com id, text curto, choices com label e next (ids da historia, primeiro id "start", termine com nos sem choices).',
    'Texto em portugues brasileiro. Ideia do usuario: ' + p.prompt,
    'Categoria: ' + p.category + '. Tipo preferido: ' + p.template + '.',
  ].join('\n');
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 45000);
    const res = await fetch('https://text.pollinations.ai/' + encodeURIComponent(instruction) + '?model=openai', { signal: ctrl.signal });
    clearTimeout(t);
    if (!res.ok) throw new Error('IA HTTP ' + res.status);
    const text = await res.text();
    const start = text.indexOf('{'); const end = text.lastIndexOf('}');
    if (start < 0 || end <= start) throw new Error('IA nao retornou JSON');
    const parsed = JSON.parse(text.slice(start, end + 1)) as Record<string, unknown>;
    const spec = sanitizeSpec(parsed, p);
    if (!spec) throw new Error('IA retornou especificacao invalida');
    const bad = checkAll([String(parsed.title || ''), String(parsed.description || ''), p.prompt]);
    if (bad) throw new Error(bad);
    return {
      title: String(parsed.title || 'Criação DreamPlay').slice(0, 60),
      description: String(parsed.description || p.prompt).slice(0, 180),
      spec, origin: 'ia_pollinations',
      note: 'Gerado por IA real (Pollinations, sem chave embutida). Revise antes de publicar.',
    };
  } catch (e) {
    const local = localBuild(p);
    return {
      title: local.title, description: local.description, spec: local.spec,
      origin: 'local_sem_ia',
      note: 'IA nao respondeu agora (' + (e instanceof Error ? e.message : 'erro de rede') + '). Usei o motor local do DreamPlay — rotulado SEM IA, nao e resposta de IA.',
    };
  }
}
