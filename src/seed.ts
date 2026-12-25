import type { MiniApp, MiniSpec } from './types';
import { localBuild } from './ai';

function baseSpec(template: MiniSpec['template'], character: string, color1: string, color2: string, items: string[], extra?: Partial<MiniSpec>): MiniSpec {
  const local = localBuild({ prompt: 'miniapp dreamplay', category: 'Jogos', template, character, color1, color2, speed: 1, targetScore: 10, levels: 3, seed: 7 });
  return { ...local.spec, template, character, color1, color2, items, ...extra };
}
let idc = 0;
function app(title: string, description: string, category: string, creatorName: string, emoji: string, likes: number, plays: number, spec: MiniSpec): MiniApp {
  idc++;
  return { id: 'seed' + idc, title, description, category, creatorId: 'demo-' + creatorName.toLowerCase().replace(/\s+/g, ''), creatorName, emoji, likes, plays, origin: 'preset', createdAt: Date.now() - idc * 86400000, spec };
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
  ];
}
