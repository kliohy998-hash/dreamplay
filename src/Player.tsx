import { useEffect, useRef, useState } from 'react';
import type { MiniApp } from './types';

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

export default function Player({ app, onPlay }: { app: MiniApp; onPlay: (id: string) => void }) {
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
    newTarget();
  }
  useEffect(() => { setRunning(false); setOver(false); setScore(0); setPhase(1); setQi(0); setNodeId('start'); setFlipped([]); setMatched([]); }, [app.id]);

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
          <strong>{app.title}</strong> · Fase {phase}/{s.levels} · Pontos: <strong>{score}</strong>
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
          <p className="opacity-80 text-sm mb-4">Meta: {s.targetScore} pontos por fase · {s.levels} fases · toque ou clique para jogar</p>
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
