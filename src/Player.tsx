import { useEffect, useMemo, useRef, useState } from 'react';
import type { MiniApp } from './types';
import { FLOW_NODE_META, applyTransform, chooseEdge, flowSafetyParts, localAiTransform, normalizeFlow, pointsForNode } from './flow';
import { checkAll } from './safety';

function beep(freq = 660) {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.frequency.value = freq; o.type = 'sine';
    g.gain.setValueAtTime(0.12, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
    o.connect(g); g.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.2);
  } catch { /* som opcional */ }
}

function PlayerInner({ app, onPlay }: { app: MiniApp; onPlay: (id: string) => void }) {
  const s = app.spec;
  const [phase, setPhase] = useState(1);
  const [score, setScore] = useState(0);
  const [running, setRunning] = useState(false);
  const [over, setOver] = useState(false);
  const [pos, setPos] = useState({ x: 45, y: 40 });
  const [target, setTarget] = useState({ x: 20, y: 20, item: s.items[0] || '⭐' });
  const [qi, setQi] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [nodeId, setNodeId] = useState('start');
  const [flipped, setFlipped] = useState<number[]>([]);
  const [matched, setMatched] = useState<number[]>([]);
  const [memMoves, setMemMoves] = useState(0);
  const timerRef = useRef<number | null>(null);
  const [timeLeft, setTimeLeft] = useState(30);
  const [wheelIdx, setWheelIdx] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [wheelResult, setWheelResult] = useState<string | null>(null);
  const [wheelRounds, setWheelRounds] = useState(0);
  const [voteCounts, setVoteCounts] = useState<number[]>([]);
  const [votedIdx, setVotedIdx] = useState<number | null>(null);
  const [voteCasts, setVoteCasts] = useState(0);
  const [giftOpen, setGiftOpen] = useState(false);
  const [giftIdx, setGiftIdx] = useState(0);
  const [reflexState, setReflexState] = useState<'idle' | 'wait' | 'go' | 'done'>('idle');
  const [reflexMs, setReflexMs] = useState<number | null>(null);
  const [reflexRound, setReflexRound] = useState(0);
  const [reflexMsg, setReflexMsg] = useState('');
  const reflexTimer = useRef<number | null>(null);
  const wheelTimer = useRef<number | null>(null);
  const reflexStartRef = useRef(0);
  const [mood, setMood] = useState(50);
  const [scenarioIdx, setScenarioIdx] = useState(0);
  const wheelOpts = (s.wheel && s.wheel.length >= 4 ? s.wheel : s.items).slice(0, 8);
  const voteOpts = s.votes && s.votes.length >= 2 ? s.votes : [{ label: 'Opcao A', votes: 10 }, { label: 'Opcao B', votes: 8 }];
  const scenario = s.scenarios && s.scenarios.length >= 1 ? s.scenarios[Math.min(scenarioIdx, s.scenarios.length - 1)] : null;
  const TPL_LABEL: Record<string, string> = { catch: 'Pegar itens', clicker: 'Tocar e pontuar', quiz: 'Quiz', story: 'História interativa', memory: 'Jogo da memória', wheel: 'Roleta girar e escolher', vote: 'Votação', gift: 'Cartão presenteável', reflex: 'Reflexo', choice: 'Simulador de escolhas' };
  const TPL_HINT: Record<string, string> = { wheel: 'Toque em Girar e veja o que a roleta escolhe!', vote: 'Escolha sua opção e veja a porcentagem.', gift: 'Toque no presente para abrir a surpresa.', reflex: 'Espere ficar verde e toque o mais rápido possível!', choice: 'Cada escolha muda o medidor. Chegue ao fim feliz!' };

  const memCards = [...s.items, ...s.items].map((v, i) => ({ v, k: i })).sort((a, b) => {
    const h = (x: number) => ((x * 2654435761 + (app.id.length * 97)) % 997) / 997;
    return h(a.k) - h(b.k);
  });

  function newTarget() {
    const item = s.items[Math.floor(Math.random() * s.items.length)] || '⭐';
    setTarget({ x: 8 + Math.random() * 80, y: 12 + Math.random() * 68, item });
  }
  function start() {
    onPlay(app.id);
    setPhase(1); setScore(0); setOver(false); setRunning(true);
    setQi(0); setPicked(null); setNodeId('start');
    setFlipped([]); setMatched([]); setMemMoves(0); setTimeLeft(30);
    setWheelIdx(0); setSpinning(false); setWheelResult(null); setWheelRounds(0);
    setVoteCounts((s.votes && s.votes.length >= 2 ? s.votes : voteOpts).map((v) => v.votes)); setVotedIdx(null); setVoteCasts(0);
    setGiftOpen(false); setGiftIdx(0);
    setReflexState('idle'); setReflexMs(null); setReflexRound(0); setReflexMsg('');
    if (reflexTimer.current) window.clearTimeout(reflexTimer.current);
    if (wheelTimer.current) window.clearInterval(wheelTimer.current);
    setMood(50); setScenarioIdx(0);
    newTarget();
  }
  useEffect(() => { setRunning(false); setOver(false); setScore(0); setPhase(1); setQi(0); setNodeId('start'); setFlipped([]); setMatched([]); setWheelResult(null); setWheelRounds(0); setSpinning(false); setVotedIdx(null); setVoteCasts(0); setGiftOpen(false); setGiftIdx(0); setReflexState('idle'); setReflexMs(null); setReflexRound(0); setMood(50); setScenarioIdx(0); }, [app.id]);
  useEffect(() => () => { if (reflexTimer.current) window.clearTimeout(reflexTimer.current); if (wheelTimer.current) window.clearInterval(wheelTimer.current); }, []);

  // cronômetro das fases de catch/clicker
  useEffect(() => {
    if (!running || over || (s.template !== 'catch' && s.template !== 'clicker')) return;
    timerRef.current = window.setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          window.clearInterval(timerRef.current as number);
          if (score >= s.targetScore) {
            if (phase >= s.levels) { setOver(true); setRunning(false); }
            else { setPhase(phase + 1); setTimeLeft(30); newTarget(); }
          } else { setOver(true); setRunning(false); }
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => { if (timerRef.current) window.clearInterval(timerRef.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, over, phase]);

  function gain(n: number) { setScore((v) => v + n); beep(520 + Math.min(400, score * 10)); }

  function spinWheel() {
    if (spinning || wheelOpts.length === 0) return;
    setSpinning(true); setWheelResult(null);
    const finalIdx = Math.floor(Math.random() * wheelOpts.length);
    let ticks = 0;
    wheelTimer.current = window.setInterval(() => {
      ticks++;
      setWheelIdx(Math.floor(Math.random() * wheelOpts.length));
      if (ticks >= 16) {
        if (wheelTimer.current) window.clearInterval(wheelTimer.current);
        setWheelIdx(finalIdx); setWheelResult(wheelOpts[finalIdx]); setSpinning(false); gain(3);
        const nr = wheelRounds + 1; setWheelRounds(nr);
        if (nr >= s.levels) { window.setTimeout(() => { setOver(true); setRunning(false); }, 900); }
      }
    }, 110);
  }
  function castVote(i: number) {
    if (votedIdx !== null) return;
    setVoteCounts((prev) => { const base = prev.length >= 2 ? prev : voteOpts.map((v) => v.votes); const nx = [...base]; nx[i] = (nx[i] || 0) + 1; return nx; });
    setVotedIdx(i); gain(2);
    setVoteCasts(voteCasts + 1);
  }
  function beginReflex() {
    setReflexState('wait'); setReflexMsg('Espere... não toque ainda!'); setReflexMs(null);
    if (reflexTimer.current) window.clearTimeout(reflexTimer.current);
    reflexTimer.current = window.setTimeout(() => { setReflexState('go'); reflexStartRef.current = Date.now(); }, 1200 + Math.random() * 1800);
  }
  function tapReflex() {
    if (reflexState === 'wait') {
      if (reflexTimer.current) window.clearTimeout(reflexTimer.current);
      setReflexState('idle'); setReflexMsg('Ops, cedo demais! Toque em Começar rodada.');
      return;
    }
    if (reflexState !== 'go') return;
    const ms = Date.now() - reflexStartRef.current;
    setReflexMs(ms); setReflexState('done');
    const pts = ms < 250 ? 5 : ms < 400 ? 3 : ms < 650 ? 2 : 1;
    gain(pts); beep(880);
    setReflexMsg(ms < 250 ? 'Relâmpago! Tempo incrível!' : ms < 400 ? 'Muito rápido!' : 'Boa! Tente melhorar o tempo.');
    const nr = reflexRound + 1; setReflexRound(nr);
    if (nr >= s.levels) window.setTimeout(() => { setOver(true); setRunning(false); }, 1100);
  }

  function handleCatchTap() {
    gain(1);
    if (score + 1 >= s.targetScore && phase < s.levels) { setPhase(phase + 1); setTimeLeft(30); }
    if (score + 1 >= s.targetScore * s.levels) { setOver(true); setRunning(false); }
    newTarget();
  }
  function handlePhaseArea(e: React.MouseEvent<HTMLDivElement>) {
    if (s.template !== 'clicker') return;
    const r = e.currentTarget.getBoundingClientRect();
    setPos({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
    gain(1);
  }

  const node = s.story.find((n) => n.id === nodeId) || s.story[0];
  const question = s.questions[qi];

  return (
    <div className="player-box" style={{ background: `linear-gradient(135deg, ${s.color1}, ${s.color2})` }}>
      <div className="flex flex-wrap items-center gap-2 justify-between mb-3">
        <div className="text-sm sm:text-base">
          <strong>{app.title}</strong> · {TPL_LABEL[s.template] || s.template} · Fase {Math.min(phase, s.levels)}/{s.levels} · Pontos: <strong>{score}</strong>
          {(s.template === 'catch' || s.template === 'clicker') && running && <> · ⏱️ {timeLeft}s</>}
          {s.template === 'memory' && <> · Movimentos: {memMoves}</>}
        </div>
        <div className="flex gap-2">
          <button className="btn-small" onClick={start}>{running ? '↻ Reiniciar' : '▶ Jogar'}</button>
        </div>
      </div>

      {!running && !over && (
        <div className="text-center py-8">
          <div className="text-6xl mb-2">{s.character}</div>
          <p className="mb-1">{app.emoji} {app.description}</p>
          <p className="opacity-80 text-sm mb-4">Meta: {s.targetScore} pontos por fase · {s.levels} fases/rodadas · toque ou clique para jogar{TPL_HINT[s.template] ? <span> — {TPL_HINT[s.template]}</span> : null}</p>
          <button className="btn-primary" onClick={start}>▶ Começar</button>
        </div>
      )}

      {running && !over && s.template === 'catch' && (
        <div className="game-area" role="button" aria-label="Área do jogo: toque no item">
          <span className="game-char" style={{ left: '8%', top: '65%' }}>{s.character}</span>
          <button aria-label="Pegar item" onClick={handleCatchTap} className="game-target" style={{ left: `${target.x}%`, top: `${target.y}%` }}>{target.item}</button>
        </div>
      )}

      {running && !over && s.template === 'clicker' && (
        <div className="game-area cursor-pointer" onClick={handlePhaseArea} role="button" aria-label="Toque para pontuar" style={{ position: 'relative' }}>
          <span className="game-char" style={{ left: `${pos.x}%`, top: `${pos.y}%`, transform: 'translate(-50%,-50%)' }}>{s.character}</span>
          <span className="absolute bottom-2 left-3 text-sm opacity-90">Toque na tela para mover {s.character} e ganhar +1</span>
        </div>
      )}

      {running && !over && s.template === 'quiz' && question && (
        <div className="py-2">
          <p className="font-semibold mb-3">Pergunta {qi + 1}/{s.questions.length}: {question.q}</p>
          <div className="grid gap-2">
            {question.options.map((op, i) => (
              <button key={i} className={picked === i ? (i === question.answer ? 'btn-good' : 'btn-bad') : 'btn-option'}
                onClick={() => { if (picked !== null) return; setPicked(i); if (i === question.answer) gain(2); }}>
                {op}
              </button>
            ))}
          </div>
          {picked !== null && (
            <button className="btn-primary mt-3" onClick={() => { if (qi + 1 >= s.questions.length) { setOver(true); setRunning(false); } else { setQi(qi + 1); setPicked(null); } }}>
              {qi + 1 >= s.questions.length ? 'Ver resultado' : 'Próxima pergunta'}
            </button>
          )}
        </div>
      )}

      {running && !over && s.template === 'story' && node && (
        <div className="py-2">
          <div className="text-5xl mb-2">{s.character}</div>
          <p className="mb-4 text-base sm:text-lg">{node.text}</p>
          <div className="grid gap-2">
            {node.choices.map((c, i) => (
              <button key={i} className="btn-option" onClick={() => { gain(1); if (s.story.some((n) => n.id === c.next)) setNodeId(c.next); if (!s.story.find((n) => n.id === c.next)?.choices.length) { setOver(true); setRunning(false); } }}>
                {c.label}
              </button>
            ))}
            {node.choices.length === 0 && <button className="btn-primary" onClick={() => { setOver(true); setRunning(false); }}>Terminar história</button>}
          </div>
        </div>
      )}

      {running && !over && s.template === 'memory' && (
        <div>
          <div className="mem-grid">
            {memCards.map((card, idx) => {
              const open = flipped.includes(idx) || matched.includes(idx);
              return (
                <button key={idx} className="mem-card" aria-label={open ? card.v : 'Carta virada'}
                  onClick={() => {
                    if (open || flipped.length >= 2) return;
                    const nf = [...flipped, idx]; setFlipped(nf); beep(700);
                    if (nf.length === 2) {
                      setMemMoves((m) => m + 1);
                      const [a, b] = nf;
                      if (memCards[a].v === memCards[b].v) {
                        const nm = [...matched, a, b]; setMatched(nm); gain(2); setFlipped([]);
                        if (nm.length >= memCards.length) { setOver(true); setRunning(false); }
                      } else {
                        setTimeout(() => setFlipped([]), 650);
                      }
                    }
                  }}>
                  {open ? card.v : '❓'}
                </button>
              );
            })}
          </div>
          <p className="text-sm mt-2 opacity-90">Ache todos os pares de {s.items.join(' ')}</p>
        </div>
      )}

      {running && !over && s.template === 'wheel' && (
        <div className="text-center py-2">
          <div className={'wheel-box' + (spinning ? ' spinning' : '')} aria-label="Roleta">
            <div className="text-4xl mb-1">🎡</div>
            <div className="wheel-current">{wheelOpts[wheelIdx] || '🎯'}</div>
          </div>
          <div className="flex flex-wrap gap-2 justify-center my-3">
            {wheelOpts.map((o, i) => <span key={i} className={'chip' + (i === wheelIdx ? ' on' : '')}>{o}</span>)}
          </div>
          {wheelResult && !spinning && <p className="font-bold text-lg mb-2">Saiu: {wheelResult} 🎉</p>}
          <p className="text-sm opacity-90 mb-3">Rodada {Math.min(wheelRounds + 1, s.levels)}/{s.levels}</p>
          <button className="btn-primary" disabled={spinning} onClick={spinWheel}>{spinning ? 'Girando…' : '🎡 Girar roleta'}</button>
        </div>
      )}

      {running && !over && s.template === 'vote' && (
        <div className="py-2">
          <p className="font-semibold mb-1">{votedIdx === null ? 'Vote em uma opção:' : 'Você votou! Veja as porcentagens:'}</p>
          <p className="text-sm opacity-90 mb-3">Total de votos: {(voteCounts.length >= 2 ? voteCounts : voteOpts.map((v) => v.votes)).reduce((a, b) => a + b, 0)}</p>
          <div className="grid gap-2">
            {voteOpts.map((v, i) => {
              const counts = voteCounts.length >= 2 ? voteCounts : voteOpts.map((x) => x.votes);
              const total = counts.reduce((a, b) => a + b, 0) || 1;
              const pct = Math.round(((counts[i] || 0) / total) * 100);
              return (
                <button key={i} className={votedIdx === i ? 'btn-good' : 'btn-option'} disabled={votedIdx !== null} onClick={() => castVote(i)}>
                  <span className="flex justify-between gap-2"><span>{v.label} {votedIdx === i ? '✔ seu voto' : ''}</span><span>{pct}% · {counts[i] || 0} votos</span></span>
                  <span className="vote-track"><span className="vote-fill" style={{ width: pct + '%' }} /></span>
                </button>
              );
            })}
          </div>
          {votedIdx !== null && voteCasts < s.levels && <button className="btn-primary mt-3" onClick={() => setVotedIdx(null)}>Votar de novo (rodada {voteCasts + 1}/{s.levels})</button>}
          {votedIdx !== null && voteCasts >= s.levels && <button className="btn-primary mt-3" onClick={() => { setOver(true); setRunning(false); }}>Ver resultado final</button>}
        </div>
      )}

      {running && !over && s.template === 'gift' && (
        <div className="text-center py-4">
          {!giftOpen ? (
            <>
              <button className="gift-box" onClick={() => { setGiftOpen(true); gain(3); beep(990); }} aria-label="Abrir presente">
                <span className="text-8xl block">{(s.items && s.items[giftIdx]) || '🎁'}</span>
                <span className="block mt-2 font-bold">Toque para abrir o presente {giftIdx + 1}/{s.levels}</span>
              </button>
              <p className="text-sm opacity-90 mt-2">Tem uma surpresa dentro…</p>
            </>
          ) : (
            <>
              <div className="text-8xl mb-2 gift-reveal">{s.giftEmoji || '🎁'}</div>
              <p className="text-lg font-semibold mb-2">{s.giftMessage || 'Surpresa!'}</p>
              <p className="text-sm opacity-90 mb-4">Presente {giftIdx + 1} de {s.levels} aberto!</p>
              {giftIdx + 1 < s.levels
                ? <button className="btn-primary" onClick={() => { setGiftOpen(false); setGiftIdx(giftIdx + 1); }}>Abrir próximo presente 🎁</button>
                : <button className="btn-primary" onClick={() => { setOver(true); setRunning(false); }}>Terminar e comemorar 🎉</button>}
            </>
          )}
        </div>
      )}

      {running && !over && s.template === 'reflex' && (
        <div className="py-2 text-center">
          <p className="text-sm opacity-90 mb-2">Rodada {Math.min(reflexRound + 1, s.levels)}/{s.levels}{reflexMs !== null ? <> · Seu tempo: <strong>{reflexMs} ms</strong></> : null}</p>
          {reflexState === 'idle' && (
            <>
              <div className="text-6xl mb-3">{s.character}</div>
              <p className="mb-3">{reflexMsg || 'Quando a tela ficar verde, toque o mais rápido que você conseguir!'}</p>
              <button className="btn-primary" onClick={beginReflex}>Começar rodada</button>
            </>
          )}
          {reflexState !== 'idle' && reflexState !== 'done' && (
            <button className={'reflex-pad ' + (reflexState === 'go' ? 'go' : 'wait')} onClick={tapReflex} aria-label="Área de reflexo: toque quando ficar verde">
              {reflexState === 'wait' ? '🔴 Espere o verde…' : '🟢 TOQUE AGORA!'}
            </button>
          )}
          {reflexState === 'done' && (
            <>
              <div className="text-6xl mb-2">🏁</div>
              <p className="font-bold text-lg mb-1">{reflexMs !== null ? reflexMs + ' ms' : ''}</p>
              <p className="mb-3">{reflexMsg}</p>
              {reflexRound < s.levels && <button className="btn-primary" onClick={beginReflex}>Próxima rodada</button>}
            </>
          )}
        </div>
      )}

      {running && !over && s.template === 'choice' && scenario && (
        <div className="py-2">
          <div className="flex justify-between text-sm mb-1"><span>⚡ Energia da aventura</span><span>{mood}/100</span></div>
          <div className="meter-track"><div className="meter-fill" style={{ width: mood + '%' }} /></div>
          <p className="text-sm opacity-90 mt-2 mb-2">Cena {scenarioIdx + 1}/{(s.scenarios || []).length}</p>
          <div className="text-5xl mb-2">{s.character}</div>
          <p className="mb-4 text-base sm:text-lg">{scenario.text}</p>
          <div className="grid gap-2">
            {scenario.options.map((o, i) => (
              <button key={i} className="btn-option" onClick={() => {
                setMood((m) => Math.max(0, Math.min(100, m + o.mood))); gain(1);
                if (scenarioIdx + 1 >= (s.scenarios || []).length) { setOver(true); setRunning(false); } else setScenarioIdx(scenarioIdx + 1);
              }}>{o.label} <span className="text-xs opacity-80">({o.mood > 0 ? '+' : ''}{o.mood} energia)</span></button>
            ))}
          </div>
        </div>
      )}

      {over && (
        <div className="text-center py-8">
          <div className="text-5xl mb-2">🏆</div>
          <p className="font-bold text-lg">Fim! Pontos: {score}</p>
          <p className="opacity-80 mb-4">{score >= s.targetScore ? 'Muito bem! Você completou o desafio.' : 'Boa tentativa! Toque em Reiniciar e tente de novo.'}</p>
          <button className="btn-primary" onClick={start}>↻ Jogar de novo</button>
        </div>
      )}
    </div>
  );
}

function FlowPlayer({ app, onPlay }: { app: MiniApp; onPlay: (id: string) => void }) {
  const s = app.spec;
  const flow = useMemo(() => normalizeFlow(s.flow, app.description), [s.flow, app.description]);
  const byId = useMemo(() => new Map(flow.nodes.map((n) => [n.id, n] as const)), [flow]);
  const inputNode = flow.nodes.find((n) => n.kind === 'input') || flow.nodes[0];
  const [started, setStarted] = useState(false);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [value, setValue] = useState('');
  const [draft, setDraft] = useState('');
  const [score, setScore] = useState(0);
  const [memory, setMemory] = useState<string[]>([]);
  const [path, setPath] = useState<string[]>([]);
  const [log, setLog] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [aiNote, setAiNote] = useState('');
  const current = (currentId && byId.get(currentId)) || inputNode;
  const safetyBad = checkAll(flowSafetyParts(flow));

  useEffect(() => {
    setStarted(false); setCurrentId(null); setValue(''); setDraft(''); setScore(0);
    setMemory([]); setPath([]); setLog([]); setBusy(false); setDone(false); setAiNote('');
  }, [app.id]);

  function start() {
    if (!inputNode) return;
    onPlay(app.id);
    setStarted(true); setDone(false); setAiNote(''); setBusy(false);
    setCurrentId(inputNode.id); setValue(''); setDraft(inputNode.text || '');
    setScore(0); setMemory([]); setPath([inputNode.id]);
    setLog(['Começou em ' + inputNode.label + '.']);
    beep(660);
  }

  function finishStep(output: string, note: string, addedScore: number, newMemory: string[]) {
    if (!current) return;
    const edge = chooseEdge(flow, current, current.kind === 'input' ? output : value);
    setValue(output);
    if (addedScore) setScore((v) => v + addedScore);
    setMemory(newMemory);
    setLog((prev) => [...prev, current.label + ': ' + note]);
    beep(addedScore ? 880 : 620);
    if (!edge) {
      setDone(true);
      setLog((prev) => [...prev, 'Fim do fluxo (sem próximo bloco).']);
      return;
    }
    setCurrentId(edge.to);
    setPath((prev) => [...prev, edge.to]);
  }

  function executeCurrent(choiceLabel?: string) {
    if (!current || done || busy) return;
    if (safetyBad) { setLog((prev) => [...prev, safetyBad]); return; }
    if (current.kind === 'output') {
      setDone(true);
      setLog((prev) => [...prev, current.label + ': resultado final mostrado.']);
      beep(990);
      return;
    }
    if (current.kind === 'input') {
      finishStep(draft.trim() || current.text.trim(), 'entrada guardada', 0, memory);
      return;
    }
    if (current.kind === 'choice') {
      const opt = choiceLabel || current.options[0] || '';
      const output = opt ? (value ? value + ' → ' + opt : opt) : value;
      const edge = flow.edges.find((e) => e.from === current.id && e.label === opt) || chooseEdge(flow, current, value, opt || undefined);
      setValue(output);
      setLog((prev) => [...prev, current.label + ': você escolheu "' + opt + '".']);
      beep(720);
      if (!edge) { setDone(true); return; }
      setCurrentId(edge.to);
      setPath((prev) => [...prev, edge.to]);
      return;
    }
    if (current.kind === 'text') {
      const t = current.text.trim();
      finishStep(value && t ? value + ' ' + t : t || value, 'texto juntado', 0, memory);
      return;
    }
    if (current.kind === 'transform') {
      finishStep(applyTransform(current.operation, value), 'texto transformado', 0, memory);
      return;
    }
    if (current.kind === 'condition') {
      finishStep(value, 'condição conferida pela palavra-chave', 0, memory);
      return;
    }
    if (current.kind === 'chance') {
      finishStep(value, 'sorteio escolheu o caminho', 0, memory);
      return;
    }
    if (current.kind === 'points') {
      const added = pointsForNode(current, value);
      finishStep(value, '+' + added + ' pontos', added, memory);
      return;
    }
    if (current.kind === 'memory') {
      const nm = value ? [...memory, value] : memory;
      finishStep(nm.join(' • ') || value, 'guardado na memória do fluxo', 0, nm);
      return;
    }
    if (current.kind === 'ai') { void runAi(); }
  }

  async function runAi() {
    if (!current || busy) return;
    setBusy(true);
    const fallback = localAiTransform(value);
    const instruction = current.text.trim() + '\nResponda em português brasileiro, curto, seguro para crianças de 12 anos, sem violencia e sem conteudo adulto. Texto atual: ' + (value || draft || 'uma ideia');
    const badBefore = checkAll([instruction, value, current.label]);
    const finish = (output: string, note: string, bonus: number) => {
      setAiNote(note);
      setBusy(false);
      if (!current) return;
      const edge = chooseEdge(flow, current, value);
      setValue(output);
      if (bonus) setScore((v) => v + bonus);
      setLog((prev) => [...prev, current.label + ': ' + note]);
      beep(840);
      if (!edge) { setDone(true); return; }
      setCurrentId(edge.to);
      setPath((prev) => [...prev, edge.to]);
    };
    if (badBefore) { finish(fallback, 'bloqueado pelo filtro 18+; ajuda local usada e rotulada.', 0); return; }
    try {
      const ctrl = new AbortController();
      const timer = window.setTimeout(() => ctrl.abort(), 35000);
      const res = await fetch('https://text.pollinations.ai/' + encodeURIComponent(instruction) + '?model=openai', { signal: ctrl.signal });
      window.clearTimeout(timer);
      if (!res.ok) throw new Error('IA HTTP ' + res.status);
      const text = (await res.text()).trim().slice(0, 600);
      if (!text) throw new Error('IA vazia');
      if (checkAll([text])) throw new Error('IA retornou texto bloqueado');
      finish(text, 'IA online respondeu de verdade (Pollinations, +2 pontos).', 2);
    } catch {
      finish(fallback, 'a IA online não respondeu agora; ajuda local usada, rotulada sem IA.', 0);
    }
  }

  return (
    <div className="player-box" style={{ background: `linear-gradient(135deg, ${s.color1}, ${s.color2})` }}>
      <div className="flex flex-wrap items-center gap-2 justify-between mb-3">
        <div className="text-sm sm:text-base">
          <strong>{app.title}</strong> · 🧩 Jam de Fluxo · {flow.nodes.length} nós · {flow.edges.length} ligações
          {started && <> · Pontos: <strong>{score}</strong> · Memória: {memory.length}</>}
        </div>
        <button className="btn-small" onClick={start}>{started ? '↻ Reiniciar' : '▶ Jogar'}</button>
      </div>

      {!started && (
        <div className="text-center py-8">
          <div className="text-6xl mb-2">{s.character}</div>
          <p className="mb-1">{app.emoji} {app.description}</p>
          <p className="opacity-80 text-sm mb-4">Siga os blocos um por um: entrada, IA, condições, escolhas, pontos e memória até a saída.</p>
          <div className="flex gap-2 justify-center flex-wrap mb-4">
            {flow.nodes.slice(0, 8).map((n) => <span key={n.id} className="chip">{FLOW_NODE_META[n.kind].icon} {n.label}</span>)}
          </div>
          <button className="btn-primary" onClick={start}>▶ Começar a Jam</button>
        </div>
      )}

      {started && safetyBad && <div className="notice" role="alert">🚫 {safetyBad}</div>}

      {started && !done && current && (
        <div className="py-2">
          <div className="flex gap-2 flex-wrap mb-3">
            {path.map((id, i) => {
              const n = byId.get(id);
              return n ? <span key={id + i} className={'chip' + (id === current.id ? ' on' : '')}>{FLOW_NODE_META[n.kind].icon} {n.label}</span> : null;
            })}
          </div>
          <div className="card p-3" style={{ background: 'rgba(0,0,0,.28)', borderColor: 'rgba(255,255,255,.45)', color: '#fff' }}>
            <p className="font-bold">{FLOW_NODE_META[current.kind].icon} {current.label} <span className="text-xs opacity-80">({FLOW_NODE_META[current.kind].label})</span></p>
            <p className="text-sm opacity-90 mt-1">{FLOW_NODE_META[current.kind].hint}</p>
            {current.kind === 'input' && (
              <>
                <label className="lbl" htmlFor={'flow-input-' + app.id} style={{ color: '#fff' }}>Sua entrada</label>
                <textarea id={'flow-input-' + app.id} className="input" rows={3} maxLength={400} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Escreva sua ideia..." />
              </>
            )}
            {current.kind !== 'input' && value && <p className="mt-3 text-base"><strong>Texto atual:</strong> {value}</p>}
            {current.kind === 'ai' && <p className="text-sm mt-2 opacity-90">Instrução: {current.text}</p>}
            {current.kind === 'condition' && <p className="text-sm mt-2 opacity-90">Palavra-chave: <strong>{current.keyword || '—'}</strong></p>}
            {current.kind === 'points' && <p className="text-sm mt-2 opacity-90">Este bloco soma ponto(s) agora: {pointsForNode(current, value)}.</p>}
            {current.kind === 'choice' && (
              <div className="grid gap-2 mt-3">
                {current.options.map((o) => <button key={o} className="btn-option" disabled={busy} onClick={() => executeCurrent(o)}>{o}</button>)}
              </div>
            )}
            {current.kind === 'ai' && (
              <button className="btn-primary mt-3" disabled={busy || !!safetyBad} onClick={() => { void runAi(); }}>{busy ? 'Pedindo ajuda da IA…' : '✨ Pedir ajuda da IA'}</button>
            )}
            {current.kind !== 'choice' && current.kind !== 'ai' && (
              <button className="btn-primary mt-3" disabled={busy || !!safetyBad} onClick={() => executeCurrent()}>
                {current.kind === 'output' ? '🏁 Ver resultado final' : '▶ Executar e continuar'}
              </button>
            )}
            {aiNote && <p className="text-xs mt-2 opacity-90">{aiNote}</p>}
          </div>
          <div className="mt-3 text-sm flow-log">
            {log.slice(-6).map((line, i) => <p key={i} className="opacity-90">• {line}</p>)}
          </div>
        </div>
      )}

      {started && done && (
        <div className="text-center py-8">
          <div className="text-5xl mb-2">🏆</div>
          <p className="font-bold text-lg">Jam concluída! Pontos: {score}</p>
          <div className="card p-3 mt-3 text-left" style={{ background: 'rgba(0,0,0,.28)', borderColor: 'rgba(255,255,255,.45)', color: '#fff' }}>
            <strong>Resultado final</strong>
            <p className="mt-1">{value || '—'}</p>
            {memory.length > 0 && <p className="text-sm mt-2 opacity-90">Memória do fluxo: {memory.join(' • ')}</p>}
            {aiNote && <p className="text-xs mt-2 opacity-80">IA: {aiNote}</p>}
          </div>
          <button className="btn-primary mt-4" onClick={start}>↻ Jogar de novo</button>
        </div>
      )}
    </div>
  );
}

export default function Player(props: { app: MiniApp; onPlay: (id: string) => void }) {
  if (props.app.spec.template === 'flow') return <FlowPlayer {...props} />;
  return <PlayerInner {...props} />;
}
