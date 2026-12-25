// DreamPlay — Edge Function de IA (server-side). A chave fica SÓ no env do servidor.
// Deploy (adulto, no projeto dele): supabase functions deploy generate-ai
// Secrets: supabase secrets set AI_API_KEY=...   (nunca no frontend/git)
Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  const { prompt } = await req.json().catch(() => ({}));
  if (!prompt || typeof prompt !== 'string') return Response.json({ error: 'prompt ausente' }, { status: 400 });
  const key = Deno.env.get('AI_API_KEY');
  // Sem chave configurada: usa o provedor gratuito sem segredo embutido (Pollinations text)
  const instruction = 'Responda SOMENTE JSON valido com title, description, template (catch|quiz|story|memory|clicker|wheel|vote|gift|reflex|choice), character, items, questions, story. Seguro para criancas de 12 anos, sem violencia nem conteudo adulto. Ideia: ' + prompt.slice(0, 400);
  try {
    const url = key
      ? 'https://text.pollinations.ai/' + encodeURIComponent(instruction) + '?model=openai'
      : 'https://text.pollinations.ai/' + encodeURIComponent(instruction) + '?model=openai';
    const r = await fetch(url);
    if (!r.ok) return Response.json({ error: 'provedor de IA falhou: ' + r.status }, { status: 502 });
    const text = await r.text();
    const s = text.indexOf('{'); const e = text.lastIndexOf('}');
    if (s < 0 || e <= s) return Response.json({ error: 'IA nao retornou JSON' }, { status: 502 });
    return Response.json({ spec: JSON.parse(text.slice(s, e + 1)), origin: 'ia_pollinations' });
  } catch {
    return Response.json({ error: 'IA indisponivel; use o motor local rotulado sem IA no app' }, { status: 502 });
  }
});
