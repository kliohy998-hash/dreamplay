# DreamPlay — Imagine. Crie. Jogue.

## DreamPlay 2.0.0 (encorpado, inspirado no fluxo do Sekai)
Pesquisa: o Sekai real na Google Play (Sekai: Criar · Remixar · Jogar, pacote chat.sekai.app, Versa AI — https://play.google.com/store/apps/details?hl=pt_BR&id=chat.sekai.app) e em https://sekai.ai/about descreve um feed mobile-first de mini-experiências jogáveis criadas com uma frase, com criar por descrição, remix e compartilhar na hora. É uma proposta Teen (13+, com "temas sexuais e linguagem"), com anúncios e compras no app. O DreamPlay 2.0.0 adapta só essa ideia de fluxo — Para você, Em alta, Novos, Seguindo, busca com sugestões, roleta, votação, cartão presenteável e quiz de festa — com identidade, textos e código próprios, **sem** copiar marca, nome, ícones ou textos do Sekai, e **continua seguro para 12 anos**: sem temas sexuais, sem anúncios, sem assinatura e sem cartão.

O que a 2.0.0 adiciona de verdade (sem arquivo morto — o tamanho real do dist vai na prova da entrega):
- Biblioteca de **41 miniapps jogáveis** cobrindo as 12 categorias (mínimo 3 por categoria), validada por `npm run test:library`.
- **10 motores** de jogador só com dados validados (nunca código externo): os 5 da 1.0.0 (pegar itens, tocar e pontuar, quiz, história, memória) + roleta girar-e-escolher, votação com porcentagens, cartão presenteável, reflexo (tempo em ms) e simulador de escolhas com medidor de energia.
- Feed **Para você** mobile-first com carregamento em lotes (12 por vez, botão "Carregar mais" e rolagem automática pelo IntersectionObserver, honesto: é a biblioteca deste aparelho), abas Em alta / Novos / Seguindo e busca com sugestões (datalist + chips).
- Chips de ideias no Criar (roleta, quem é mais provável, cartão presenteável, votação, reflexo, simulador) que preenchem o formulário de verdade.
- Migração automática: quem já usava a 1.0.0 neste aparelho mantém curtidas, rascunhos e perfil (specs antigas ganham os campos novos via `normalizeSpec`).

## DreamPlay 3.0.0 — Jam visual estilo Langflow dentro do DreamPlay
A novidade é o **Jam de Fluxo**: um estúdio visual original no Criar, inspirado no jeito de montar agentes por blocos consagrado por builders como o Langflow (paleta de peças, canvas com nós, ligações, playground passo a passo e exportar/importar JSON). Implementação própria do DreamPlay, sem código nem marca do Langflow copiados e **sem servidor Python dentro do PWA**: roda no navegador.
- Peças reais: Entrada, Texto, Ajuda da IA, Transformar, Condição, Escolha, Sorteio, Pontos, Memória e Saída. Toque para adicionar, arraste no canvas (ou use as setas no celular), configure cada bloco, ligue as saídas (condição com caminhos `sim`/`não`, escolha por opção) e desligue quando quiser.
- Playground de verdade: roda o fluxo passo a passo destacando o nó atual, com saída, pontos e memória visíveis. O nó de IA no playground usa ajuda local rotulada; no jogo publicado, ele tenta a IA online (Pollinations) e, se ela não responder, cai para ajuda local avisando que está sem IA.
- Publicar vira miniapp jogável no Explorar: Jogar (passo a passo pelos blocos, com escolhas do jogador), Remix com cópia independente e crédito ao criador original, Compartilhar, curtir, favoritar, comentar, denunciar e bloquear como os outros miniapps.
- Rascunho do fluxo salva sozinho neste aparelho, e há Exportar/Copiar/Importar JSON do fluxo (validado e com bloqueio 18+).
- Biblioteca sobe para **44 miniapps jogáveis** e **11 motores**, com 3 Jams de exemplo (Estrela Cadente, Máquina de Histórias e Cidade das Mãos Dadas). Migração automática da 2.0.0 e da 1.0.0 mantém curtidas, rascunhos e perfil.

Plataforma web (React + TypeScript + Tailwind + PWA) para criar, descobrir, remixar e jogar miniaplicativos gerados com IA.

## O que funciona hoje (neste aparelho, sem backend)
- **Explorar**: feed com capa (gradiente + personagem), nome, descrição, criador, curtidas, reproduções, busca, filtros por categoria (Jogos, Memes, Simulação, Ação, Arte, Quebra-cabeças, Histórias, Estratégia, Casual, Esportes, Corrida, Cartas) e tendências calculadas das curtidas/reproduções.
- **Jogar/Remix/Compartilhar reais** em cada card. Remix = cópia independente com crédito ao criador original.
- **Jogador**: 11 motores (pegar itens, tocar e pontuar, quiz, história interativa, memória, roleta, votação, cartão presenteável, reflexo, simulador de escolhas e Jam de Fluxo visual) com cliques/toques, pontuação, fases/rodadas, reiniciar e som opcional via WebAudio.
- **Criar com IA**: descrição + categoria + tipo + personagem + cores + velocidade/meta/fases → Gerar (IA real Pollinations provada ao vivo, sem chave embutida) → pré-visualização jogável → Editar (ajustar e gerar de novo) → Regenerar → Salvar rascunho (automático neste aparelho) → Publicar no feed local.
- **Jam de Fluxo (3.0.0)**: no Criar, tipo `Jam de Fluxo` abre o estúdio visual com canvas, peças, ligações, inspeção de cada bloco, playground passo a passo e JSON exportável/importável; publicar cria um miniapp jogável no Explorar.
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
npm run test:library
```

## Limites honestos
- Hospedagem pública e instalação PWA dependem de publicar o `dist/` (ex.: qualquer host estático grátis de um adulto).
- Supabase ao vivo e IA por chave de servidor dependem do projeto de um adulto (passos acima).
- Teste no aparelho do Play (Galaxy A32) ainda falta: abrir, gerar, jogar, remixar e publicar uma criação.
