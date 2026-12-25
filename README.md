# DreamPlay — Imagine. Crie. Jogue.

Plataforma web (React + TypeScript + Tailwind + PWA) para criar, descobrir, remixar e jogar miniaplicativos gerados com IA.

## O que funciona hoje (neste aparelho, sem backend)
- **Explorar**: feed com capa (gradiente + personagem), nome, descrição, criador, curtidas, reproduções, busca, filtros por categoria (Jogos, Memes, Simulação, Ação, Arte, Quebra-cabeças, Histórias, Estratégia, Casual, Esportes, Corrida, Cartas) e tendências calculadas das curtidas/reproduções.
- **Jogar/Remix/Compartilhar reais** em cada card. Remix = cópia independente com crédito ao criador original.
- **Jogador**: 5 motores (pegar itens, tocar e pontuar, quiz, história interativa, memória) com cliques/toques, pontuação, fases, reiniciar e som opcional via WebAudio.
- **Criar com IA**: descrição + categoria + tipo + personagem + cores + velocidade/meta/fases → Gerar (IA real Pollinations provada ao vivo, sem chave embutida) → pré-visualização jogável → Editar (ajustar e gerar de novo) → Regenerar → Salvar rascunho (automático neste aparelho) → Publicar no feed local.
- **Segurança 12+**: bloqueio 18+ permanente em PT/EN sem acentos antes de gerar, salvar, editar, remixar, publicar e comentar. Comentários moderados pelo filtro. Denunciar e bloquear criador funcionais (locais). Sem mensagens privadas com desconhecidos. Sem cartão, sem assinatura.
- **Perfil local**: nome de usuário, foto (emoji), bio, seguidores/seguindo, publicações, favoritos e rascunhos.
- **Rankings** calculados das curtidas/reproduções reais do app.
- **Ajustes**: tema escuro/claro, idioma PT/EN, privacidade, ajuda e excluir dados locais.

## IA — honesto
- A geração tenta primeiro um provedor real sem chave embutida (Pollinations text, `model=openai`), valida o JSON contra um schema seguro (templates permitidos, limites de tamanho) e **nunca executa código vindo da IA**.
- Se a IA falhar/limitar, o app usa o motor local do DreamPlay e rotula a criação **“Local sem IA”** na tela. Nada é chamado de IA sem provar.
- Código do miniapp gerado não executa script externo nem acessa segredos: só dados validados renderizados pelo jogador local.

## Supabase (para um adulto ligar)
1. Criar projeto Supabase grátis (conta de adulto) e aplicar `supabase/migrations/001_dreamplay_init.sql` (tabelas, RLS, storage `covers`).
2. `supabase functions deploy generate-ai` e, se quiser provedor pago, `supabase secrets set AI_API_KEY=...` (só no servidor).
3. Ligar o frontend com `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` (anon key é pública e protegida por RLS).
**Nunca** `service_role` nem chave de IA no frontend, no APK, na fonte ou no chat.

Sem projeto Supabase provisionado por um adulto, **não** há backend público ao vivo: o app roda em modo local salvo neste aparelho e diz isso na tela.

## Rodar local
```
npm install
npm run dev      # desenvolvimento
npm run build    # gera dist/ (PWA instalável via manifest + sw.js)
npm run test:safety
```

## Limites honestos
- Hospedagem pública e instalação PWA dependem de publicar o `dist/` (ex.: qualquer host estático grátis de um adulto).
- Supabase ao vivo e IA por chave de servidor dependem do projeto de um adulto (passos acima).
- Teste no aparelho do Play (Galaxy A32) ainda falta: abrir, gerar, jogar, remixar e publicar uma criação.
