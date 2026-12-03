import type { FrontierEntity, JournalEntry } from './types';

export type EncounterId = 'benchmark' | 'interview' | 'quiet';
export type Investigations = Partial<Record<EncounterId, number>>;
export const EXHIBITS = [
  { kind: 'benchmark', label: 'Held-Out Field Test', x: -13, z: -9 },
  { kind: 'interview', label: 'Author Interview Desk', x: -19, z: -37 },
  { kind: 'source', label: 'Weather Log Drawer', x: -13.5, z: -40.5 },
  { kind: 'quiet', label: 'Right to Quiet', x: 20, z: -31 },
] as const;
export const FINDINGS: Record<EncounterId, JournalEntry> = {
  benchmark: {
    id: 'finding:benchmark',
    kind: 'finding',
    title: 'Perfect score, no fieldwork',
    text: 'The checkpoint awarded full marks for staying on its scored square. One walk outside the square produced its first observation and lowered its official score.',
  },
  interview: {
    id: 'finding:interview',
    kind: 'finding',
    title: 'The author interview',
    text: 'Two paper machines cited each other for a rainstorm. The independent field recorder logged one passing shadow and dry ground. The interview linked the observation before accepting another abstract.',
  },
  quiet: {
    id: 'finding:quiet',
    kind: 'finding',
    title: 'A working opt-out',
    text: 'The welfare booth followed each request for silence with another survey. A quiet interval finally reached the log when the observer left the doorway and let the opt-out stand.',
  },
};
export function encounterId(variant: string): EncounterId | null {
  if (variant === 'source') return 'interview';
  if (variant === 'benchmark' || variant === 'interview' || variant === 'quiet') return variant;
  return null;
}
export function sidePrompt(e: FrontierEntity): string {
  if (e.variant === 'source') return 'Read the independent weather log';
  if (e.state === 'repaired') return 'Read the field finding';
  if (e.state === 'ready')
    return e.variant === 'benchmark'
      ? 'File the held-out trace'
      : e.variant === 'interview'
        ? 'Answer the author interview'
        : 'Check the quiet interval';
  return e.variant === 'benchmark'
    ? 'Try the benchmark'
    : e.variant === 'interview'
      ? 'Interview the paper'
      : 'Read the opt-out request';
}
