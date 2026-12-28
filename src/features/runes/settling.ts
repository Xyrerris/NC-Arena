/**
 * The runes something was paid for and whose new state has not been read yet (ADR-0059).
 *
 * A node calls a transaction successful at block N, but its state answers with the result only from
 * block N + 1. A reading made on the confirmation still has the old level, so the row must neither
 * show it as current nor offer to pay on it.
 *
 * Kept outside the screen, which is mounted again at every change of section.
 */

import type { AvatarRunes, RuneSource } from '@/core/common';
import type { ViewerAvatar } from '@/core/model';

/** What the avatar must have for the payment to be in the reading. */
export type Arrived = (held: AvatarRunes) => boolean;

/** `null`: sent, and the chain has not decided. */
type Entry = { readonly arrived: Arrived; readonly until: number } | null;

/** After this long a reading is believed even without what was expected: it may be spent already. */
export const SETTLE_MS = 90_000;

export class Settling {
  private entries: ReadonlyMap<number, Entry> = new Map();
  private readonly listeners = new Set<() => void>();

  readonly get = (): ReadonlyMap<number, Entry> => this.entries;
  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  sent(runeId: number): void {
    this.change((entries) => entries.set(runeId, null));
  }
  confirmed(runeId: number, arrived: Arrived, now: number): void {
    this.change((entries) => entries.set(runeId, { arrived, until: now + SETTLE_MS }));
  }
  /** Refused, or of unknown end: the record of what was sent is what guards it from here. */
  dropped(runeId: number): void {
    this.change((entries) => entries.delete(runeId));
  }
  /** A complete reading frees the runes whose result it has. */
  read(held: AvatarRunes, now: number): void {
    const over = [...this.entries].filter(
      ([, entry]) => entry !== null && (entry.arrived(held) || now >= entry.until),
    );
    if (over.length === 0) return;
    this.change((entries) => over.forEach(([runeId]) => entries.delete(runeId)));
  }

  private change(edit: (entries: Map<number, Entry>) => void): void {
    const next = new Map(this.entries);
    edit(next);
    this.entries = next;
    this.listeners.forEach((listener) => listener());
  }
}

const kept = new WeakMap<RuneSource, Map<string, Settling>>();

export function settlingOf(source: RuneSource, { planet, address }: ViewerAvatar): Settling {
  const avatars = kept.get(source) ?? new Map<string, Settling>();
  kept.set(source, avatars);
  const key = `${planet}:${address.toLowerCase()}`;
  const settling = avatars.get(key) ?? new Settling();
  avatars.set(key, settling);
  return settling;
}
