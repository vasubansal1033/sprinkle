import type { TargetAdapter } from '../../core/types';
import { jaAdapter } from './ja';
import { knAdapter } from './kn';

const adapters: Record<string, TargetAdapter> = {
  kn: knAdapter,
  ja: jaAdapter,
};

export function getTargetAdapter(code: string): TargetAdapter {
  return adapters[code] ?? knAdapter;
}