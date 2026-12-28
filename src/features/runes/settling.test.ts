import type { AvatarRunes, RuneSource } from '@/core/common';

import { SETTLE_MS, Settling, settlingOf } from './settling';

const at = (level: number): AvatarRunes => ({
  levels: new Map([[1, level]]),
  stones: new Map(),
  crystal: 0,
  ncg: 0,
  avatarLevel: 1,
  agentAddress: '0x',
});
const reached = (level: number) => (held: AvatarRunes) => (held.levels.get(1) ?? 0) >= level;

it('holds a rune from the send until a reading has the result', () => {
  const settling = new Settling();
  const told = jest.fn();
  settling.subscribe(told);
  settling.sent(1);
  // However long it takes, an undecided payment is not freed by a reading.
  settling.read(at(9), SETTLE_MS * 9);
  expect(settling.get().has(1)).toBe(true);

  settling.confirmed(1, reached(3), 1000);
  settling.read(at(1), 2000);
  expect(settling.get().has(1)).toBe(true);
  settling.read(at(3), 3000);
  expect(settling.get().size).toBe(0);
  expect(told).toHaveBeenCalledTimes(3);
});

it('believes the chain after a while, and frees what was refused at once', () => {
  const settling = new Settling();
  settling.confirmed(1, reached(3), 0);
  settling.read(at(1), SETTLE_MS - 1);
  expect(settling.get().has(1)).toBe(true);
  settling.read(at(1), SETTLE_MS);
  expect(settling.get().has(1)).toBe(false);
  settling.sent(2);
  settling.dropped(2);
  expect(settling.get().size).toBe(0);
});

it('is the same for one avatar across screens, and another for the next', () => {
  const source = {} as RuneSource;
  const avatar = { planet: 'heimdall', address: '0xAB' } as const;
  expect(settlingOf(source, avatar)).toBe(settlingOf(source, { ...avatar, address: '0xab' }));
  expect(settlingOf(source, avatar)).not.toBe(settlingOf(source, { ...avatar, planet: 'odin' }));
});
