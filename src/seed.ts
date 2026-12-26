import type { FlowSpec, MiniApp, MiniSpec } from './types.ts';
import { cloneFlow, defaultFlowSpec } from './flow.ts';
import { localBuild } from './ai.ts';

function baseSpec(template: MiniSpec['template'], character: string, color1: string, color2: string, items: string[], extra?: Partial<MiniSpec>): MiniSpec {
  const local = localBuild({ prompt: 'miniapp dreamplay festa roleta', category: 'Jogos', template, character, color1, color2, speed: 1, targetScore: 10, levels: 3, seed: 7 });
  return { ...local.spec, template, character, color1, color2, items, levels: 3, targetScore: 10, ...extra };
}
let idc = 0;
function app(title: string, description: string, category: string, creatorName: string, emoji: string, likes: number, plays: number, spec: MiniSpec): MiniApp {
  idc++;
  return { id: 'seed' + idc, title, description, category, creatorId: 'demo-' + creatorName.toLowerCase().replace(/\s+/g, ''), creatorName, emoji, likes, plays, origin: 'preset', createdAt: Date.now() - idc * 86400000, spec };
}

function jamFlow(seedText: string, mutate: (f: FlowSpec) => void): FlowSpec {
  const f = cloneFlow(defaultFlowSpec(seedText));
  mutate(f);
  return f;
}
function setNode(f: FlowSpec, id: string, patch: Partial<FlowSpec['nodes'][number]>) {
  const n = f.nodes.find((x) => x.id === id);
  if (n) Object.assign(n, patch);
}
export const CATEGORIES = ['Jogos','Memes','Simulação','Ação','Arte','Quebra-cabeças','Histórias','Estratégia','Casual','Esportes','Corrida','Cartas'];
export function seedApps(): MiniApp[] {
  return [
    app('Robô no Espaço', 'Guie o robô fofo, pegue estrelas e desvie dos meteoros brilhantes.', 'Jogos', 'Lua Criações', '🤖', 342, 5210, baseSpec('catch', '🤖', '#4f46e5', '#06b6d4', ['🚀','⭐','🪐','👽','🌙','☄️'])),
    app('Quiz dos Animais', 'Descubra qual animal você conhece melhor em 4 perguntas rápidas.', 'Quebra-cabeças', 'Professor Play', '🐼', 218, 3900, baseSpec('quiz', '🦊', '#f59e0b', '#ef4444', ['🐼','🦊','🐸','🦉'])),
    app('A Coruja Lili', 'História interativa: ajude a Lili a perder a vergonha e brilhar.', 'Histórias', 'Maria Cria', '🦉', 512, 7800, baseSpec('story', '🦉', '#a855f7', '#ec4899', ['🌟','🏠','✨','💜'])),
    app('Memória Maluca', 'Encontre os pares de emojis antes que o tempo acabe.', 'Casual', 'Bia Games', '🃏', 156, 2600, baseSpec('memory', '🎈', '#22c55e', '#10b981', ['🍕','🚀','🐼','⚽','🎮','🌈'])),
    app('Corrida Neon', 'Toque rápido para pegar bandeiras e bater o recorde da pista.', 'Corrida', 'Veloz_BR', '🏎️', 431, 6900, baseSpec('catch', '🏎️', '#ef4444', '#f97316', ['🏁','🏆','💨','⏱️','🛞','⭐'])),
    app('Pizza Perfeita', 'Clique nos ingredientes certos e monte a pizza campeã.', 'Memes', 'Chef do Bairro', '🍕', 289, 4400, baseSpec('clicker', '🍕', '#f97316', '#eab308', ['🍕','🧀','🍅','🔥'])),
    app('Oceano de Bolhas', 'Estoure bolhas, colete pérolas e chegue à fase 3.', 'Simulação', 'Nina Azul', '🐙', 198, 3100, baseSpec('catch', '🐙', '#0ea5e9', '#6366f1', ['🐙','🐠','🐚','🦀','🌊','⭐'])),
    app('Futebol de Botões', 'Chute com toques certeiros e marque o maior número de gols.', 'Esportes', 'Goleador', '⚽', 367, 5800, baseSpec('clicker', '⚽', '#16a34a', '#84cc16', ['⚽','🥅','🏆','📣'])),
    app('Fábrica de Arte', 'Misture cores e crie sua obra — cada toque muda a paleta.', 'Arte', 'Atelier Sol', '🎨', 174, 2200, baseSpec('clicker', '🎨', '#ec4899', '#8b5cf6', ['🎨','🖌️','🌈','✨'])),
    app('Estratégia dos Castelos', 'Escolha o caminho certo e proteja seu castelo por 3 fases.', 'Estratégia', 'Rei Arthur BR', '🏰', 245, 3600, baseSpec('story', '🏰', '#6366f1', '#312e81', ['🏰','🛡️','👑','⚔️'])),
    app('Carta Curinga', 'Vire as cartas e ache o par curinga da rodada.', 'Cartas', 'Truco Kids', '🃏', 133, 1900, baseSpec('memory', '🃏', '#eab308', '#dc2626', ['🃏','A','K','Q','♥','♦'])),
    app('Salto Radical', 'Pule sobre os obstáculos e pegue moedas no caminho.', 'Ação', 'Turbo Lili', '💥', 298, 4700, baseSpec('catch', '🦄', '#8b5cf6', '#06b6d4', ['🦄','⭐','🌟','💎','🪙','🚀'])),
    // --- 2.0.0: biblioteca maior inspirada no fluxo do Sekai (proposta adaptada, identidade DreamPlay) ---
    app('Roleta da Sorte', 'Gire a roleta e descubra sua missão surpresa do dia.', 'Casual', 'Duda Gira', '🎡', 388, 6100, baseSpec('wheel', '🎡', '#7c3aed', '#f59e0b', ['🎡','🎯','🏆','🎲','⭐','🔮'], { wheel: ['🎯 Missão rápida', '🏆 Desafio do dia', '🎲 Sorte do dia', '⭐ Estrela da sorte', '🔮 Mistério', '🎁 Prêmio surpresa'] })),
    app('Quem É Mais Provável?', 'Quiz de festa: quem é mais provável de ...? Jogue com os amigos!', 'Memes', 'Turma da Zoeira', '🎉', 456, 7200, baseSpec('quiz', '🎉', '#ec4899', '#8b5cf6', ['🎉','😂','🤣','🥳'], { questions: [
      { q: 'Quem é mais provável de rir na hora errada?', options: ['Quem está com sono', 'O mais sério da turma', 'A coruja Lili', 'Ninguém nunca'], answer: 0 },
      { q: 'Quem é mais provável de esquecer a lancheira?', options: ['O robô', 'Quem correu até a escola', 'A tartaruga', 'O guarda da porta'], answer: 1 },
      { q: 'Quem é mais provável de acertar o alvo de primeira?', options: ['Quem nunca tentou', 'Quem treinou bastante', 'O vento', 'A bola'], answer: 1 },
      { q: 'Quem é mais provável de contar uma história engraçada?', options: ['A vovó', 'O peixe', 'A cadeira', 'O relógio'], answer: 0 },
    ] })),
    app('Votação do Lanche', 'Vote no lanche favorito da turma e veja a porcentagem ao vivo.', 'Esportes', 'Cantina Feliz', '🍓', 210, 3400, baseSpec('vote', '🍓', '#ef4444', '#f59e0b', ['🍓','🍌','🍕','🍿'], { votes: [{ label: '🍓 Morango', votes: 42 }, { label: '🍌 Banana', votes: 31 }, { label: '🍕 Pizza', votes: 55 }, { label: '🍿 Pipoca', votes: 18 }] })),
    app('Cartão Surpresa', 'Toque no presente fechado e revele a mensagem escondida.', 'Histórias', 'Correio Fofo', '🎁', 301, 4900, baseSpec('gift', '🎁', '#ec4899', '#f97316', ['🎁','🎈','🧸','🍭'], { giftMessage: 'Parabéns! Você é uma pessoa incrível e o DreamPlay torce por você!', giftEmoji: '🧸' })),
    app('Reflexo Relâmpago', 'Espere o verde e toque o mais rápido que conseguir!', 'Ação', 'Turbo Lili', '⚡', 276, 4300, baseSpec('reflex', '⚡', '#06b6d4', '#22c55e', ['⚡','🟢','🔴','⏱️'])),
    app('Escolhas da Nave', 'Simulador: suas escolhas mudam a energia da nave espacial.', 'Simulação', 'Lua Criações', '🚀', 189, 2900, baseSpec('choice', '🚀', '#312e81', '#4f46e5', ['🚀','🪐','⭐','🔋'], { scenarios: [
      { text: 'A nave está sem brilho. O que fazer primeiro?', options: [{ label: 'Limpar os painéis solares', mood: 12 }, { label: 'Tocar uma música', mood: 8 }, { label: 'Tirar uma soneca', mood: -6 }] },
      { text: 'Apareceu um planeta colorido no mapa!', options: [{ label: 'Explorar o planeta', mood: 16 }, { label: 'Mandar um oi para a Terra', mood: 6 }, { label: 'Seguir em frente', mood: 2 }] },
      { text: 'Um amigo alienígena quer jogar. E agora?', options: [{ label: 'Jogar junto', mood: 14 }, { label: 'Ensinar o jogo', mood: 10 }, { label: 'Adiar para amanhã', mood: -4 }] },
      { text: 'A nave chegou em casa. Como comemorar?', options: [{ label: 'Festa com a turma', mood: 16 }, { label: 'Descansar no quarto', mood: 4 }, { label: 'Contar a aventura', mood: 10 }] },
    ] })),
    app('Quiz dos Planetas', 'Qual planeta é o maior? Teste seus conhecimentos do espaço.', 'Quebra-cabeças', 'Professor Play', '🪐', 167, 2600, baseSpec('quiz', '🪐', '#6366f1', '#06b6d4', ['🪐','🌍','🔴','🟠'], { questions: [
      { q: 'Qual é o maior planeta do sistema solar?', options: ['Terra', 'Júpiter', 'Marte', 'Vênus'], answer: 1 },
      { q: 'Qual planeta é conhecido como planeta vermelho?', options: ['Marte', 'Saturno', 'Urano', 'Netuno'], answer: 0 },
      { q: 'O que gira em volta da Terra?', options: ['O Sol', 'Marte', 'A Lua', 'Júpiter'], answer: 2 },
      { q: 'Quantos planetas tem o sistema solar?', options: ['7', '8', '9', '10'], answer: 1 },
    ] })),
    app('Roleta de Ideias', 'Sem ideia para criar? Gire e pegue um tema na hora.', 'Arte', 'Atelier Sol', '🎲', 145, 2100, baseSpec('wheel', '🎲', '#8b5cf6', '#ec4899', ['🎲','🎨','🚀','🐼','🍕','🎵'], { wheel: ['🎨 Desenhar algo', '🚀 Tema espaço', '🐼 Bicho fofo', '🍕 Comida engraçada', '🎵 Música maluca', '🏎️ Corrida'] })),
    app('Enquete: Melhor Bicho', 'Qual bicho é o mais fofo? Vote e veja quem está ganhando!', 'Casual', 'Bia Games', '🐼', 234, 3800, baseSpec('vote', '🐼', '#22c55e', '#0ea5e9', ['🐼','🦊','🐸','🦉'], { votes: [{ label: '🐼 Panda', votes: 38 }, { label: '🦊 Raposa', votes: 29 }, { label: '🐸 Sapo', votes: 17 }, { label: '🦉 Coruja', votes: 33 }] })),
    app('Presente da Maria', 'Um cartão interativo para abrir e ler uma mensagem especial.', 'Histórias', 'Maria Cria', '💌', 264, 4100, baseSpec('gift', '💌', '#a855f7', '#ec4899', ['💌','🌸','⭐','🦉'], { giftMessage: 'Para você, com carinho: que seus sonhos brilhem como estrelas!', giftEmoji: '🌸' })),
    app('Corrida de Reflexo', 'Na pista, toque no verde antes que o sinal feche!', 'Corrida', 'Veloz_BR', '🏁', 198, 3200, baseSpec('reflex', '🏁', '#f97316', '#ef4444', ['🏁','🟢','🏎️','⏱️'])),
    app('Memória dos Esportes', 'Ache os pares das bolas e dos troféus esportivos.', 'Esportes', 'Goleador', '🏆', 142, 2300, baseSpec('memory', '⚽', '#16a34a', '#84cc16', ['⚽','🏀','🏆','🎾','🏐','🥇'])),
    app('Adivinha o Número', 'Toque e pontue: sua intuição vale ouro nesta rodada.', 'Estratégia', 'Rei Arthur BR', '🔮', 121, 1800, baseSpec('clicker', '🔮', '#312e81', '#6366f1', ['🔮','🎯','⭐','💎'])),
    app('Cartas da Sorte', 'Vire as cartas e monte a sequência da sorte.', 'Cartas', 'Truco Kids', '🃏', 158, 2500, baseSpec('memory', '🃏', '#dc2626', '#eab308', ['♥','♦','♣','♠','🃏','⭐'])),
    app('Salto no Castelo', 'Pule de torre em torre e pegue as chaves douradas.', 'Ação', 'Turbo Lili', '🏰', 221, 3500, baseSpec('catch', '🏰', '#6366f1', '#a855f7', ['🏰','🔑','⭐','🛡️','👑','💎'])),
    app('Quiz de Geografia', 'Capitais, rios e montanhas: você conhece o Brasil?', 'Quebra-cabeças', 'Professor Play', '🌍', 176, 2700, baseSpec('quiz', '🌍', '#0ea5e9', '#22c55e', ['🌍','🗺️','🏔️','🌊'], { questions: [
      { q: 'Qual é a capital do Brasil?', options: ['Rio de Janeiro', 'Brasília', 'São Paulo', 'Salvador'], answer: 1 },
      { q: 'Qual é o maior rio do Brasil?', options: ['Rio São Francisco', 'Rio Amazonas', 'Rio Paraná', 'Rio Tocantins'], answer: 1 },
      { q: 'O Brasil fica em qual continente?', options: ['África', 'Europa', 'América', 'Ásia'], answer: 2 },
      { q: 'Qual é a língua oficial do Brasil?', options: ['Espanhol', 'Português', 'Inglês', 'Francês'], answer: 1 },
    ] })),
    app('Pintor de Emojis', 'Toque na tela e espalhe emojis como tinta mágica.', 'Arte', 'Atelier Sol', '🖌️', 203, 3100, baseSpec('clicker', '🖌️', '#ec4899', '#f59e0b', ['🎨','🖌️','🌈','✨','🦋','🎈'])),
    app('Simulador de Pizzaria', 'Escolha o caminho da pizzaria e mantenha os clientes felizes.', 'Simulação', 'Chef do Bairro', '🍕', 187, 3000, baseSpec('choice', '🍕', '#f97316', '#eab308', ['🍕','🧀','🍅','🔥'], { scenarios: [
      { text: 'Chegou um cliente com pressa!', options: [{ label: 'Pizza rápida e quentinha', mood: 14 }, { label: 'Sugerir o cardápio', mood: 6 }, { label: 'Pedir um momentinho', mood: -2 }] },
      { text: 'O forno fez barulho estranho...', options: [{ label: 'Chamar o ajudante', mood: 10 }, { label: 'Olhar com calma', mood: 8 }, { label: 'Ignorar e seguir', mood: -8 }] },
      { text: 'Cliente quer um sabor novo!', options: [{ label: 'Inventar um sabor', mood: 16 }, { label: 'Oferecer o clássico', mood: 6 }, { label: 'Dizer que não tem', mood: -10 }] },
      { text: 'Dia cheio terminou bem!', options: [{ label: 'Comemorar com a equipe', mood: 14 }, { label: 'Organizar a cozinha', mood: 8 }, { label: 'Dormir cedo', mood: 4 }] },
    ] })),
    app('Futebol de Cartas', 'Monte seu time de cartas e vença o campeonato.', 'Cartas', 'Goleador', '⚽', 134, 2050, baseSpec('memory', '⚽', '#16a34a', '#0ea5e9', ['⚽','🥅','🏆','👕','📣','🎽'])),
    app('Meme da Semana', 'Toque nos emojis engraçados e monte o meme perfeito.', 'Memes', 'Turma da Zoeira', '😂', 312, 5400, baseSpec('clicker', '😂', '#f59e0b', '#ec4899', ['😂','🤣','😎','🤪','💥','🐸'])),
    app('História do Dragão Fofo', 'Um dragão que tem medo do escuro precisa de um amigo.', 'Histórias', 'Maria Cria', '🐉', 287, 4600, baseSpec('story', '🐉', '#22c55e', '#0ea5e9', ['🐉','🌙','🔦','⭐','🏰'])),
    app('Estratégia da Fazenda', 'Plante, colha e proteja sua fazenda em 3 fases.', 'Estratégia', 'Rei Arthur BR', '🌱', 149, 2250, baseSpec('story', '🌱', '#84cc16', '#16a34a', ['🌱','🌻','🚜','🐄','🌾'])),
    app('Corrida Maluca', 'Desvie dos cones e pegue todos os troféus da pista!', 'Corrida', 'Veloz_BR', '🚗', 243, 3900, baseSpec('catch', '🚗', '#ef4444', '#eab308', ['🚗','🏆','🛞','💨','🏁','⭐'])),
    app('Votação: Cor Favorita', 'Roxo, azul, rosa ou laranja? Vote na cor da turma!', 'Arte', 'Nina Azul', '🌈', 171, 2650, baseSpec('vote', '🌈', '#8b5cf6', '#06b6d4', ['🟣','🔵','🩷','🟠'], { votes: [{ label: '🟣 Roxo', votes: 47 }, { label: '🔵 Azul', votes: 39 }, { label: '🩷 Rosa', votes: 28 }, { label: '🟠 Laranja', votes: 16 }] })),
    app('O Tesouro Escondido', 'Abra o baú com um toque e descubra o tesouro!', 'Ação', 'Turbo Lili', '💎', 228, 3650, baseSpec('gift', '💎', '#0ea5e9', '#8b5cf6', ['💎','🗝️','🏆','⭐'], { giftMessage: 'Você achou o tesouro! 100 moedas de chocolate para comemorar!', giftEmoji: '💎' })),
    app('Jogo da Memória Musical', 'Ache os pares dos instrumentos da banda.', 'Simulação', 'Nina Azul', '🎵', 138, 2150, baseSpec('memory', '🎵', '#6366f1', '#ec4899', ['🎵','🎸','🥁','🎤','🎧','🎹'])),
    app('Quiz de Comidas', 'Doce ou salgado? Acerte as curiosidades da cozinha.', 'Jogos', 'Chef do Bairro', '🍎', 162, 2500, baseSpec('quiz', '🍎', '#f59e0b', '#22c55e', ['🍎','🍕','🍩','🍓'], { questions: [
      { q: 'Qual fruta tem semente por fora?', options: ['Morango', 'Banana', 'Uva', 'Maçã'], answer: 0 },
      { q: 'De qual país é a pizza?', options: ['França', 'Itália', 'Brasil', 'Japão'], answer: 1 },
      { q: 'O que a abelha faz com as flores?', options: ['Dorme nelas', 'Coleta néctar', 'Pinta as pétalas', 'Rega as raízes'], answer: 1 },
      { q: 'Qual é o ingrediente principal do bolo?', options: ['Sal', 'Farinha', 'Pimenta', 'Vinagre'], answer: 1 },
    ] })),
    app('Roleta de Desenho', 'Gire e desenhe o que sairá: bicho, objeto ou paisagem?', 'Jogos', 'Atelier Sol', '✏️', 126, 1950, baseSpec('wheel', '✏️', '#ec4899', '#22c55e', ['✏️','🐼','🚀','🏰','🌈','🍕'], { wheel: ['🐼 Um panda', '🚀 Um foguete', '🏰 Um castelo', '🌈 Um arco-íris', '🍕 Uma pizza', '🦉 Uma coruja'] })),
    app('Reflexo do Goleiro', 'O chute vem aí: toque no verde e defenda o gol!', 'Esportes', 'Goleador', '🧤', 215, 3450, baseSpec('reflex', '🧤', '#16a34a', '#f59e0b', ['🧤','⚽','🥅','⏱️'])),
    // --- 3.0.0: Jams visuais estilo Langflow (fluxo original do DreamPlay, sem servidor Python) ---
    app('Jam da Estrela Cadente', 'Uma Jam visual: sua ideia passa pela IA, pela condição e vira uma missão com pontos.', 'Estratégia', 'LoopLab', '🧩', 390, 6400, baseSpec('flow', '🧩', '#7c3aed', '#06b6d4', ['🧩','🚀','⭐','🪐'], { flow: jamFlow('uma missão no espaço com uma estrela cadente', (f) => {
      setNode(f, 'in', { label: 'Sua ideia', text: 'uma missão no espaço com uma estrela cadente' });
      setNode(f, 'ai', { label: 'IA Turbinadora', text: 'Melhore a ideia em uma frase curta, segura e animada.' });
      setNode(f, 'tr', { label: 'Embaralhar palavras', operation: 'shuffle' });
      setNode(f, 'cond', { label: 'Falou espaço?', keyword: 'espaço' });
      setNode(f, 'pts', { label: 'Pontos da missão', pointsMode: 'words', points: 2 });
      setNode(f, 'mem', { label: 'Quadro de missões' });
      setNode(f, 'out', { label: 'Sua missão final' });
    }) })),
    app('Máquina de Histórias', 'Jam visual de contar histórias: monte o fluxo, rode o playground e jogue o resultado.', 'Histórias', 'Maria Cria', '📖', 342, 5600, baseSpec('flow', '📖', '#a855f7', '#ec4899', ['📖','🐉','🌙','⭐'], { flow: jamFlow('um dragão fofo que tem medo do escuro', (fq) => {
      setNode(fq, 'in', { label: 'Começo da história', text: 'um dragão fofo que tem medo do escuro' });
      setNode(fq, 'ai', { label: 'IA Contadora', text: 'Reescreva como o comeco de uma historia curta e segura.' });
      setNode(fq, 'tr', { label: 'Titulo em destaque', operation: 'upper' });
      setNode(fq, 'cond', { label: 'Tem dragão?', keyword: 'dragão' });
      setNode(fq, 'pts', { label: 'Pontos da história', pointsMode: 'length', points: 1 });
      setNode(fq, 'mem', { label: 'Livro de memórias' });
      setNode(fq, 'out', { label: 'História pronta' });
    }) })),
    app('Cidade das Mãos Dadas', 'Jam de simulação: ligue os blocos e veja sua ideia virar uma cidade que funciona junta.', 'Simulação', 'LoopLab', '🏙️', 287, 4700, baseSpec('flow', '🏙️', '#0ea5e9', '#22c55e', ['🏙️','🌈','🤝','⭐'], { flow: jamFlow('uma cidade onde todo mundo se ajuda', (f) => {
      setNode(f, 'in', { label: 'Ideia da cidade', text: 'uma cidade onde todo mundo se ajuda' });
      setNode(f, 'ai', { label: 'IA Planejadora', text: 'Melhore a ideia da cidade em uma frase curta e positiva.' });
      setNode(f, 'tr', { label: 'Texto calmo', operation: 'lower' });
      setNode(f, 'cond', { label: 'Falou cidade?', keyword: 'cidade' });
      setNode(f, 'pts', { label: 'Pontos da cidade', pointsMode: 'fixed', points: 8 });
      setNode(f, 'mem', { label: 'Diário da cidade' });
      setNode(f, 'out', { label: 'Cidade final' });
    }) })),
  ];
}
