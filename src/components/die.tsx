import { Die2D } from '@/components/die-2d';
import { Die3D } from '@/components/die-3d';
import { DiePoly } from '@/components/die-poly';
import { DieKind } from '@/lib/dice-kinds';

type Props = {
  kind: DieKind;
  /** Dibujo plano (barato, para muchos dados a la vez) en lugar del 3D. */
  flat: boolean;
  size: number;
  /** Valor con el que debe quedar el dado al terminar la tirada. */
  value: number;
  rollKey: number;
  delay?: number;
  haptics?: boolean;
  shaking?: boolean;
  onLanded?: () => void;
};

/** Dibuja el dado que toca: ficha plana, cubo 3D (d6) o poliedro 3D (d4, d8, d10, d12, d20). */
export function Die({ kind, flat, ...rest }: Props) {
  if (flat) return <Die2D kind={kind} {...rest} />;
  if (kind.shape === 'cube') return <Die3D {...rest} />;
  return <DiePoly kind={kind} {...rest} />;
}
