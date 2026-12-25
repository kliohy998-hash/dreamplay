export type Template = 'catch' | 'quiz' | 'story' | 'memory' | 'clicker';
export interface QuizQ { q: string; options: string[]; answer: number }
export interface StoryNode { id: string; text: string; choices: { label: string; next: string }[] }
export interface MiniSpec {
  template: Template;
  color1: string; color2: string;
  character: string; // emoji
  speed: number; // 1..3
  targetScore: number;
  levels: number;
  items: string[]; // emojis/words for memory/catch
  questions: QuizQ[];
  story: StoryNode[];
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
