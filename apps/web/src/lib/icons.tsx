import { Circle, type LucideProps } from 'lucide-react';
import { iconMap } from './icon-map';

/** Icône par nom de la spec. Seules les icônes listées dans icon-map.ts (générée) sont embarquées. */
export function Icon({ name, ...props }: { name: string } & LucideProps) {
  const C = iconMap[name] ?? Circle;
  return <C aria-hidden {...props} />;
}
