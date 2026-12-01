import {
  Atom,
  BookOpen,
  Brain,
  Briefcase,
  Calculator,
  Code2,
  Compass,
  Database,
  Flag,
  Flame,
  Globe,
  GraduationCap,
  HeartPulse,
  Languages,
  Music,
  Palette,
  PenLine,
  Sigma,
  Sparkles,
  Star,
  Target,
  Trophy,
  Zap,
  type LucideIcon
} from 'lucide-react'

const ICONS: Record<string, LucideIcon> = {
  sparkles: Sparkles,
  star: Star,
  flame: Flame,
  flag: Flag,
  trophy: Trophy,
  target: Target,
  zap: Zap,
  book: BookOpen,
  sigma: Sigma,
  code: Code2,
  pen: PenLine,
  graduation: GraduationCap,
  brain: Brain,
  compass: Compass,
  music: Music,
  languages: Languages,
  calculator: Calculator,
  atom: Atom,
  database: Database,
  palette: Palette,
  heart: HeartPulse,
  briefcase: Briefcase,
  globe: Globe
}

export const ICON_KEYS = Object.keys(ICONS)

export function iconFor(key: string | null | undefined): LucideIcon {
  return (key && ICONS[key]) || Sparkles
}
