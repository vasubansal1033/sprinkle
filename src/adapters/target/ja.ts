import type { CompiledEntry, TargetAdapter } from '../../core/types';

function syllabify(roman: string): string {
  return roman.replace(
    /([aeiouAEIOU]+)(?=[bcdfghjklmnpqrstvwxyzBCDFGHJKLMNPQRSTVWXYZ])/g,
    '$1·',
  );
}

export const jaAdapter: TargetAdapter = {
  display(entry: CompiledEntry): string {
    if (!entry.collidesWithEnglish) {
      return entry.roman;
    }
    return syllabify(entry.roman);
  },
};