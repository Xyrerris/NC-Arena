/** The words of the Runes section (ADR-0054). */

import type { RunePlace, RuneShortage } from '@/core/collection';

const PLACE: Record<RunePlace, string> = {
  ADVENTURE: 'Adventure',
  ARENA: 'Arena',
  WORLD_BOSS: 'World Boss',
};
const SHORTAGE: Record<RuneShortage, string> = {
  STONES: 'stones',
  CRYSTAL: 'crystal',
  NCG: 'NCG',
};

export const runesStrings = {
  title: 'Runes',
  youA11y: 'You',
  noAvatarTitle: 'No avatar yet',
  noAvatarBody: 'Say which Nine Chronicles avatar is yours, and its runes show up here.',
  noAvatarAction: 'Open You',

  loading: 'Reading the runes…',
  failedTitle: 'The runes could not be read',
  offline: 'Could not reach the network. Check the connection.',
  failed: 'The network answered, but not with the runes.',
  malformed: 'The rune sheets came back in a form this app cannot read.',
  noState: 'This avatar’s runes are not where the game keeps them now. Open the game with it once.',
  noSuchAvatar: 'There is no avatar at the address you saved.',
  retry: 'Try again',
  stale: 'The last reading failed, so these figures are from before it.',

  owned: (owned: number, total: number) => `${owned} of ${total} runes`,
  bonus: (bonus: string) => `Rune bonus +${bonus}`,
  bonusNote: 'It multiplies the stats of every rune. The stats below are without it.',
  bracket: (points: string, left: string, last: boolean) =>
    `${points} bonus points, ${left} ${last ? 'before the bonus stops growing' : 'before each one is worth less'}.`,
  bracketDone: (points: string) => `${points} bonus points: the bonus no longer grows.`,
  balance: (crystal: string, ncg: string) => `You hold ${crystal} crystal and ${ncg} NCG`,
  ready: (count: number) =>
    count === 0
      ? 'No rune can be enhanced now.'
      : `${count} ${count === 1 ? 'rune' : 'runes'} can be enhanced now, each counted on its own.`,
  unknown: (count: number) =>
    `${count} of your runes ${count === 1 ? 'is' : 'are'} not in the game’s sheets, and not counted.`,

  filters: 'Filters',
  filtersBar: 'Filters:',
  filtersNone: 'any',
  filtersToggleA11y: (open: boolean) => (open ? 'Hide the filters' : 'Show the filters'),
  reset: 'Reset',
  resetA11y: 'Reset the filters',
  status: { ALL: 'All runes', READY: 'Can enhance', OWNED: 'Owned', MISSING: 'Missing' },
  allGrades: 'All grades',
  allStats: 'All stats',
  allPlaces: 'All places',
  grade: (grade: number) => `Grade ${grade}`,
  place: (place: RunePlace) => PLACE[place],
  emptyTitle: 'No rune matches',
  emptyBody: 'Change or reset the filters to see more.',

  level: (level: number, max: number) => `Level ${level} of ${max}`,
  missing: 'Missing',
  facts: (grade: number, kind: 'STAT' | 'SKILL', places: readonly RunePlace[]) =>
    `Grade ${grade} · ${kind === 'STAT' ? 'Stat' : 'Skill'} · ` +
    (places.length === 3 ? 'Everywhere' : places.map((place) => PLACE[place]).join(', ')),
  cp: 'CP',
  skillChance: 'Skill chance',
  skillCooldown: 'Skill cooldown',
  skillValue: 'Skill value',
  arrow: ' → ',
  /** What a screen reader says for the arrow. */
  arrowA11y: ' to ',
  cost: (level: number, parts: readonly string[]) => `Level ${level}: ${parts.join(' · ')}`,
  stones: (held: string, needed: string) => `${held} of ${needed} stones`,
  crystal: (amount: string) => `${amount} crystal`,
  ncg: (amount: string) => `${amount} NCG`,
  gain: (bonus: string) => `Rune bonus +${bonus} at the next level`,
  isReady: 'Can be enhanced now',
  isShort: (short: readonly RuneShortage[]) =>
    `Not enough ${short.map((item) => SHORTAGE[item]).join(', ')}`,
  isMax: 'Highest level',
  noCost: 'The cost of the next level is not in the sheet',
} as const;
