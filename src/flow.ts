import type { FlowEdge, FlowNode, FlowNodeKind, FlowOperation, FlowPointsMode, FlowSpec } from './types.ts';

export const FLOW_NODE_KINDS: FlowNodeKind[] = [
  'input', 'text', 'ai', 'transform', 'condition', 'choice', 'chance', 'points', 'memory', 'output',
];

export const FLOW_NODE_META: Record<FlowNodeKind, { label: string; icon: string; hint: string }> = {
  input: { label: 'Entrada', icon: '⌨️', hint: 'Começo: pede um texto para quem joga' },
  text: { label: 'Texto', icon: '🔤', hint: 'Junta um texto fixo ao texto atual' },
  ai: { label: 'Ajuda da IA', icon: '✨', hint: 'Pede ajuda online; se cair, usa ajuda local rotulada' },
  transform: { label: 'Transformar', icon: '🌀', hint: 'Maiúsculas, minúsculas, inverter ou embaralhar palavras' },
  condition: { label: 'Condição', icon: '🔀', hint: 'Se o texto tiver a palavra-chave, vai por "sim"; senão, por "não"' },
  choice: { label: 'Escolha', icon: '👆', hint: 'Quem joga escolhe uma opção e o fluxo segue pela ligação dela' },
  chance: { label: 'Sorteio', icon: '🎲', hint: 'Escolhe uma saída ao acaso no jogo' },
  points: { label: 'Pontos', icon: '⭐', hint: 'Soma pontos fixos, pelo tamanho ou pelas palavras' },
  memory: { label: 'Memória', icon: '🧠', hint: 'Guarda o texto atual na memória do fluxo' },
  output: { label: 'Saída', icon: '🏁', hint: 'Fim: mostra o resultado final' },
};

const OPERATIONS: FlowOperation[] = ['upper', 'lower', 'reverse', 'shuffle'];
const POINTS_MODES: FlowPointsMode[] = ['fixed', 'length', 'words'];

export function uidFlow(prefix = 'n'): string {
  return prefix + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
}

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  const n = typeof v === 'number' && isFinite(v) ? v : fallback;
  return Math.max(min, Math.min(max, n));
}

function strSlice(v: unknown, max: number, fallback = ''): string {
  return typeof v === 'string' ? v.slice(0, max) : fallback;
}

function mkNode(partial: Partial<FlowNode> & { id: string; kind: FlowNodeKind }): FlowNode {
  return {
    label: FLOW_NODE_META[partial.kind].label,
    x: 20, y: 20, text: '', options: [], keyword: '', points: 1, pointsMode: 'fixed', operation: 'upper',
    ...partial,
  };
}

export function defaultFlowSpec(seedText = 'minha ideia brilhante'): FlowSpec {
  const seed = (seedText || 'minha ideia brilhante').trim().slice(0, 120) || 'minha ideia brilhante';
  const nodes: FlowNode[] = [
    mkNode({ id: 'in', kind: 'input', label: 'Sua ideia', x: 10, y: 16, text: seed }),
    mkNode({ id: 'ai', kind: 'ai', label: 'IA Turbinadora', x: 36, y: 16, text: 'Melhore esta ideia em uma frase curta, segura e animada. Responda só reformulando a ideia.' }),
    mkNode({ id: 'tr', kind: 'transform', label: 'Embaralhar palavras', x: 62, y: 16, operation: 'shuffle' }),
    mkNode({ id: 'cond', kind: 'condition', label: 'Tem a palavra-chave?', x: 86, y: 16, keyword: 'estrela' }),
    mkNode({ id: 'pts', kind: 'points', label: 'Pontos da ideia', x: 62, y: 44, points: 2, pointsMode: 'words' }),
    mkNode({ id: 'mem', kind: 'memory', label: 'Guardar na memória', x: 36, y: 44 }),
    mkNode({ id: 'out', kind: 'output', label: 'Resultado final', x: 86, y: 44 }),
  ];
  const edges: FlowEdge[] = [
    { id: 'e1', from: 'in', to: 'ai', label: '' },
    { id: 'e2', from: 'ai', to: 'tr', label: '' },
    { id: 'e3', from: 'tr', to: 'cond', label: '' },
    { id: 'e4', from: 'cond', to: 'pts', label: 'sim' },
    { id: 'e5', from: 'cond', to: 'mem', label: 'não' },
    { id: 'e6', from: 'pts', to: 'mem', label: '' },
    { id: 'e7', from: 'mem', to: 'out', label: '' },
  ];
  return { nodes, edges };
}

export function flowFromPrompt(prompt: string): FlowSpec {
  const clean = (prompt || '').trim().replace(/\s+/g, ' ').slice(0, 140);
  const flow = defaultFlowSpec(clean || 'minha ideia brilhante');
  const input = flow.nodes.find((n) => n.id === 'in');
  if (input) input.text = clean || 'minha ideia brilhante';
  const ai = flow.nodes.find((n) => n.id === 'ai');
  if (ai) ai.text = 'Melhore esta ideia de miniapp, curta e segura para 12 anos: ' + (clean || 'uma ideia brilhante');
  const cond = flow.nodes.find((n) => n.id === 'cond');
  if (cond) {
    const words = clean.toLowerCase().split(/[^a-zà-ú0-9]+/i).filter((w) => w.length >= 4);
    cond.keyword = words[0] || 'estrela';
    cond.label = 'Tem "' + cond.keyword + '"?';
  }
  return flow;
}

export function normalizeFlow(raw: unknown, seedText = 'minha ideia brilhante'): FlowSpec {
  const fallback = defaultFlowSpec(seedText);
  if (!raw || typeof raw !== 'object') return fallback;
  const r = raw as Record<string, unknown>;
  const rawNodes = Array.isArray(r.nodes) ? r.nodes : [];
  const seen = new Set<string>();
  const nodes: FlowNode[] = [];
  rawNodes.slice(0, 14).forEach((item, i) => {
    if (!item || typeof item !== 'object') return;
    const o = item as Record<string, unknown>;
    const kind = (FLOW_NODE_KINDS.includes(o.kind as FlowNodeKind) ? o.kind : 'text') as FlowNodeKind;
    let id = strSlice(o.id, 40, '').trim() || uidFlow('n');
    if (seen.has(id)) id = id + '-' + i;
    seen.add(id);
    const fb = fallback.nodes[i] || fallback.nodes[0];
    const options = Array.isArray(o.options)
      ? o.options.filter((x): x is string => typeof x === 'string').map((s) => s.trim().slice(0, 60)).filter(Boolean).slice(0, 6)
      : [];
    nodes.push({
      id,
      kind,
      label: strSlice(o.label, 44, FLOW_NODE_META[kind].label).trim() || FLOW_NODE_META[kind].label,
      x: clampNum(o.x, 7, 93, fb ? fb.x : 20 + i * 8),
      y: clampNum(o.y, 9, 53, fb ? fb.y : 18 + (i % 3) * 14),
      text: strSlice(o.text, 260),
      options: options.length ? options : kind === 'choice' ? ['Opção A', 'Opção B'] : [],
      keyword: strSlice(o.keyword, 44).trim().toLowerCase(),
      points: Math.round(clampNum(o.points, 0, 20, 1)),
      pointsMode: POINTS_MODES.includes(o.pointsMode as FlowPointsMode) ? (o.pointsMode as FlowPointsMode) : 'fixed',
      operation: OPERATIONS.includes(o.operation as FlowOperation) ? (o.operation as FlowOperation) : 'upper',
    });
  });
  if (!nodes.some((n) => n.kind === 'input') || !nodes.some((n) => n.kind === 'output') || nodes.length < 2) return fallback;
  const ids = new Set(nodes.map((n) => n.id));
  const rawEdges = Array.isArray(r.edges) ? r.edges : [];
  const seenEdge = new Set<string>();
  const edges: FlowEdge[] = [];
  rawEdges.forEach((item) => {
    if (!item || typeof item !== 'object') return;
    const o = item as Record<string, unknown>;
    const from = strSlice(o.from, 40);
    const to = strSlice(o.to, 40);
    const label = strSlice(o.label, 44).trim();
    const key = from + '|' + to + '|' + label;
    if (!ids.has(from) || !ids.has(to) || from === to || seenEdge.has(key)) return;
    seenEdge.add(key);
    edges.push({ id: strSlice(o.id, 40, '').trim() || uidFlow('e'), from, to, label });
  });
  return { nodes, edges: edges.slice(0, 28) };
}

export function cloneFlow(flow: FlowSpec): FlowSpec {
  return JSON.parse(JSON.stringify(flow)) as FlowSpec;
}

export function flowSafetyParts(flow: FlowSpec): string[] {
  const parts: string[] = [];
  for (const n of flow.nodes) {
    parts.push(n.label, n.text, n.keyword);
    for (const op of n.options) parts.push(op);
  }
  for (const e of flow.edges) parts.push(e.label);
  return parts;
}

export function applyTransform(operation: FlowOperation, value: string): string {
  const v = (value || '').trim();
  if (!v) return v;
  if (operation === 'upper') return v.toUpperCase();
  if (operation === 'lower') return v.toLowerCase();
  if (operation === 'reverse') return v.split(/\s+/).filter(Boolean).reverse().join(' ');
  // shuffle deterministico: gira as palavras conforme um hash do proprio texto (sem acaso escondido)
  const words = v.split(/\s+/).filter(Boolean);
  if (words.length < 2) return v;
  let h = 0;
  for (let i = 0; i < v.length; i++) h = (h * 31 + v.charCodeAt(i)) >>> 0;
  const rot = 1 + (h % (words.length - 1));
  return [...words.slice(rot), ...words.slice(0, rot)].join(' ');
}

export function localAiTransform(value: string): string {
  const v = (value || '').trim();
  if (!v) return '✨ Uma ideia brilhante começa com uma palavra!';
  return v.startsWith('✨') ? v : '✨ ' + v;
}

export function pointsForNode(node: FlowNode, value: string): number {
  const v = (value || '').trim();
  if (node.pointsMode === 'length') return Math.min(20, v.length);
  if (node.pointsMode === 'words') {
    const words = v ? v.split(/\s+/).filter(Boolean).length : 0;
    return Math.min(20, words * Math.max(1, node.points));
  }
  return Math.max(0, Math.min(20, node.points));
}

export function outgoingEdges(flow: FlowSpec, nodeId: string): FlowEdge[] {
  return flow.edges.filter((e) => e.from === nodeId);
}

export function chooseEdge(flow: FlowSpec, node: FlowNode, value: string, choiceLabel?: string): FlowEdge | undefined {
  const outs = outgoingEdges(flow, node.id);
  if (!outs.length) return undefined;
  if (node.kind === 'condition') {
    const kw = (node.keyword || '').trim().toLowerCase();
    const hit = kw ? (value || '').toLowerCase().includes(kw) : false;
    return outs.find((e) => e.label.toLowerCase() === (hit ? 'sim' : 'não'))
      || outs.find((e) => e.label.toLowerCase() === 'nao')
      || outs.find((e) => e.label.toLowerCase() === (hit ? 'não' : 'sim'))
      || outs[0];
  }
  if (node.kind === 'choice' && choiceLabel) {
    return outs.find((e) => e.label === choiceLabel) || outs[0];
  }
  if (node.kind === 'chance') {
    let h = 0;
    const seed = (value || '') + node.id + String(Date.now());
    for (let i = 0; i < seed.length; i++) h = (h * 33 + seed.charCodeAt(i)) >>> 0;
    return outs[h % outs.length];
  }
  return outs[0];
}

export interface FlowRunStep {
  nodeId: string;
  kind: FlowNodeKind;
  label: string;
  input: string;
  output: string;
  score: number;
  memory: string[];
  nextId?: string;
  note: string;
}

export interface FlowRunResult {
  steps: FlowRunStep[];
  output: string;
  score: number;
  memory: string[];
  error?: string;
}

/** Roda o fluxo no editor (playground). Tudo local e deterministico; o no de IA aqui usa ajuda local rotulada. */
export function runFlowLocal(rawFlow: FlowSpec, inputText: string): FlowRunResult {
  const flow = normalizeFlow(rawFlow, inputText || 'minha ideia brilhante');
  const byId = new Map(flow.nodes.map((n) => [n.id, n] as const));
  let current = flow.nodes.find((n) => n.kind === 'input') || flow.nodes[0];
  let value = (inputText || '').trim();
  let score = 0;
  const memory: string[] = [];
  const steps: FlowRunStep[] = [];
  let error: string | undefined;
  for (let guard = 0; guard < 48; guard++) {
    if (!current) { error = 'O fluxo chegou em um nó que não existe.'; break; }
    const before = value;
    let note = '';
    let added = 0;
    if (current.kind === 'input') {
      value = value || current.text.trim();
      note = 'Entrada recebida.';
    } else if (current.kind === 'text') {
      value = value && current.text.trim() ? value + ' ' + current.text.trim() : current.text.trim() || value;
      note = 'Texto juntado.';
    } else if (current.kind === 'transform') {
      value = applyTransform(current.operation, value);
      note = 'Texto transformado no aparelho.';
    } else if (current.kind === 'ai') {
      value = localAiTransform(value);
      note = 'Playground do editor: ajuda local instantânea. No jogo publicado, este nó tenta a IA online e rotula se cair.';
    } else if (current.kind === 'condition') {
      const hit = current.keyword ? before.toLowerCase().includes(current.keyword.trim().toLowerCase()) : false;
      note = hit ? 'A palavra-chave apareceu: segue pela saída "sim".' : 'A palavra-chave não apareceu: segue pela saída "não".';
    } else if (current.kind === 'choice') {
      const opt = current.options[0] || '';
      note = opt ? 'No playground vale a primeira opção ("' + opt + '"). No jogo, quem joga escolhe.' : 'Escolha sem opções.';
      if (opt && value) value = value + ' → ' + opt;
    } else if (current.kind === 'chance') {
      note = 'Sorteio local do playground.';
    } else if (current.kind === 'points') {
      added = pointsForNode(current, value);
      score += added;
      note = '+' + added + ' pontos.';
    } else if (current.kind === 'memory') {
      if (value) memory.push(value);
      value = memory.length ? memory.join(' • ') : value;
      note = 'Guardado na memória do fluxo.';
    } else if (current.kind === 'output') {
      note = 'Fim do fluxo.';
    }
    const edge = current.kind === 'output' ? undefined : chooseEdge(flow, current, before, current.kind === 'choice' ? (current.options[0] || undefined) : undefined);
    const nextId = edge ? edge.to : undefined;
    steps.push({ nodeId: current.id, kind: current.kind, label: current.label, input: before, output: value, score, memory: [...memory], nextId, note });
    if (current.kind === 'output') break;
    if (!nextId || !byId.has(nextId)) { error = 'O fluxo parou aqui: este nó não tem ligação para o próximo passo.'; break; }
    const next = byId.get(nextId);
    if (!next) { error = 'O fluxo parou aqui: este nó não tem ligação para o próximo passo.'; break; }
    current = next;
  }
  if (!error && steps.length >= 48) error = 'O fluxo entrou em um laço longo demais e foi parado.';
  return { steps, output: value, score, memory, error };
}
