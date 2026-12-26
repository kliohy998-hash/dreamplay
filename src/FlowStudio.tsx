import { useEffect, useMemo, useRef, useState } from 'react';
import type { FlowEdge, FlowNode, FlowNodeKind, FlowSpec } from './types';
import {
  FLOW_NODE_KINDS, FLOW_NODE_META, applyTransform, cloneFlow, flowSafetyParts,
  normalizeFlow, outgoingEdges, runFlowLocal, uidFlow,
} from './flow';
import { checkAll } from './safety';

interface Props {
  flow: FlowSpec;
  onChange: (flow: FlowSpec) => void;
  onMessage: (message: string) => void;
}

const KIND_DEFAULTS: Record<FlowNodeKind, Partial<FlowNode>> = {
  input: { text: 'minha ideia brilhante' },
  text: { text: 'com um toque especial' },
  ai: { text: 'Melhore esta ideia em uma frase curta, segura e animada.' },
  transform: { operation: 'shuffle' },
  condition: { keyword: 'estrela' },
  choice: { options: ['Caminho A', 'Caminho B'] },
  chance: {},
  points: { points: 3, pointsMode: 'fixed' },
  memory: {},
  output: {},
};

export default function FlowStudio({ flow, onChange, onMessage }: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(flow.nodes[0]?.id || null);
  const [connecting, setConnecting] = useState(false);
  const [connectTo, setConnectTo] = useState('');
  const [edgeLabel, setEdgeLabel] = useState('');
  const [playInput, setPlayInput] = useState('uma missão no espaço com uma estrela cadente');
  const [playSteps, setPlaySteps] = useState<ReturnType<typeof runFlowLocal>['steps']>([]);
  const [playFinal, setPlayFinal] = useState<ReturnType<typeof runFlowLocal> | null>(null);
  const [playIdx, setPlayIdx] = useState(-1);
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const timerRef = useRef<number | null>(null);

  const selected = useMemo(() => flow.nodes.find((n) => n.id === selectedId) || flow.nodes[0] || null, [flow, selectedId]);
  const safetyBad = useMemo(() => checkAll(flowSafetyParts(flow)), [flow]);
  const byId = useMemo(() => new Map(flow.nodes.map((n) => [n.id, n] as const)), [flow]);
  const visitedInPlay = useMemo(() => new Set(playSteps.slice(0, Math.max(0, playIdx + 1)).map((s) => s.nodeId)), [playSteps, playIdx]);
  const currentInPlay = playIdx >= 0 && playSteps[playIdx] ? playSteps[playIdx].nodeId : null;

  useEffect(() => {
    if (!flow.nodes.some((n) => n.id === selectedId)) setSelectedId(flow.nodes[0]?.id || null);
  }, [flow, selectedId]);
  useEffect(() => () => { if (timerRef.current) window.clearInterval(timerRef.current); }, []);

  function emit(next: FlowSpec) { onChange(next); }
  function updateNode(id: string, patch: Partial<FlowNode>) {
    emit({ ...flow, nodes: flow.nodes.map((n) => (n.id === id ? { ...n, ...patch } : n)) });
  }
  function addNode(kind: FlowNodeKind) {
    if (flow.nodes.length >= 14) { onMessage('O fluxo já tem 14 nós, o máximo desta Jam.'); return; }
    if ((kind === 'input' || kind === 'output') && flow.nodes.some((n) => n.kind === kind)) {
      onMessage(FLOW_NODE_META[kind].label + ' já existe neste fluxo.'); return;
    }
    const count = flow.nodes.length;
    const node: FlowNode = {
      id: uidFlow('n'), kind, label: FLOW_NODE_META[kind].label,
      x: 18 + ((count * 23) % 64), y: 16 + ((count * 13) % 34),
      text: '', options: [], keyword: '', points: 1, pointsMode: 'fixed', operation: 'upper',
      ...(KIND_DEFAULTS[kind] || {}),
    };
    emit({ ...flow, nodes: [...flow.nodes, node] });
    setSelectedId(node.id);
    onMessage(FLOW_NODE_META[kind].label + ' adicionado ao canvas. Arraste ou use as setas para mover.');
  }
  function deleteSelected() {
    if (!selected) return;
    if (flow.nodes.length <= 2) { onMessage('Todo fluxo precisa de pelo menos Entrada e Saída.'); return; }
    emit({
      nodes: flow.nodes.filter((n) => n.id !== selected.id),
      edges: flow.edges.filter((e) => e.from !== selected.id && e.to !== selected.id),
    });
    setSelectedId(flow.nodes.find((n) => n.id !== selected.id)?.id || null);
    setConnecting(false);
    onMessage('Nó excluído e ligações dele removidas.');
  }
  function moveSelected(dx: number, dy: number) {
    if (!selected) return;
    updateNode(selected.id, {
      x: Math.max(7, Math.min(93, selected.x + dx)),
      y: Math.max(9, Math.min(53, selected.y + dy)),
    });
  }
  function defaultEdgeLabel(node: FlowNode): string {
    if (node.kind === 'condition') return edgeLabel.trim() || 'sim';
    if (node.kind === 'choice') return edgeLabel.trim() || node.options[0] || '';
    return '';
  }
  function connect(fromId: string, toId: string) {
    const from = byId.get(fromId);
    if (!from || fromId === toId) return;
    const label = defaultEdgeLabel(from);
    if (flow.edges.some((e) => e.from === fromId && e.to === toId && e.label === label)) {
      onMessage('Essa ligação já existe.'); return;
    }
    const edge: FlowEdge = { id: uidFlow('e'), from: fromId, to: toId, label };
    emit({ ...flow, edges: [...flow.edges, edge].slice(0, 28) });
    setConnecting(false);
    onMessage('Ligação criada' + (label ? ' com o caminho "' + label + '"' : '') + '.');
  }
  function disconnect(edgeId: string) {
    emit({ ...flow, edges: flow.edges.filter((e) => e.id !== edgeId) });
    onMessage('Ligação removida.');
  }
  function startDrag(e: React.PointerEvent<HTMLDivElement>, node: FlowNode) {
    setSelectedId(node.id);
    if (connecting && selected && selected.id !== node.id) {
      connect(selected.id, node.id);
      return;
    }
    dragRef.current = node.id;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* toque simples */ }
  }
  function onCanvasMove(e: React.PointerEvent<HTMLDivElement>) {
    const id = dragRef.current;
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!id || !rect) return;
    const x = Math.max(7, Math.min(93, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(9, Math.min(53, ((e.clientY - rect.top) / rect.height) * 100));
    updateNode(id, { x: Math.round(x), y: Math.round(y) });
  }
  function stopDrag() { dragRef.current = null; }
  function runPlayground() {
    if (safetyBad) { onMessage(safetyBad); return; }
    if (timerRef.current) window.clearInterval(timerRef.current);
    const result = runFlowLocal(flow, playInput);
    setPlayFinal(result);
    setPlaySteps(result.steps);
    setPlayIdx(-1);
    if (!result.steps.length) { onMessage(result.error || 'Nada para rodar.'); return; }
    let i = -1;
    timerRef.current = window.setInterval(() => {
      i += 1;
      setPlayIdx(i);
      if (i >= result.steps.length - 1) {
        if (timerRef.current) window.clearInterval(timerRef.current);
        onMessage(result.error ? result.error : 'Playground terminou: ' + result.output);
      }
    }, 620);
  }
  function exportJson() {
    const blob = new Blob([JSON.stringify(normalizeFlow(flow), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'dreamplay-jam-flow.json';
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 800);
    onMessage('JSON do fluxo exportado. Guarde este arquivo para importar de novo ou remixar.');
  }
  async function importJson(file: File | undefined) {
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as unknown;
      const next = normalizeFlow(parsed, playInput || 'minha ideia brilhante');
      const bad = checkAll(flowSafetyParts(next));
      if (bad) { onMessage(bad); return; }
      emit(cloneFlow(next));
      setSelectedId(next.nodes[0]?.id || null);
      setPlaySteps([]); setPlayIdx(-1); setPlayFinal(null);
      onMessage('Fluxo importado de verdade: ' + next.nodes.length + ' nós e ' + next.edges.length + ' ligações.');
    } catch {
      onMessage('Não consegui ler esse JSON. Exporte um fluxo do DreamPlay e importe o mesmo arquivo.');
    }
  }
  async function copyJson() {
    try {
      await navigator.clipboard.writeText(JSON.stringify(normalizeFlow(flow), null, 2));
      onMessage('JSON copiado para a área de transferência.');
    } catch {
      onMessage('Não deu para copiar automaticamente. Use Exportar JSON.');
    }
  }

  const selOuts = selected ? outgoingEdges(flow, selected.id) : [];

  return (
    <div className="card p-4 mt-4" aria-label="Estúdio visual de Jam">
      <h2 className="text-xl font-black">🧩 Jam visual — estilo Langflow, dentro do DreamPlay</h2>
      <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>
        Monte com blocos: toque em uma peça para adicionar, arraste no canvas (ou use as setas), ligue os nós e rode o playground.
        É uma Jam original do DreamPlay inspirada no fluxo visual de builders como o Langflow — nenhum servidor Python roda aqui dentro:
        tudo executa no navegador, com o nó de IA tentando a internet no jogo e caindo para ajuda local rotulada.
      </p>
      {safetyBad && <div className="notice mt-3" role="alert">🚫 {safetyBad} Ajuste os textos do fluxo para salvar ou publicar.</div>}
      {connecting && selected && (
        <div className="notice mt-3">🔗 Ligue <strong>{selected.label}</strong> para qual nó? Toque no nó de destino no canvas ou use “Ligar para…” abaixo.</div>
      )}

      <label className="lbl">Peças do fluxo</label>
      <div className="flex gap-2 flex-wrap">
        {FLOW_NODE_KINDS.map((kind) => (
          <button key={kind} type="button" className="chip" onClick={() => addNode(kind)} title={FLOW_NODE_META[kind].hint}>
            {FLOW_NODE_META[kind].icon} + {FLOW_NODE_META[kind].label}
          </button>
        ))}
      </div>

      <label className="lbl">Canvas do fluxo ({flow.nodes.length} nós · {flow.edges.length} ligações)</label>
      <div
        ref={canvasRef}
        className="flow-canvas"
        onPointerMove={onCanvasMove}
        onPointerUp={stopDrag}
        onPointerLeave={stopDrag}
        aria-label="Canvas do fluxo"
      >
        <svg className="flow-edges" viewBox="0 0 100 62" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <marker id="dp-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#f472b6" />
            </marker>
          </defs>
          {flow.edges.map((e) => {
            const a = byId.get(e.from); const b = byId.get(e.to);
            if (!a || !b) return null;
            const x1 = a.x; const y1 = a.y * 0.62; const x2 = b.x; const y2 = b.y * 0.62;
            return (
              <g key={e.id}>
                <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#f472b6" strokeWidth="0.7" markerEnd="url(#dp-arrow)" />
                {e.label && <text x={(x1 + x2) / 2} y={(y1 + y2) / 2 - 0.8} fill="#fbcfe8" fontSize="2.4" textAnchor="middle">{e.label}</text>}
              </g>
            );
          })}
        </svg>
        {flow.nodes.map((node) => {
          const isSel = selected?.id === node.id;
          const isCurrent = currentInPlay === node.id;
          const isVisited = visitedInPlay.has(node.id);
          return (
            <div
              key={node.id}
              className="flow-node"
              style={{
                left: node.x + '%', top: node.y + '%',
                borderColor: isCurrent ? '#22c55e' : isSel ? '#f59e0b' : isVisited ? '#38bdf8' : 'var(--line)',
                boxShadow: isCurrent ? '0 0 0 3px rgba(34,197,94,.55)' : undefined,
              }}
              role="button"
              tabIndex={0}
              aria-label={FLOW_NODE_META[node.kind].label + ': ' + node.label}
              onPointerDown={(e) => startDrag(e, node)}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedId(node.id); } }}
            >
              <div className="flow-node-head">
                <span>{FLOW_NODE_META[node.kind].icon} {node.label}</span>
                <span className="flow-node-kind">{FLOW_NODE_META[node.kind].label}</span>
              </div>
              <div className="flow-node-body">
                {node.kind === 'choice' ? node.options.join(' · ') : node.kind === 'condition' ? 'palavra: ' + (node.keyword || '—') : node.kind === 'points' ? '+' + node.points + ' (' + node.pointsMode + ')' : node.kind === 'transform' ? applyTransform(node.operation, node.text || 'texto') : (node.text || FLOW_NODE_META[node.kind].hint)}
              </div>
            </div>
          );
        })}
      </div>
      <p className="text-xs mt-1" style={{ color: 'var(--muted)' }}>No celular: arraste pelo topo do bloco. Sem arrastar, selecione o bloco e use as setas abaixo.</p>

      {selected && (
        <div className="card p-3 mt-3">
          <div className="flex items-center gap-2 flex-wrap">
            <strong className="flex-1 min-w-[160px]">Configurar: {FLOW_NODE_META[selected.kind].icon} {selected.label}</strong>
            <button type="button" className="btn-small" disabled={flow.nodes.length >= 14} onClick={() => moveSelected(0, -3)}>↑</button>
            <button type="button" className="btn-small" onClick={() => moveSelected(0, 3)}>↓</button>
            <button type="button" className="btn-small" onClick={() => moveSelected(-3, 0)}>←</button>
            <button type="button" className="btn-small" onClick={() => moveSelected(3, 0)}>→</button>
            <button type="button" className="btn-small" onClick={deleteSelected}>🗑️ Excluir nó</button>
          </div>
          <label className="lbl" htmlFor="fl-label">Nome do bloco</label>
          <input id="fl-label" className="input" maxLength={44} value={selected.label} onChange={(e) => updateNode(selected.id, { label: e.target.value })} />
          {selected.kind === 'input' && (<>
            <label className="lbl" htmlFor="fl-text">Texto inicial (começa preenchido no jogo)</label>
            <input id="fl-text" className="input" maxLength={260} value={selected.text} onChange={(e) => updateNode(selected.id, { text: e.target.value })} />
          </>)}
          {selected.kind === 'text' && (<>
            <label className="lbl" htmlFor="fl-text">Texto para juntar</label>
            <input id="fl-text" className="input" maxLength={260} value={selected.text} onChange={(e) => updateNode(selected.id, { text: e.target.value })} />
          </>)}
          {selected.kind === 'ai' && (<>
            <label className="lbl" htmlFor="fl-text">Instrução para a IA</label>
            <textarea id="fl-text" className="input" rows={2} maxLength={260} value={selected.text} onChange={(e) => updateNode(selected.id, { text: e.target.value })} />
            <p className="text-xs mt-1" style={{ color: 'var(--muted)' }}>No jogo publicado, este bloco tenta responder online de verdade; se a internet falhar, ele usa uma ajuda local e avisa que está sem IA.</p>
          </>)}
          {selected.kind === 'transform' && (<>
            <label className="lbl" htmlFor="fl-op">Transformação</label>
            <select id="fl-op" className="input" value={selected.operation} onChange={(e) => updateNode(selected.id, { operation: e.target.value as FlowNode['operation'] })}>
              <option value="upper">MAIÚSCULAS</option>
              <option value="lower">minúsculas</option>
              <option value="reverse">Inverter ordem das palavras</option>
              <option value="shuffle">Embaralhar palavras</option>
            </select>
          </>)}
          {selected.kind === 'condition' && (<>
            <label className="lbl" htmlFor="fl-key">Palavra-chave</label>
            <input id="fl-key" className="input" maxLength={44} value={selected.keyword} onChange={(e) => updateNode(selected.id, { keyword: e.target.value })} placeholder="Ex.: estrela" />
            <p className="text-xs mt-1" style={{ color: 'var(--muted)' }}>Achou a palavra? A ligação precisa ter o rótulo <strong>sim</strong>. Não achou? Use <strong>não</strong>.</p>
          </>)}
          {selected.kind === 'choice' && (<>
            <label className="lbl" htmlFor="fl-opts">Opções (uma por linha)</label>
            <textarea id="fl-opts" className="input" rows={3} value={selected.options.join('\n')} onChange={(e) => updateNode(selected.id, { options: e.target.value.split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 6) })} />
          </>)}
          {selected.kind === 'points' && (<>
            <label className="lbl" htmlFor="fl-pmode">Pontos por</label>
            <select id="fl-pmode" className="input" value={selected.pointsMode} onChange={(e) => updateNode(selected.id, { pointsMode: e.target.value as FlowNode['pointsMode'] })}>
              <option value="fixed">Valor fixo</option>
              <option value="length">Tamanho do texto</option>
              <option value="words">Palavras × valor</option>
            </select>
            <label className="lbl" htmlFor="fl-points">Valor: {selected.points}</label>
            <input id="fl-points" type="range" min={0} max={20} value={selected.points} onChange={(e) => updateNode(selected.id, { points: Number(e.target.value) })} className="w-full" />
          </>)}
          {(selected.kind === 'chance' || selected.kind === 'memory' || selected.kind === 'output') && (
            <p className="text-xs mt-2" style={{ color: 'var(--muted)' }}>{FLOW_NODE_META[selected.kind].hint}. Só ligar as saídas abaixo já basta.</p>
          )}

          <label className="lbl">Ligar este bloco para…</label>
          {selected.kind === 'condition' && (
            <select className="input mb-2" value={edgeLabel || 'sim'} onChange={(e) => setEdgeLabel(e.target.value)} aria-label="Caminho da condição">
              <option value="sim">sim — achou a palavra</option>
              <option value="não">não — não achou</option>
            </select>
          )}
          {selected.kind === 'choice' && (
            <select className="input mb-2" value={edgeLabel || selected.options[0] || ''} onChange={(e) => setEdgeLabel(e.target.value)} aria-label="Opção desta ligação">
              {selected.options.map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
          )}
          <div className="flex gap-2 flex-wrap">
            <select className="input" style={{ maxWidth: 260 }} value={connectTo} onChange={(e) => setConnectTo(e.target.value)} aria-label="No de destino">
              <option value="">Escolha o destino…</option>
              {flow.nodes.filter((n) => n.id !== selected.id).map((n) => <option key={n.id} value={n.id}>{FLOW_NODE_META[n.kind].icon} {n.label}</option>)}
            </select>
            <button type="button" className="btn-small" disabled={!connectTo} onClick={() => connect(selected.id, connectTo)}>🔗 Ligar para…</button>
            <button type="button" className={'btn-small' + (connecting ? ' flow-connecting' : '')} onClick={() => setConnecting((v) => !v)}>{connecting ? 'Tocando: escolha o destino no canvas…' : 'Ligar tocando no destino'}</button>
          </div>
          {selOuts.length > 0 && (
            <div className="mt-3">
              <strong className="text-sm">Saídas deste bloco</strong>
              {selOuts.map((e) => (
                <div key={e.id} className="flex items-center gap-2 border-t py-1 flex-wrap" style={{ borderColor: 'var(--line)' }}>
                  <span className="flex-1 text-sm">→ {byId.get(e.to)?.label || e.to}{e.label ? ' · "' + e.label + '"' : ''}</span>
                  <button type="button" className="btn-small" onClick={() => disconnect(e.id)}>Desligar</button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-3 mt-4">
        <div className="card p-3">
          <h3 className="font-bold">▶ Playground</h3>
          <label className="lbl" htmlFor="fl-play-input">Texto de entrada</label>
          <input id="fl-play-input" className="input" maxLength={260} value={playInput} onChange={(e) => setPlayInput(e.target.value)} />
          <button type="button" className="btn-primary mt-3" disabled={!!safetyBad} onClick={runPlayground}>▶ Rodar passo a passo</button>
          {playSteps.length > 0 && playIdx >= 0 && playSteps[playIdx] && (
            <div className="mt-3 text-sm">
              <p><strong>Agora:</strong> {FLOW_NODE_META[playSteps[playIdx].kind].icon} {playSteps[playIdx].label}</p>
              <p className="mt-1">Saída: <strong>{playSteps[playIdx].output || '—'}</strong></p>
              <p style={{ color: 'var(--muted)' }}>{playSteps[playIdx].note} · Pontos: {playSteps[playIdx].score} · Memória: {playSteps[playIdx].memory.length}</p>
            </div>
          )}
          {playFinal && playIdx >= playSteps.length - 1 && (
            <div className="notice mt-3">
              <strong>Resultado do playground</strong>
              <p className="mt-1">{playFinal.output || '—'}</p>
              <p className="text-xs mt-1" style={{ color: 'var(--muted)' }}>Pontos: {playFinal.score} · Memória: {playFinal.memory.length ? playFinal.memory.join(' • ') : 'vazia'}</p>
              {playFinal.error && <p className="text-xs mt-1">⚠️ {playFinal.error}</p>}
            </div>
          )}
        </div>
        <div className="card p-3">
          <h3 className="font-bold">💾 Fluxo salvo e compartilhável</h3>
          <p className="text-xs mt-1" style={{ color: 'var(--muted)' }}>O rascunho salva sozinho neste aparelho. Exporte o JSON para guardar, importar em outro aparelho ou transformar em remix.</p>
          <div className="flex gap-2 flex-wrap mt-2">
            <button type="button" className="btn-small" onClick={exportJson}>⬇ Exportar JSON</button>
            <button type="button" className="btn-small" onClick={copyJson}>⧉ Copiar JSON</button>
            <button type="button" className="btn-small" onClick={() => fileRef.current?.click()}>⬆ Importar JSON</button>
            <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => { void importJson(e.target.files?.[0]); e.target.value = ''; }} aria-label="Importar JSON do fluxo" />
          </div>
          <ol className="text-sm mt-3 list-decimal ml-5 space-y-1">
            <li>Escolha <strong>Jam de Fluxo</strong> no tipo de experiência.</li>
            <li>Monte os blocos e ligue Entrada até Saída.</li>
            <li>Rode o playground, ajuste, depois <strong>Salvar rascunho</strong> ou <strong>Publicar</strong>.</li>
            <li>No Explorar, qualquer pessoa joga, remixa (com crédito) e compartilha.</li>
          </ol>
        </div>
      </div>
    </div>
  );
}
