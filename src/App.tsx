import { useEffect, useMemo, useRef, useState } from 'react';
import type { AppState, Comment, FlowSpec, MiniApp, Template } from './types';
import { CATEGORIES, seedApps } from './seed';
import { generateWithAI, localBuild, normalizeSpec } from './ai';
import { checkAll, isBlocked } from './safety';
import { supabaseLive } from './supabaseClient';
import Player from './Player';
import { cloneFlow, flowSafetyParts, normalizeFlow } from './flow';
import FlowStudio from './FlowStudio';

const KEY = 'dreamplay_v3';
const OLD_KEY = 'dreamplay_v2';
const OLD_KEY_V1 = 'dreamplay_v1';
const FLOW_DRAFT_KEY = 'dreamplay_flow_draft_v3';
const TEMPLATES: { id: Template; label: string }[] = [
  { id: 'catch', label: '🎯 Pegar itens' }, { id: 'clicker', label: '👆 Tocar e pontuar' },
  { id: 'quiz', label: '🧠 Quiz' }, { id: 'story', label: '📖 História interativa' }, { id: 'memory', label: '🃏 Jogo da memória' },
  { id: 'wheel', label: '🎡 Roleta' }, { id: 'vote', label: '🗳️ Votação' }, { id: 'gift', label: '🎁 Cartão presenteável' },
  { id: 'reflex', label: '⚡ Reflexo' }, { id: 'choice', label: '🧭 Simulador de escolhas' },
  { id: 'flow', label: '🧩 Jam de Fluxo' },
];
const CHARS = ['🚀','🤖','🦉','🐼','🦄','🏎️','🍕','⚽','🐙','🎨','🦊','🐸','👑','🎮','🍓','🐢'];
const T = {
  pt: { explore: 'Explorar', create: 'Criar', rank: 'Rankings', profile: 'Perfil', settings: 'Ajustes', search: 'Buscar miniapps…', trends: '🔥 Em alta', play: '▶ Jogar', remix: '🔀 Remix', share: '↗ Compartilhar', like: 'Curtir' },
  en: { explore: 'Explore', create: 'Create', rank: 'Rankings', profile: 'Profile', settings: 'Settings', search: 'Search mini-apps…', trends: '🔥 Trending', play: '▶ Play', remix: '🔀 Remix', share: '↗ Share', like: 'Like' },
} as const;

function uid() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36); }
function defaultState(): AppState {
  return {
    apps: seedApps(), comments: [], likedIds: [], favoriteIds: [], blockedUsers: [], reportedIds: [], myDrafts: [],
    profile: { name: 'Play', username: 'play', bio: 'Criador(a) no DreamPlay. Imagine. Crie. Jogue.', avatar: '🚀', followers: ['Lua Criações','Bia Games'], following: ['Lua Criações','Nina Azul','Veloz_BR'], privateProfile: false },
    theme: 'dark', lang: 'pt',
  };
}
function migrateApps(apps: MiniApp[]): MiniApp[] {
  return apps.map((a) => ({ ...a, spec: normalizeSpec(a.spec) }));
}
function load(): AppState {
  try {
    for (const k of [KEY, OLD_KEY, OLD_KEY_V1]) {
      const raw = localStorage.getItem(k);
      if (raw) { const p = JSON.parse(raw) as AppState; if (p && Array.isArray(p.apps)) return { ...defaultState(), ...p, apps: migrateApps(p.apps), myDrafts: migrateApps(p.myDrafts || []) }; }
    }
  } catch { /* novo */ }
  return defaultState();
}
const FEED_BATCH = 12;
const IDEA_CHIPS: { label: string; prompt: string; template: Template }[] = [
  { label: '🎡 Roleta de ideias', prompt: 'Roleta que escolhe uma missão surpresa do dia', template: 'wheel' },
  { label: '🎉 Quem é mais provável?', prompt: 'Quiz de festa: quem é mais provável de fazer algo engraçado?', template: 'quiz' },
  { label: '🎁 Cartão presenteável', prompt: 'Cartão de presente que abre com uma mensagem especial', template: 'gift' },
  { label: '🗳️ Votação da turma', prompt: 'Enquete: qual é o melhor lanche da escola?', template: 'vote' },
  { label: '⚡ Reflexo relâmpago', prompt: 'Teste de reflexo: toque no verde o mais rápido possível', template: 'reflex' },
  { label: '🧭 Simulador de escolhas', prompt: 'Simulador de escolhas numa nave espacial', template: 'choice' },
  { label: '🧩 Jam visual', prompt: 'Jam visual: minha ideia passa pela IA, por uma condição e soma pontos até o resultado', template: 'flow' },
];

export default function App() {
  const [state, setState] = useState<AppState>(load);
  const [view, setView] = useState<'explore' | 'create' | 'rank' | 'profile' | 'settings' | 'detail'>('explore');
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState('Todos');
  const [sort, setSort] = useState<'trend' | 'likes' | 'plays' | 'new'>('trend');
  const [feedTab, setFeedTab] = useState<'foryou' | 'trend' | 'new' | 'following'>('foryou');
  const [visibleCount, setVisibleCount] = useState(FEED_BATCH);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const [commentText, setCommentText] = useState('');
  const saveTimer = useRef<number | null>(null);

  // form de criação
  const [prompt, setPrompt] = useState('');
  const [fTitle, setFTitle] = useState('');
  const [fDesc, setFDesc] = useState('');
  const [fCat, setFCat] = useState('Jogos');
  const [fTemplate, setFTemplate] = useState<Template>('catch');
  const [fChar, setFChar] = useState('🚀');
  const [fColor1, setFColor1] = useState('#7c3aed');
  const [fColor2, setFColor2] = useState('#ec4899');
  const [fSpeed, setFSpeed] = useState(1);
  const [fTarget, setFTarget] = useState(10);
  const [fLevels, setFLevels] = useState(3);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<MiniApp | null>(null);
  const [draftId, setDraftId] = useState<string | null>(null);
  const [remixBase, setRemixBase] = useState<MiniApp | null>(null);
  const [flow, setFlow] = useState<FlowSpec>(() => {
    try {
      const raw = localStorage.getItem(FLOW_DRAFT_KEY);
      if (raw) return normalizeFlow(JSON.parse(raw) as FlowSpec, 'minha ideia brilhante');
    } catch { /* fluxo novo */ }
    return normalizeFlow(undefined, 'minha ideia brilhante');
  });

  const t = T[state.lang];
  useEffect(() => { document.body.classList.toggle('light', state.theme === 'light'); }, [state.theme]);
  useEffect(() => {
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* ignore */ } }, 250);
  }, [state]);
  useEffect(() => {
    const timer = window.setTimeout(() => { try { localStorage.setItem(FLOW_DRAFT_KEY, JSON.stringify(flow)); } catch { /* ignore */ } }, 250);
    return () => window.clearTimeout(timer);
  }, [flow]);

  const visibleApps = useMemo(() => state.apps.filter((a) => !state.blockedUsers.includes(a.creatorName)), [state.apps, state.blockedUsers]);
  const filtered = useMemo(() => {
    let list = visibleApps.filter((a) => !a.draft);
    if (feedTab === 'following') list = list.filter((a) => state.profile.following.includes(a.creatorName));
    if (cat !== 'Todos') list = list.filter((a) => a.category === cat);
    if (query.trim()) { const q = query.toLowerCase(); list = list.filter((a) => (a.title + ' ' + a.description + ' ' + a.creatorName + ' ' + a.category).toLowerCase().includes(q)); }
    const sorted = [...list];
    const trendScore = (a: MiniApp) => a.likes * 3 + a.plays / 10;
    if (feedTab === 'new') sorted.sort((a, b) => b.createdAt - a.createdAt);
    else if (feedTab === 'trend') sorted.sort((a, b) => trendScore(b) - trendScore(a));
    else if (feedTab === 'foryou') {
      // Para voce: mistura categorias (rodizio), comecando pelas mais curtidas de cada uma.
      sorted.sort((a, b) => trendScore(b) - trendScore(a));
      const byCat = new Map<string, MiniApp[]>();
      for (const a of sorted) { const arr = byCat.get(a.category) || []; arr.push(a); byCat.set(a.category, arr); }
      const out: MiniApp[] = []; let progressed = true;
      while (out.length < sorted.length && progressed) {
        progressed = false;
        for (const arr of byCat.values()) { const n = arr.shift(); if (n) { out.push(n); progressed = true; } }
      }
      return out;
    } else if (sort === 'likes') sorted.sort((a, b) => b.likes - a.likes);
    else if (sort === 'plays') sorted.sort((a, b) => b.plays - a.plays);
    else if (sort === 'new') sorted.sort((a, b) => b.createdAt - a.createdAt);
    else sorted.sort((a, b) => trendScore(b) - trendScore(a));
    return sorted;
  }, [visibleApps, cat, query, sort, feedTab, state.profile.following]);
  const visibleFiltered = filtered.slice(0, visibleCount);
  useEffect(() => { setVisibleCount(FEED_BATCH); }, [feedTab, cat, query]);
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const obs = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) setVisibleCount((c) => (c < filtered.length ? c + FEED_BATCH : c));
    }, { rootMargin: '240px' });
    obs.observe(el);
    return () => obs.disconnect();
  }, [filtered.length, feedTab, cat, query]);
  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 1) return [] as string[];
    const pool = new Set<string>();
    for (const a of visibleApps) { pool.add(a.title); pool.add(a.category); pool.add(a.creatorName); }
    return [...pool].filter((x) => x.toLowerCase().includes(q)).slice(0, 6);
  }, [query, visibleApps]);

  const selected = state.apps.find((a) => a.id === selectedId) || null;
  const myApps = state.apps.filter((a) => a.creatorId === 'me');
  const favApps = state.apps.filter((a) => state.favoriteIds.includes(a.id));
  const creators = useMemo(() => {
    const m = new Map<string, { name: string; followers: number; apps: number; plays: number }>();
    for (const a of state.apps) {
      const cur = m.get(a.creatorName) || { name: a.creatorName, followers: 100 + a.creatorName.length * 37, apps: 0, plays: 0 };
      cur.apps++; cur.plays += a.plays; m.set(a.creatorName, cur);
    }
    return [...m.values()].sort((a, b) => b.plays - a.plays);
  }, [state.apps]);

  function flash(s: string) { setMsg(s); window.setTimeout(() => setMsg(''), 4500); }
  function onPlay(id: string) { setState((s) => ({ ...s, apps: s.apps.map((a) => a.id === id ? { ...a, plays: a.plays + 1 } : a) })); }
  function toggleLike(a: MiniApp) {
    const liked = state.likedIds.includes(a.id);
    setState((s) => ({
      ...s,
      likedIds: liked ? s.likedIds.filter((x) => x !== a.id) : [...s.likedIds, a.id],
      apps: s.apps.map((x) => x.id === a.id ? { ...x, likes: Math.max(0, x.likes + (liked ? -1 : 1)) } : x),
    }));
  }
  function toggleFav(id: string) {
    setState((s) => ({ ...s, favoriteIds: s.favoriteIds.includes(id) ? s.favoriteIds.filter((x) => x !== id) : [...s.favoriteIds, id] }));
    flash(state.favoriteIds.includes(id) ? 'Removido dos favoritos.' : 'Adicionado aos favoritos ⭐');
  }
  async function shareApp(a: MiniApp) {
    const text = `Jogue "${a.title}" no DreamPlay! — ${a.description}`;
    try {
      if (navigator.share) { await navigator.share({ title: 'DreamPlay: ' + a.title, text, url: location.href }); return; }
      throw new Error('no-share');
    } catch {
      try { await navigator.clipboard.writeText(text + ' ' + location.href.split('#')[0] + '#app=' + a.id); flash('Link copiado para compartilhar 🔗'); }
      catch { flash('Não deu para compartilhar automaticamente. Copie o endereço da página.'); }
    }
  }
  function startRemix(a: MiniApp) {
    const bad = checkAll([a.title, a.description, ...flowSafetyParts(a.spec.flow)]);
    if (bad) { flash(bad); return; }
    setFlow(cloneFlow(normalizeFlow(a.spec.flow, a.description)));
    setRemixBase(a); setDraftId(null);
    setPrompt('Remix de: ' + a.title + ' — ' + a.description);
    setFTitle(a.title + ' (remix)'); setFDesc(a.description);
    setFCat(a.category); setFTemplate(a.spec.template); setFChar(a.spec.character);
    setFColor1(a.spec.color1); setFColor2(a.spec.color2);
    setFSpeed(a.spec.speed); setFTarget(a.spec.targetScore); setFLevels(a.spec.levels);
    setPreview({ ...a, id: 'preview', title: a.title + ' (remix)', emoji: a.spec.character, spec: JSON.parse(JSON.stringify(a.spec)) as MiniApp['spec'] });
    setView('create');
    flash(`Remix de "${a.title}" aberto como cópia independente. Crédito original preservado: ${a.creatorName}.`);
  }
  function openDetail(a: MiniApp) { setSelectedId(a.id); setView('detail'); }

  async function handleGenerate(regen = false) {
    const bad = checkAll([prompt, fTitle, fDesc]);
    if (bad) { flash(bad); return; }
    if (!prompt.trim()) { flash(state.lang === 'pt' ? 'Descreva sua ideia primeiro.' : 'Describe your idea first.'); return; }
    setBusy(true);
    try {
      const params = { prompt: prompt.trim(), category: fCat, template: fTemplate, character: fChar, color1: fColor1, color2: fColor2, speed: fSpeed, targetScore: fTarget, levels: fLevels, seed: Math.floor(Math.random() * 1e9) };
      const r = await generateWithAI(params);
      const bad2 = checkAll([r.title, r.description]);
      if (bad2) { flash(bad2); return; }
      if (!fTitle.trim()) setFTitle(r.title);
      if (!fDesc.trim()) setFDesc(r.description);
      const app: MiniApp = {
        id: draftId || uid(), title: (fTitle.trim() || r.title).slice(0, 60), description: (fDesc.trim() || r.description).slice(0, 180),
        category: fCat, creatorId: 'me', creatorName: state.profile.name, emoji: r.spec.character,
        likes: 0, plays: 0, origin: r.origin, draft: true, createdAt: Date.now(), spec: r.spec,
        remixOfId: remixBase?.id, remixOfTitle: remixBase?.title, remixOfCreator: remixBase?.creatorName,
      };
      setFlow(cloneFlow(r.spec.flow));
      setDraftId(app.id); setPreview(app);
      setState((s) => ({ ...s, myDrafts: [app, ...s.myDrafts.filter((d) => d.id !== app.id)] }));
      flash((regen ? 'Regenerado! ' : 'Gerado! ') + r.note);
    } finally { setBusy(false); }
  }
  function currentFormApp(publish: boolean): MiniApp | null {
    const bad = checkAll([prompt, fTitle, fDesc]);
    if (bad) { flash(bad); return null; }
    if (!fTitle.trim() || !prompt.trim()) { flash('Dê um título e descreva a ideia para salvar/publicar.'); return null; }
    const spec = preview?.spec && preview.creatorId === 'me' ? preview.spec : localBuild({ prompt: prompt.trim(), category: fCat, template: fTemplate, character: fChar, color1: fColor1, color2: fColor2, speed: fSpeed, targetScore: fTarget, levels: fLevels, seed: 42 }).spec;
    spec.color1 = fColor1; spec.color2 = fColor2; spec.character = fChar; spec.template = fTemplate; spec.speed = fSpeed; spec.targetScore = fTarget; spec.levels = fLevels;
    if (fTemplate === 'flow') {
      spec.flow = cloneFlow(normalizeFlow(flow, prompt));
      const badFlow = checkAll(flowSafetyParts(spec.flow));
      if (badFlow) { flash(badFlow); return null; }
    }
    return {
      id: draftId || uid(), title: fTitle.trim().slice(0, 60), description: (fDesc.trim() || prompt.trim()).slice(0, 180),
      category: fCat, creatorId: 'me', creatorName: state.profile.name, emoji: fChar,
      likes: preview && !publish ? preview.likes : 0, plays: preview && !publish ? preview.plays : 0,
      origin: preview?.origin || 'local_sem_ia', draft: !publish, createdAt: Date.now(), spec,
      remixOfId: remixBase?.id, remixOfTitle: remixBase?.title, remixOfCreator: remixBase?.creatorName,
    };
  }
  function saveDraft() {
    const a = currentFormApp(false); if (!a) return;
    setDraftId(a.id); setPreview(a);
    setState((s) => ({ ...s, myDrafts: [a, ...s.myDrafts.filter((d) => d.id !== a.id)] }));
    flash('Rascunho salvo neste aparelho ✅ (salvamento automático ativo)');
  }
  function publish() {
    const a = currentFormApp(true); if (!a) return;
    const pub = { ...a, draft: false };
    setState((s) => ({ ...s, apps: [pub, ...s.apps], myDrafts: s.myDrafts.filter((d) => d.id !== a.id), likedIds: s.likedIds }));
    flash('Publicado no Explorar! 🎉 Abra Jogar para testar.');
    setSelectedId(pub.id); setView('detail');
  }
  function loadDraft(d: MiniApp) {
    setDraftId(d.id); setPrompt(d.description); setFTitle(d.title); setFDesc(d.description); setFCat(d.category);
    setFTemplate(d.spec.template); setFChar(d.spec.character); setFColor1(d.spec.color1); setFColor2(d.spec.color2);
    setFSpeed(d.spec.speed); setFTarget(d.spec.targetScore); setFLevels(d.spec.levels);
    setFlow(cloneFlow(normalizeFlow(d.spec.flow, d.description)));
    setPreview(d); setRemixBase(d.remixOfId ? state.apps.find((x) => x.id === d.remixOfId) || null : null);
    setView('create'); flash('Rascunho carregado.');
  }
  function deleteDraft(id: string) { setState((s) => ({ ...s, myDrafts: s.myDrafts.filter((d) => d.id !== id) })); flash('Rascunho excluído.'); }

  function addComment(a: MiniApp) {
    const bad = checkAll([commentText]);
    if (bad) { flash(bad); return; }
    if (!commentText.trim()) return;
    const c: Comment = { id: uid(), appId: a.id, author: state.profile.username, text: commentText.trim().slice(0, 280), at: Date.now() };
    setState((s) => ({ ...s, comments: [...s.comments, c] }));
    setCommentText(''); flash('Comentário publicado.');
  }
  function toggleFollow(name: string) {
    setState((s) => {
      const has = s.profile.following.includes(name);
      return { ...s, profile: { ...s.profile, following: has ? s.profile.following.filter((x) => x !== name) : [...s.profile.following, name] } };
    });
  }
  function reportApp(a: MiniApp) {
    if (state.reportedIds.includes(a.id)) { flash('Você já denunciou esta criação.'); return; }
    setState((s) => ({ ...s, reportedIds: [...s.reportedIds, a.id] }));
    flash('Denúncia registrada neste aparelho. A moderação vai revisar (modo local).');
  }
  function blockCreator(name: string) {
    setState((s) => ({ ...s, blockedUsers: [...s.blockedUsers, name] }));
    flash(`@${name} bloqueado(a). As criações dessa pessoa saíram do seu Explorar.`);
    setView('explore');
  }
  function deleteLocal() {
    try { [KEY, OLD_KEY, OLD_KEY_V1, FLOW_DRAFT_KEY].forEach((k) => localStorage.removeItem(k)); } catch { /* ignore */ }
    setState(defaultState()); setView('explore'); flash('Dados locais apagados neste aparelho.');
  }

  const liveFlowApp: MiniApp = {
    id: preview?.id || 'flow-live-preview',
    title: fTitle.trim() || 'Minha Jam',
    description: fDesc.trim() || prompt.trim() || 'Jam visual do DreamPlay: ligue os blocos e rode.',
    category: fCat, creatorId: 'me', creatorName: state.profile.name, emoji: fChar,
    likes: preview?.likes || 0, plays: preview?.plays || 0, origin: preview?.origin || 'local_sem_ia',
    createdAt: preview?.createdAt || Date.now(),
    spec: {
      ...localBuild({ prompt: prompt.trim() || 'minha ideia brilhante', category: fCat, template: 'flow', character: fChar, color1: fColor1, color2: fColor2, speed: fSpeed, targetScore: fTarget, levels: fLevels, seed: 42 }).spec,
      template: 'flow', color1: fColor1, color2: fColor2, character: fChar, speed: fSpeed, targetScore: fTarget, levels: fLevels,
      flow: cloneFlow(flow),
    },
  };

  const trends = [...filtered].slice(0, 5);
  const navItems: { id: typeof view; label: string }[] = [
    { id: 'explore', label: '🧭 ' + t.explore }, { id: 'create', label: '✨ ' + t.create },
    { id: 'rank', label: '🏆 ' + t.rank }, { id: 'profile', label: '👤 ' + t.profile }, { id: 'settings', label: '⚙️ ' + t.settings },
  ];

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 border-b" style={{ borderColor: 'var(--line)', background: 'var(--bg)' }}>
        <div className="max-w-6xl mx-auto px-3 py-3 flex items-center gap-2 flex-wrap">
          <div className="text-2xl font-black"><span className="grad">DreamPlay</span></div>
          <div className="text-sm" style={{ color: 'var(--muted)' }}>Imagine. Crie. Jogue.</div>
          <span className="notice" style={{ padding: '.25rem .6rem', fontSize: '.75rem' }}>{supabaseLive ? 'Supabase ligado' : 'Modo local neste aparelho (sem backend público)'} · v3.0.0</span>
          <nav className="flex gap-1 overflow-x-auto ml-auto w-full sm:w-auto pb-1">
            {navItems.map((n) => <button key={n.id} className={'navbtn' + (view === n.id ? ' on' : '')} onClick={() => setView(n.id)}>{n.label}</button>)}
          </nav>
        </div>
      </header>

      {msg && <div className="max-w-6xl mx-auto px-3 mt-3"><div className="notice" role="status">{msg}</div></div>}

      <main className="max-w-6xl mx-auto px-3 pb-16">
        {view === 'explore' && (
          <section>
            <div className="feedtabs mt-4" role="tablist" aria-label="Abas do feed">
              {([['foryou', '✨ Para você'], ['trend', '🔥 Em alta'], ['new', '🆕 Novos'], ['following', '👥 Seguindo']] as const).map(([id, label]) => (
                <button key={id} role="tab" aria-selected={feedTab === id} className={'chip' + (feedTab === id ? ' on' : '')} onClick={() => setFeedTab(id)}>{label}</button>
              ))}
            </div>
            <div className="flex gap-2 mt-3 flex-wrap">
              <input className="input flex-1 min-w-[200px]" list="dp-suggest" placeholder={t.search} value={query} onChange={(e) => setQuery(e.target.value)} aria-label={t.search} />
              <datalist id="dp-suggest">
                {[...new Set(visibleApps.flatMap((a) => [a.title, a.category, a.creatorName]))].slice(0, 80).map((s) => <option key={s} value={s} />)}
              </datalist>
              <select className="input w-auto" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Ordenar">
                <option value="trend">🔥 Em alta</option><option value="likes">❤️ Curtidas</option><option value="plays">▶ Reproduções</option><option value="new">🆕 Mais novos</option>
              </select>
            </div>
            {suggestions.length > 0 && (
              <div className="flex gap-2 mt-2 flex-wrap" aria-label="Sugestões de busca">
                <span className="text-sm" style={{ color: 'var(--muted)' }}>Sugestões:</span>
                {suggestions.map((sg) => <button key={sg} className="chip" onClick={() => setQuery(sg)}>{sg}</button>)}
              </div>
            )}
            <div className="flex gap-2 mt-3 overflow-x-auto pb-1">
              {['Todos', ...CATEGORIES].map((c) => <button key={c} className={'chip' + (cat === c ? ' on' : '')} onClick={() => setCat(c)}>{c}</button>)}
            </div>
            {trends.length > 0 && cat === 'Todos' && !query && (
              <div className="card p-3 mt-4">
                <h2 className="font-bold mb-2">{t.trends}</h2>
                <div className="flex gap-2 flex-wrap">{trends.map((a, i) => <button key={a.id} className="chip" onClick={() => openDetail(a)}>{i + 1}. {a.emoji} {a.title} · ▶ {a.plays.toLocaleString('pt-BR')}</button>)}</div>
              </div>
            )}
            {filtered.length === 0 && feedTab === 'following' && <div className="notice mt-4">Você ainda não segue ninguém com miniapps aqui. Toque em <strong>Seguir criador</strong> em uma criação e ela aparece nesta aba 👥</div>}
            {filtered.length === 0 && feedTab !== 'following' && <div className="notice mt-4">Nenhum miniapp encontrado. Tente outra busca ou crie o primeiro na aba Criar ✨</div>}
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-4">
              {visibleFiltered.map((a) => (
                <article key={a.id} className="card overflow-hidden flex flex-col">
                  <button onClick={() => openDetail(a)} className="text-left" style={{ background: `linear-gradient(135deg,${a.spec.color1},${a.spec.color2})` }} aria-label={'Abrir ' + a.title}>
                    <div className="h-32 flex items-center justify-center text-7xl">{a.spec.character}</div>
                  </button>
                  <div className="p-3 flex flex-col gap-1 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-bold leading-tight">{a.title}</h3>
                      <span className="chip" style={{ fontSize: '.72rem' }}>{a.category}</span>
                    </div>
                    <p className="text-sm" style={{ color: 'var(--muted)' }}>{a.description}</p>
                    <p className="text-sm">por <button className="underline" onClick={() => { setView('profile'); }}>{a.creatorName}</button>
                      {a.remixOfTitle && <span> · remix de {a.remixOfCreator}</span>}</p>
                    <p className="text-sm" style={{ color: 'var(--muted)' }}>❤️ {a.likes.toLocaleString('pt-BR')} · ▶ {a.plays.toLocaleString('pt-BR')} · {a.origin === 'ia_pollinations' ? 'IA real' : a.origin === 'preset' ? 'Modelo DreamPlay' : 'Local sem IA'}</p>
                    <div className="flex gap-2 mt-auto pt-2 flex-wrap">
                      <button className="btn-primary" onClick={() => openDetail(a)}>{t.play}</button>
                      <button className="btn-small" onClick={() => startRemix(a)}>{t.remix}</button>
                      <button className="btn-small" onClick={() => shareApp(a)}>{t.share}</button>
                      <button className="btn-small" onClick={() => toggleLike(a)} aria-label="Curtir">{state.likedIds.includes(a.id) ? '❤️' : '🤍'}</button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
            {filtered.length > 0 && (
              <div className="loadmore-wrap">
                <div ref={sentinelRef} aria-hidden="true" style={{ height: 1 }} />
                <p className="text-sm" style={{ color: 'var(--muted)' }}>Mostrando {visibleFiltered.length} de {filtered.length} miniapps da biblioteca deste aparelho — role para carregar mais, como um feed.</p>
                {visibleFiltered.length < filtered.length && <button className="btn-primary" onClick={() => setVisibleCount((c) => c + FEED_BATCH)}>Carregar mais miniapps</button>}
              </div>
            )}
          </section>
        )}

        {view === 'detail' && selected && (
          <section className="mt-4">
            <button className="btn-small mb-3" onClick={() => setView('explore')}>← Voltar ao Explorar</button>
            <div className="card p-3">
              <h1 className="text-2xl font-black">{selected.emoji} {selected.title}</h1>
              <p className="mt-1">{selected.description}</p>
              <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>
                Criador: {selected.creatorName} · {selected.category} · ❤️ {selected.likes} · ▶ {selected.plays}
                {selected.origin === 'ia_pollinations' ? ' · Gerado por IA real (Pollinations)' : selected.origin === 'local_sem_ia' ? ' · Motor local (sem IA)' : ' · Modelo do DreamPlay'}
                {selected.remixOfTitle && <> · Remix de “{selected.remixOfTitle}” por {selected.remixOfCreator}</>}
              </p>
              <div className="flex gap-2 mt-3 flex-wrap">
                <button className="btn-small" onClick={() => toggleLike(selected)}>{state.likedIds.includes(selected.id) ? '❤️ Curtido' : '🤍 Curtir'}</button>
                <button className="btn-small" onClick={() => toggleFav(selected.id)}>{state.favoriteIds.includes(selected.id) ? '⭐ Favorito' : '☆ Favoritar'}</button>
                <button className="btn-small" onClick={() => startRemix(selected)}>{t.remix}</button>
                <button className="btn-small" onClick={() => shareApp(selected)}>{t.share}</button>
                <button className="btn-small" onClick={() => { if (selected.creatorName !== state.profile.name) toggleFollow(selected.creatorName); }}>{state.profile.following.includes(selected.creatorName) ? 'Seguindo ✓' : 'Seguir criador'}</button>
                <button className="btn-small" onClick={() => reportApp(selected)}>🚩 Denunciar</button>
                {selected.creatorName !== state.profile.name && <button className="btn-small" onClick={() => blockCreator(selected.creatorName)}>🚫 Bloquear criador</button>}
              </div>
            </div>
            <div className="mt-4"><Player app={selected} onPlay={onPlay} /></div>
            <div className="card p-3 mt-4">
              <h2 className="font-bold mb-2">Comentários</h2>
              <p className="text-xs mb-2" style={{ color: 'var(--muted)' }}>Comentários passam pelo bloqueio 18+. Sem mensagens privadas com desconhecidos no DreamPlay.</p>
              {state.comments.filter((c) => c.appId === selected.id).length === 0 && <p style={{ color: 'var(--muted)' }}>Nenhum comentário ainda. Seja o primeiro!</p>}
              {state.comments.filter((c) => c.appId === selected.id).map((c) => (
                <div key={c.id} className="border-t py-2" style={{ borderColor: 'var(--line)' }}>
                  <strong>@{c.author}</strong> <span className="text-xs" style={{ color: 'var(--muted)' }}>{new Date(c.at).toLocaleDateString('pt-BR')}</span>
                  <p>{c.text}</p>
                </div>
              ))}
              <div className="flex gap-2 mt-3 flex-wrap">
                <input className="input flex-1 min-w-[180px]" placeholder="Escreva um comentário…" value={commentText} maxLength={280}
                  onChange={(e) => setCommentText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') addComment(selected); }} aria-label="Comentário" />
                <button className="btn-primary" onClick={() => addComment(selected)}>Comentar</button>
              </div>
            </div>
          </section>
        )}

        {view === 'create' && (
          <section className="mt-4">
            <div className="grid lg:grid-cols-2 gap-4">
            <div className="card p-4">
              <h1 className="text-xl font-black">✨ Criar com IA</h1>
              <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>Descreva sua ideia ou monte uma Jam visual. Se a IA real responder, a criação é rotulada “IA real”. Se falhar, entra o motor local rotulado “sem IA” — nunca fingido. Na Jam de Fluxo, você liga blocos, roda o playground e publica o fluxo jogável.</p>
              {remixBase && <div className="notice mt-2">Remix de “{remixBase.title}” por <strong>{remixBase.creatorName}</strong> — cópia independente, crédito preservado.</div>}
              <label className="lbl">Ideias para começar (toque para preencher)</label>
              <div className="flex gap-2 flex-wrap">
                {IDEA_CHIPS.map((ic) => <button key={ic.label} className="chip" onClick={() => { setPrompt(ic.prompt); setFTemplate(ic.template); }}>{ic.label}</button>)}
              </div>
              <label className="lbl" htmlFor="dp-prompt">Sua ideia</label>
              <textarea id="dp-prompt" className="input" rows={3} maxLength={400} placeholder="Ex.: Crie um jogo de plataforma com obstáculos e personagem…" value={prompt} onChange={(e) => setPrompt(e.target.value)} />
              <label className="lbl" htmlFor="dp-title">Título</label>
              <input id="dp-title" className="input" maxLength={60} value={fTitle} onChange={(e) => setFTitle(e.target.value)} placeholder="Título do miniapp" />
              <label className="lbl" htmlFor="dp-desc">Descrição</label>
              <input id="dp-desc" className="input" maxLength={180} value={fDesc} onChange={(e) => setFDesc(e.target.value)} placeholder="Descrição curta" />
              <label className="lbl" htmlFor="dp-cat">Categoria</label>
              <select id="dp-cat" className="input" value={fCat} onChange={(e) => setFCat(e.target.value)}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
              <label className="lbl">Tipo de experiência</label>
              <div className="flex gap-2 flex-wrap">{TEMPLATES.map((x) => <button key={x.id} className={'chip' + (fTemplate === x.id ? ' on' : '')} onClick={() => { setFTemplate(x.id); if (x.id === 'flow' && !prompt.trim()) setPrompt('Jam visual: minha ideia passa pela IA, por uma condição e soma pontos até o resultado'); }}>{x.label}</button>)}</div>
              <label className="lbl">Personagem</label>
              <div className="flex gap-2 flex-wrap">{CHARS.map((c) => <button key={c} aria-label={'Personagem ' + c} className={'chip' + (fChar === c ? ' on' : '')} style={{ fontSize: '1.2rem' }} onClick={() => setFChar(c)}>{c}</button>)}</div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="lbl" htmlFor="dp-c1">Cor 1</label><input id="dp-c1" type="color" className="input" value={fColor1} onChange={(e) => setFColor1(e.target.value)} /></div>
                <div><label className="lbl" htmlFor="dp-c2">Cor 2</label><input id="dp-c2" type="color" className="input" value={fColor2} onChange={(e) => setFColor2(e.target.value)} /></div>
              </div>
              <label className="lbl">Velocidade: {fSpeed === 1 ? 'Lenta' : fSpeed === 2 ? 'Normal' : 'Rápida'}</label>
              <input type="range" min={1} max={3} value={fSpeed} onChange={(e) => setFSpeed(Number(e.target.value))} className="w-full" aria-label="Velocidade" />
              <label className="lbl">Meta de pontos por fase: {fTarget}</label>
              <input type="range" min={5} max={25} step={5} value={fTarget} onChange={(e) => setFTarget(Number(e.target.value))} className="w-full" aria-label="Meta de pontos" />
              <label className="lbl">Fases: {fLevels}</label>
              <input type="range" min={1} max={5} value={fLevels} onChange={(e) => setFLevels(Number(e.target.value))} className="w-full" aria-label="Fases" />
              <div className="flex gap-2 flex-wrap mt-4">
                <button className="btn-primary" disabled={busy} onClick={() => handleGenerate(false)}>{busy ? 'Gerando…' : '✨ Gerar'}</button>
                <button className="btn-small" disabled={busy} onClick={() => handleGenerate(true)}>↻ Regenerar</button>
                <button className="btn-small" onClick={saveDraft}>💾 Salvar rascunho</button>
                <button className="btn-primary" onClick={publish}>🚀 Publicar</button>
              </div>
              <p className="text-xs mt-2" style={{ color: 'var(--muted)' }}>Salvamento automático dos rascunhos neste aparelho. Editar = ajustar título, descrição, cores, personagem e regras aqui e gerar de novo.</p>
            </div>
            <div>
              <h2 className="font-bold mb-2">Pré-visualização</h2>
              {fTemplate === 'flow' ? <Player app={liveFlowApp} onPlay={() => {}} />
                : preview ? <Player app={{ ...preview, spec: { ...preview.spec, color1: fColor1, color2: fColor2, character: fChar, template: fTemplate } }} onPlay={() => {}} />
                : <div className="notice">Clique em <strong>Gerar</strong> para ver a prévia jogável aqui. Depois você pode editar, regenerar, salvar como rascunho ou publicar.</div>}
              <div className="card p-3 mt-4">
                <h3 className="font-bold mb-2">Meus rascunhos ({state.myDrafts.length})</h3>
                {state.myDrafts.length === 0 && <p style={{ color: 'var(--muted)' }}>Nenhum rascunho salvo ainda.</p>}
                {state.myDrafts.map((d) => (
                  <div key={d.id} className="flex items-center gap-2 border-t py-2 flex-wrap" style={{ borderColor: 'var(--line)' }}>
                    <span className="text-2xl">{d.spec.character}</span>
                    <span className="flex-1 min-w-[140px]">{d.title}<span className="block text-xs" style={{ color: 'var(--muted)' }}>{d.origin === 'ia_pollinations' ? 'IA real' : 'Local sem IA'}{d.remixOfTitle ? ' · remix de ' + d.remixOfTitle : ''}</span></span>
                    <button className="btn-small" onClick={() => loadDraft(d)}>Continuar editando</button>
                    <button className="btn-small" onClick={() => deleteDraft(d.id)}>Excluir</button>
                  </div>
                ))}
              </div>
            </div>
            </div>
            {fTemplate === 'flow' && <FlowStudio flow={flow} onChange={(next) => setFlow(next)} onMessage={flash} />}
          </section>
        )}

        {view === 'rank' && (
          <section className="mt-4 grid md:grid-cols-2 gap-4">
            <div className="card p-4">
              <h1 className="text-xl font-black mb-3">🏆 Criadores mais jogados</h1>
              {creators.map((c, i) => (
                <div key={c.name} className="flex items-center gap-2 border-t py-2 flex-wrap" style={{ borderColor: 'var(--line)' }}>
                  <strong>#{i + 1}</strong><span className="flex-1">{c.name}<span className="block text-xs" style={{ color: 'var(--muted)' }}>{c.apps} miniapps · ▶ {c.plays.toLocaleString('pt-BR')}</span></span>
                  {c.name !== state.profile.name && <button className="btn-small" onClick={() => toggleFollow(c.name)}>{state.profile.following.includes(c.name) ? 'Seguindo ✓' : 'Seguir'}</button>}
                </div>
              ))}
            </div>
            <div className="card p-4">
              <h1 className="text-xl font-black mb-3">🔥 Miniapps populares</h1>
              {[...visibleApps].sort((a, b) => b.plays - a.plays).slice(0, 10).map((a, i) => (
                <div key={a.id} className="flex items-center gap-2 border-t py-2" style={{ borderColor: 'var(--line)' }}>
                  <strong>#{i + 1}</strong><span className="text-2xl">{a.spec.character}</span>
                  <button className="flex-1 text-left underline" onClick={() => openDetail(a)}>{a.title}</button>
                  <span className="text-sm" style={{ color: 'var(--muted)' }}>▶ {a.plays.toLocaleString('pt-BR')} · ❤️ {a.likes}</span>
                </div>
              ))}
              <p className="text-xs mt-3" style={{ color: 'var(--muted)' }}>Rankings calculados dos dados reais deste aparelho (curtidas e reproduções).</p>
            </div>
          </section>
        )}

        {view === 'profile' && (
          <section className="mt-4">
            <div className="card p-4">
              <div className="flex gap-3 items-center flex-wrap">
                <span className="text-6xl">{state.profile.avatar}</span>
                <div>
                  <h1 className="text-2xl font-black">{state.profile.name}</h1>
                  <p style={{ color: 'var(--muted)' }}>@{state.profile.username} · {state.profile.privateProfile ? 'Perfil privado' : 'Perfil público'}</p>
                  <p>{state.profile.bio}</p>
                  <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>Seguidores: {state.profile.followers.length} · Seguindo: {state.profile.following.length} · Publicações: {myApps.length} · Favoritos: {favApps.length} · Rascunhos: {state.myDrafts.length}</p>
                </div>
              </div>
              <div className="grid sm:grid-cols-3 gap-3 mt-4">
                <div><label className="lbl" htmlFor="pf-name">Nome</label><input id="pf-name" className="input" value={state.profile.name} onChange={(e) => setState((s) => ({ ...s, profile: { ...s.profile, name: e.target.value } }))} /></div>
                <div><label className="lbl" htmlFor="pf-user">Nome de usuário</label><input id="pf-user" className="input" value={state.profile.username} onChange={(e) => setState((s) => ({ ...s, profile: { ...s.profile, username: e.target.value.replace(/\s+/g, '') } }))} /></div>
                <div><label className="lbl">Foto de perfil</label><div className="flex gap-1 flex-wrap">{CHARS.slice(0, 8).map((c) => <button key={c} className={'chip' + (state.profile.avatar === c ? ' on' : '')} onClick={() => setState((s) => ({ ...s, profile: { ...s.profile, avatar: c } }))} aria-label={'Avatar ' + c}>{c}</button>)}</div></div>
              </div>
              <label className="lbl" htmlFor="pf-bio">Biografia</label>
              <input id="pf-bio" className="input" maxLength={140} value={state.profile.bio} onChange={(e) => setState((s) => ({ ...s, profile: { ...s.profile, bio: e.target.value } }))} />
              <p className="text-xs mt-2" style={{ color: 'var(--muted)' }}>Salva automaticamente neste aparelho. Com o Supabase ligado por um adulto, o perfil passa a valer em todos os aparelhos.</p>
            </div>
            <div className="grid md:grid-cols-3 gap-4 mt-4">
              <div className="card p-3"><h2 className="font-bold mb-2">Minhas publicações</h2>{myApps.length === 0 && <p style={{ color: 'var(--muted)' }}>Nenhuma ainda — crie na aba Criar.</p>}{myApps.map((a) => <button key={a.id} className="block underline py-1" onClick={() => openDetail(a)}>{a.spec.character} {a.title}</button>)}</div>
              <div className="card p-3"><h2 className="font-bold mb-2">Favoritos</h2>{favApps.length === 0 && <p style={{ color: 'var(--muted)' }}>Toque em ☆ Favoritar em uma criação.</p>}{favApps.map((a) => <button key={a.id} className="block underline py-1" onClick={() => openDetail(a)}>{a.spec.character} {a.title}</button>)}</div>
              <div className="card p-3"><h2 className="font-bold mb-2">Seguindo</h2>{state.profile.following.map((n) => <div key={n} className="flex justify-between py-1"><span>{n}</span><button className="btn-small" onClick={() => toggleFollow(n)}>Deixar de seguir</button></div>)}</div>
            </div>
          </section>
        )}

        {view === 'settings' && (
          <section className="mt-4 max-w-2xl">
            <div className="card p-4">
              <h1 className="text-xl font-black mb-3">⚙️ Ajustes</h1>
              <label className="lbl">Tema</label>
              <div className="flex gap-2"><button className={'chip' + (state.theme === 'dark' ? ' on' : '')} onClick={() => setState((s) => ({ ...s, theme: 'dark' }))}>🌙 Escuro</button><button className={'chip' + (state.theme === 'light' ? ' on' : '')} onClick={() => setState((s) => ({ ...s, theme: 'light' }))}>☀️ Claro</button></div>
              <label className="lbl">Idioma / Language</label>
              <div className="flex gap-2"><button className={'chip' + (state.lang === 'pt' ? ' on' : '')} onClick={() => setState((s) => ({ ...s, lang: 'pt' }))}>Português</button><button className={'chip' + (state.lang === 'en' ? ' on' : '')} onClick={() => setState((s) => ({ ...s, lang: 'en' }))}>English</button></div>
              <label className="flex items-center gap-2 mt-4"><input type="checkbox" checked={state.profile.privateProfile} onChange={(e) => setState((s) => ({ ...s, profile: { ...s.profile, privateProfile: e.target.checked } }))} /> Perfil privado (só mostra o essencial)</label>
              <div className="notice mt-4">
                <strong>Privacidade e segurança</strong>
                <p className="mt-1">Bloqueio 18+ sempre ligado (antes de gerar, salvar, editar, remixar, publicar e comentar). Sem mensagens privadas com desconhecidos. Sem cartão, sem assinatura obrigatória. Denuncie e bloqueie em qualquer criação.</p>
                <p className="mt-1">Backend: {supabaseLive ? 'Supabase ligado pelas variáveis do servidor (URL + anon key).' : 'agora tudo fica salvo só neste aparelho. Um adulto pode criar o projeto Supabase grátis e ligar pelas variáveis VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY — ver README e a pasta supabase/.'}</p>
              </div>
              <div className="notice mt-3">
                <strong>Central de ajuda</strong>
                <p className="mt-1">1) Explorar: use as abas Para você / Em alta / Novos / Seguindo, busque com sugestões, role para carregar mais lotes e toque em uma capa para jogar. 2) Criar: descreva a ideia, escolha personagem/cores/regras, Gerar, jogue na prévia, Regenerar se quiser, Salvar rascunho ou Publicar. 3) Remix: cópia independente com crédito ao criador original. 4) Jam visual: no Criar, escolha Jam de Fluxo, ligue os blocos no canvas, rode o playground, salve o rascunho ou publique e jogue no Explorar. 5) Se a IA falhar, o app usa o motor local e rotula “sem IA”.</p>
              </div>
              <button className="btn-small mt-4" onClick={deleteLocal}>🗑️ Excluir meus dados locais deste aparelho</button>
            </div>
          </section>
        )}
      </main>
      <footer className="text-center text-xs pb-6" style={{ color: 'var(--muted)' }}>DreamPlay — Imagine. Crie. Jogue. · Feito para todas as idades, sem cartão e sem assinatura.</footer>
    </div>
  );
}
