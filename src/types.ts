export type Template =
  | 'catch' | 'quiz' | 'story' | 'memory' | 'clicker'
  | 'wheel' | 'vote' | 'gift' | 'reflex' | 'choice' | 'flow';
export interface QuizQ { q: string; options: string[]; answer: number }
export interface StoryNode { id: string; text: string; choices: { label: string; next: string }[] }
export interface VoteOption { label: string; votes: number }
export interface Scenario { text: string; options: { label: string; mood: number }[] }
export type FlowNodeKind =
  | 'input' | 'text' | 'transform' | 'ai' | 'condition'
  | 'choice' | 'chance' | 'points' | 'memory' | 'output';
export type FlowOperation = 'upper' | 'lower' | 'reverse' | 'shuffle';
export type FlowPointsMode = 'fixed' | 'length' | 'words';
export interface FlowNode {
  id: string;
  kind: FlowNodeKind;
  label: string;
  x: number; // 0..100 (centro no canvas)
  y: number; // 0..62 (centro no canvas)
  text: string;
  options: string[];
  keyword: string;
  points: number;
  pointsMode: FlowPointsMode;
  operation: FlowOperation;
}
export interface FlowEdge { id: string; from: string; to: string; label: string }
export interface FlowSpec { nodes: FlowNode[]; edges: FlowEdge[] }
export interface MiniSpec {
  template: Template;
  color1: string; color2: string;
  character: string; // emoji
  speed: number; // 1..3
  targetScore: number;
  levels: number;
  items: string[]; // emojis/words for memory/catch/wheel/gift
  questions: QuizQ[];
  story: StoryNode[];
  wheel: string[]; // opcoes da roleta
  votes: VoteOption[]; // enquete com contagens
  giftMessage: string; // mensagem dentro do presente
  giftEmoji: string; // revelacao do presente
  scenarios: Scenario[]; // simulador de escolhas (medidor de humor/energia)
  flow: FlowSpec; // Jam visual estilo Langflow (nos + ligacoes, dados validados)
}
export type Origin = 'ia_pollinations' | 'local_sem_ia' | 'preset';
export interface MiniApp {
  id: string;
  title: string;
  description: string;
  category: string;
  creatorId: string;
  creatorName: string;
  emoji: string;
  likes: number;
  plays: number;
  origin: Origin;
  remixOfId?: string;
  remixOfTitle?: string;
  remixOfCreator?: string;
  draft?: boolean;
  createdAt: number;
  spec: MiniSpec;
}
export interface Comment { id: string; appId: string; author: string; text: string; at: number; held?: boolean }
export interface Profile {
  name: string; username: string; bio: string; avatar: string;
  followers: string[]; following: string[]; privateProfile: boolean;
}
export interface AppState {
  apps: MiniApp[];
  comments: Comment[];
  likedIds: string[];
  favoriteIds: string[];
  blockedUsers: string[];
  reportedIds: string[];
  myDrafts: MiniApp[];
  profile: Profile;
  theme: 'dark' | 'light';
  lang: 'pt' | 'en';
}
export const ALL_TEMPLATES: Template[] = [
  'catch', 'quiz', 'story', 'memory', 'clicker', 'wheel', 'vote', 'gift', 'reflex', 'choice', 'flow',
];
