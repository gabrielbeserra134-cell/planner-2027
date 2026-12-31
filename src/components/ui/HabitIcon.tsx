import {
  BookOpen,
  Briefcase,
  CandyOff,
  CheckCircle2,
  Droplets,
  Dumbbell,
  Flag,
  Flame,
  Gamepad2,
  GraduationCap,
  HeartPulse,
  LayoutGrid,
  ListChecks,
  Moon,
  Pill,
  ShieldCheck,
  Smile,
  Sparkles,
  StickyNote,
  Sun,
  Target,
  Users,
  type LucideProps,
} from 'lucide-react';
import type { ComponentType } from 'react';

const ICON_MAP: Record<string, ComponentType<LucideProps>> = {
  moon: Moon,
  droplets: Droplets,
  dumbbell: Dumbbell,
  pill: Pill,
  'candy-off': CandyOff,
  'shield-check': ShieldCheck,
  flame: Flame,
  'book-open': BookOpen,
  smile: Smile,
  'check-circle': CheckCircle2,
  sparkles: Sparkles,
  'heart-pulse': HeartPulse,
  briefcase: Briefcase,
  users: Users,
  'graduation-cap': GraduationCap,
  'gamepad-2': Gamepad2,
  sun: Sun,
  flag: Flag,
  target: Target,
  'list-checks': ListChecks,
  'sticky-note': StickyNote,
  'layout-grid': LayoutGrid,
};

export interface HabitIconProps extends LucideProps {
  name: string;
}

export function HabitIcon({ name, className = 'w-4 h-4', ...rest }: HabitIconProps) {
  const Icon = ICON_MAP[name] ?? CheckCircle2;
  return <Icon className={className} aria-hidden="true" {...rest} />;
}
