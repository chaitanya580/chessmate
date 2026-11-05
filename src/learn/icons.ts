import {
  BookOpen, Castle, Crosshair, Crown, Flame, Gem, GitFork, Goal, Grid3x3, Map as MapIcon, Milestone, Move, Pin, Route, Shield, ShieldCheck, Sparkles, Swords, Target, Zap, type LucideIcon,
} from 'lucide-react';

export const LESSON_ICON: Record<string, LucideIcon> = {
  'piece-values': Gem,
  'the-board': Grid3x3,
  'piece-moves': Move,
  'special-moves': Castle,
  check: Crosshair,
  'piece-safety': ShieldCheck,
  center: Target,
  'basic-mates': Crown,
  forks: GitFork,
  pins: Pin,
  skewers: Swords,
  discovered: Zap,
  'opening-principles': Milestone,
  defensive: Shield,
  'mate-patterns': Sparkles,
  positional: MapIcon,
  'pawn-structure': Route,
  endgames: Goal,
  sacrifices: Flame,
  'opening-theory': BookOpen,
};

export const iconFor = (id: string): LucideIcon => LESSON_ICON[id] ?? BookOpen;
