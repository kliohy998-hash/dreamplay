import type { MiniSpec, Template, VoteOption, Scenario } from './types.ts';
import { checkAll } from './safety.ts';
import { flowFromPrompt, flowSafetyParts, normalizeFlow } from './flow.ts';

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
  festa: ['🎉','🎂','🎈','🪅','🍭','🎁'], roleta: ['🎡','🎯','🏆','🎲','⭐','🔮'],
};
const ALLOWED: Template[] = ['catch','quiz','story','memory','clicker','wheel','vote','gift','reflex','choice','flow'];

export function localBuild(p: GenParams): { title: string; description: string; spec: MiniSpec } {
  const rnd = mulberry(p.seed);
  const lower = p.prompt.toLowerCase();
  let items = [...DEFAULT_ITEMS];
  for (const k of Object.keys(TOPICS)) if (lower.includes(k)) { items = TOPICS[k]; break; }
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
  const rot = Math.floor(rnd() * 4);
  questions.forEach(q => { const ans = q.options[q.answer]; const arr = [...q.options]; arr.splice(q.answer, 1); arr.splice(rot % 4, 0, ans); q.answer = arr.indexOf(ans); q.options = arr; });
  const story = [
    { id: 'start', text: `${p.character} acorda e vê: "${p.prompt.slice(0, 90)}". O que faz primeiro?`, choices: [{ label: 'Explorar o lugar', next: 'explore' }, { label: 'Falar com um amigo', next: 'friend' }] },
    { id: 'explore', text: 'No caminho encontra itens brilhantes e um desafio divertido.', choices: [{ label: 'Aceitar o desafio', next: 'end_good' }, { label: 'Voltar para casa', next: 'end_home' }] },
    { id: 'friend', text: 'Um amigo conta um segredo: praticar todo dia ajuda a vencer.', choices: [{ label: 'Praticar bastante', next: 'end_good' }, { label: 'Descansar um pouco', next: 'end_home' }] },
    { id: 'end_good', text: 'Fim feliz! Você concluiu a história e ganhou pontos de aventura.', choices: [] },
    { id: 'end_home', text: 'Você voltou para casa. A aventura pode recomeçar quando quiser!', choices: [] },
  ];
  const wheelLabels = [items[0], items[1], items[2], items[3], items[4] || '🎯', items[5] || '⭐'];
  const votePool = ['🚀 Aventura no espaço', '🌊 Fundo do mar', '🏰 Castelo encantado', '🌈 Cidade colorida', '❄️ Montanha de neve', '🎡 Parque de diversões', '🌋 Ilha vulcânica', '🎨 Mundo de arte'];
  const vstart = Math.floor(rnd() * 4);
  const votes: VoteOption[] = [0, 1, 2, 3].map(i => ({
    label: votePool[(vstart + i) % votePool.length],
    votes: 4 + Math.floor(rnd() * 36),
  }));
  const scenarios: Scenario[] = [
    { text: `${p.character} chegou em um lugar novo: "${p.prompt.slice(0, 70)}". O que fazer primeiro?`, options: [{ label: 'Explorar com calma', mood: 8 }, { label: 'Chamar os amigos', mood: 14 }, { label: 'Descansar um pouco', mood: -4 }] },
    { text: 'Apareceu um desafio brilhante no caminho. E agora?', options: [{ label: 'Aceitar o desafio', mood: 12 }, { label: 'Pedir ajuda', mood: 6 }, { label: 'Desistir por hoje', mood: -10 }] },
    { text: 'Você achou um item especial guardado. Qual a melhor ideia?', options: [{ label: 'Guardar para depois', mood: 6 }, { label: 'Usar agora', mood: 10 }, { label: 'Compartilhar com a turma', mood: 16 }] },
    { text: 'O dia está acabando. Como terminar a aventura?', options: [{ label: 'Comemorar com amigos', mood: 14 }, { label: 'Dormir cedo', mood: 4 }, { label: 'Planejar amanhã', mood: 8 }] },
  ];
  return {
    title: title.slice(0, 60),
    description: p.prompt.slice(0, 180),
    spec: {
      template: p.template, color1: p.color1, color2: p.color2, character: p.character,
      speed: p.speed, targetScore: p.targetScore, levels: p.levels,
      items: items.slice(0, 8), questions, story,
      wheel: wheelLabels, votes,
      giftMessage: `Surpresa! ${p.prompt.slice(0, 120)} — que essa criação te faça sorrir!`,
      giftEmoji: items[0] || '🎁',
      scenarios,
      flow: flowFromPrompt(p.prompt),
    },
  };
}

function strArr(v: unknown, fallback: string[], max: number): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').map((s) => s.slice(0, 60)).slice(0, max) : fallback;
}

/** Preenche campos novos de specs salvas na 1.0.0 (migracao) sem perder o que ja existe. */
export function normalizeSpec(raw: MiniSpec): MiniSpec {
  const fallback = localBuild({ prompt: 'miniapp dreamplay', category: 'Jogos', template: 'catch', character: raw.character || '🚀', color1: raw.color1 || '#7c3aed', color2: raw.color2 || '#ec4899', speed: 1, targetScore: 10, levels: 3, seed: 7 }).spec;
  const template = ALLOWED.includes(raw.template) ? raw.template : 'catch';
  const votesOk = Array.isArray(raw.votes) && raw.votes.length >= 2 && raw.votes.every(v => v && typeof v.label === 'string' && typeof v.votes === 'number');
  const scenOk = Array.isArray(raw.scenarios) && raw.scenarios.length >= 2 && raw.scenarios.every(s => s && typeof s.text === 'string' && Array.isArray(s.options) && s.options.length >= 2);
  return {
    ...fallback, ...raw, template,
    items: Array.isArray(raw.items) && raw.items.length >= 4 ? raw.items : fallback.items,
    questions: Array.isArray(raw.questions) && raw.questions.length >= 2 ? raw.questions : fallback.questions,
    story: Array.isArray(raw.story) && raw.story.some(s => s.id === 'start') ? raw.story : fallback.story,
    wheel: Array.isArray(raw.wheel) && raw.wheel.length >= 4 ? raw.wheel.slice(0, 8) : fallback.wheel,
    votes: votesOk ? raw.votes.slice(0, 4) : fallback.votes,
    giftMessage: typeof raw.giftMessage === 'string' && raw.giftMessage.trim() ? raw.giftMessage.slice(0, 240) : fallback.giftMessage,
    giftEmoji: typeof raw.giftEmoji === 'string' && raw.giftEmoji.trim() ? raw.giftEmoji.slice(0, 4) : fallback.giftEmoji,
    scenarios: scenOk ? raw.scenarios.slice(0, 5) : fallback.scenarios,
    flow: normalizeFlow((raw as Partial<MiniSpec>).flow, 'minha ideia brilhante'),
  };
}

function sanitizeSpec(raw: unknown, p: GenParams): MiniSpec | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const tpl = r.template;
  const template = ALLOWED.includes(tpl as Template) ? (tpl as Template) : p.template;
  const local = localBuild(p);
  const items = strArr(r.items, local.spec.items, 8);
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
  const wheel = strArr(r.wheel, local.spec.wheel, 8);
  const votesRaw = Array.isArray(r.votes) ? r.votes : [];
  const votes: VoteOption[] = votesRaw.slice(0, 4).map((v: unknown) => {
    const o = (v || {}) as Record<string, unknown>;
    const n = typeof o.votes === 'number' && isFinite(o.votes) ? Math.max(0, Math.min(9999, Math.floor(o.votes))) : 0;
    return { label: String(o.label || 'Opção').slice(0, 60), votes: n };
  });
  const scenRaw = Array.isArray(r.scenarios) ? r.scenarios : [];
  const scenarios: Scenario[] = scenRaw.slice(0, 5).map((s: unknown) => {
    const o = (s || {}) as Record<string, unknown>;
    const opts = Array.isArray(o.options) ? o.options.slice(0, 3).map((c: unknown) => {
      const co = (c || {}) as Record<string, unknown>;
      const mood = typeof co.mood === 'number' && isFinite(co.mood) ? Math.max(-20, Math.min(20, Math.round(co.mood))) : 5;
      return { label: String(co.label || 'Escolher').slice(0, 60), mood };
    }) : [];
    return { text: String(o.text || 'O que acontece agora?').slice(0, 240), options: opts.length >= 2 ? opts : local.spec.scenarios[0].options };
  });
  return {
    template, color1: p.color1, color2: p.color2,
    character: typeof r.character === 'string' && r.character.trim() ? r.character.slice(0, 4) : p.character,
    speed: p.speed, targetScore: p.targetScore, levels: p.levels,
    items: items.length >= 4 ? items : local.spec.items,
    questions: questions.length >= 2 ? questions : local.spec.questions,
    story: story.length >= 2 && story.some((s) => s.id === 'start') ? story : local.spec.story,
    wheel: wheel.length >= 4 ? wheel : local.spec.wheel,
    votes: votes.length >= 2 ? votes : local.spec.votes,
    giftMessage: typeof r.giftMessage === 'string' && r.giftMessage.trim() ? r.giftMessage.slice(0, 240) : local.spec.giftMessage,
    giftEmoji: typeof r.giftEmoji === 'string' && r.giftEmoji.trim() ? r.giftEmoji.slice(0, 4) : local.spec.giftEmoji,
    scenarios: scenarios.length >= 2 ? scenarios : local.spec.scenarios,
    flow: template === 'flow' ? normalizeFlow(r.flow, p.prompt) : local.spec.flow,
  };
}

export interface AiResult { title: string; description: string; spec: MiniSpec; origin: 'ia_pollinations' | 'local_sem_ia'; note: string }

export async function generateWithAI(p: GenParams): Promise<AiResult> {
  const blocked = checkAll([p.prompt]);
  if (blocked) throw new Error(blocked);
  const instruction = [
    'Voce vai criar a especificacao de um miniapp infantil seguro (para criancas de 12 anos, sem violencia, sem conteudo adulto).',
    'Responda SOMENTE com JSON valido, sem markdown, com as chaves: title, description, template, character, items, questions, story, wheel, votes, giftMessage, giftEmoji, scenarios.',
    'template deve ser um de: catch, quiz, story, memory, clicker, wheel, vote, gift, reflex, choice, flow.',
    'items: array de 4 a 8 emojis curtos. wheel: array de 4 a 8 opcoes curtas da roleta. votes: array com label e votes (numero). giftMessage: texto curto de surpresa, giftEmoji: 1 emoji. scenarios: array com text e options (label e mood de -20 a 20).',
    'questions: array com q, options (4 textos curtos), answer (indice 0-3). story: array com id, text curto, choices com label e next (ids da historia, primeiro id "start", termine com nos sem choices).',
    'Se template for flow, inclua tambem flow com nodes (id,kind,label,x,y,text,options,keyword,points,pointsMode,operation) e edges (id,from,to,label) ligando input ate output; kinds permitidos: input,text,ai,transform,condition,choice,chance,points,memory,output.',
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
    const bad = checkAll([String(parsed.title || ''), String(parsed.description || ''), p.prompt, String(parsed.giftMessage || ''), ...spec.votes.map(v => v.label), ...spec.scenarios.map(s => s.text), ...flowSafetyParts(spec.flow)]);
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
