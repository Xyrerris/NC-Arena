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
  noState: 'The chain holds no rune record for this avatar, so its runes cannot be listed.',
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

  readPrices: 'Read stone prices',
  readPricesA11y: 'Read the market for the stones and rank what is worth enhancing',
  readAgain: 'Read again',
  stop: 'Stop',
  stopA11y: 'Stop reading the market',
  progressA11y: 'Reading the market',
  reading: (done: number, total: number) => `Reading the market: ${done} of ${total} stones…`,
  readStopped: (done: number, total: number) => `Stopped after ${done} of ${total} stones.`,
  pricesFailed: (count: number) =>
    `The price of ${count} ${count === 1 ? 'stone' : 'stones'} could not be read.`,
  retryPrices: 'Retry failed',
  pricesNote:
    'Asking prices for the stones you are missing, in whole lots, plus the NCG of the level. The CP ' +
    'is the rune’s own with the rune bonus, and counts only where it is equipped.',
  toBuyOnly: 'Stones to buy',
  toBuyOnlyA11y: 'Show only the runes with stones to buy',
  sortA11y: (label: string) => `Sort by ${label}`,
  sort: { GRADE: 'Grade', CP: 'CP per NCG', BONUS: 'Bonus per NCG' },

  enhance: 'Enhance',
  enhanceA11y: (name: string, level: number) => `Enhance ${name}, up to level ${level}`,
  enhanceTitle: 'Before enhancing',
  spendClose: 'Close',
  enhanceCloseA11y: 'Close without enhancing',
  enhanceLevels: (from: number, to: number) =>
    from === 0 ? `New rune, level ${to}` : `Level ${from} to ${to}`,
  enhanceCount: (levels: number) => `${levels} ${levels === 1 ? 'level' : 'levels'}`,
  levelFewer: 'One level less',
  levelMore: 'One level more',
  levelBy: (levels: number) => (levels < 0 ? `−${-levels}` : `+${levels}`),
  levelByA11y: (levels: number) => `${Math.abs(levels)} levels ${levels < 0 ? 'less' : 'more'}`,
  enhanceOne: '1 level',
  enhanceMax: (level: number) => `Max, level ${level}`,
  climbBonus: (percent: string) => `Rune bonus +${percent}`,
  spendCost: (parts: string) => `Costs ${parts}`,
  spendLeft: (parts: string) => `Leaves you ${parts}`,
  enhanceStones: (count: string) => `${count} stones`,
  enhanceTry: 'Try enhancing (dry run)',
  enhanceReal: 'Enhance for real',
  enhanceConfirm: (to: number) => `Confirm level ${to}`,
  spendWarning: (cost: string) =>
    `You are about to spend ${cost}. It cannot be undone once it is sent.`,
  spendDryNote: 'A dry run: checked and signed here, and nothing is sent.',
  enhanceLiveNote:
    'Real enhancement: it spends from the account of your keystore. The NCG limit per purchase ' +
    'counts here too; stones and crystal have no limit.',
  spendUnavailable: 'This build cannot do it: the network or the account is missing.',
  spendNoKeystore: 'There is no keystore on this device.',
  spendWrong: 'Wrong passphrase, or the keystore was changed.',
  spendWorking: 'Checking and signing… this can take a few seconds.',
  spendSigned: (id: string) =>
    `Checked and signed, nothing sent. The transaction would have the id ${id}.`,
  spendStopped: (stage: string, message: string) => `Stopped at "${stage}": ${message}`,
  spendNotAccepted: (message: string) =>
    `The network did not accept it, so nothing was spent: ${message}`,
  spendSent: (id: string) => `Sent (${id}). Waiting for the chain…`,
  spendUncertain: (id: string) =>
    `The send got no clear answer, so it may have gone through. Waiting for the chain (${id})…`,
  enhanceDone: (level: number, id: string) =>
    `Done: the rune is at level ${level} (transaction ${id}).`,
  spendRefused: (reason: string) => `The chain refused it, so nothing was spent: ${reason}`,
  enhanceUnknown: (message: string, id: string) =>
    `${message} Do not enhance this rune again until you have looked at its level (transaction ${id}).`,

  findStones: 'Find stones',
  findStonesA11y: (name: string) => `Find the stones of ${name} on the market`,
  buyStones: 'Buy stones',
  buyStonesA11y: (name: string) => `Buy stones for ${name}`,
  stonesTitle: 'Before buying stones',
  stonesCloseA11y: 'Close without buying',
  stonesFor: 'Cheapest lots found for:',
  stonesLevel: (level: number) => `Level ${level}`,
  stonesOwn: 'Your own choice',
  stonesTotal: (stones: string, lots: number, ncg: string, each: string) =>
    `${stones} stones in ${lots} ${lots === 1 ? 'lot' : 'lots'}, ${ncg} NCG · ${each} per stone`,
  stonesNone: 'No lot chosen',
  stonesReach: (stones: string, next: number, enough: number, payable: number) =>
    enough < next
      ? `You will hold ${stones} stones, not enough for level ${next}`
      : `You will hold ${stones} stones, enough for level ${enough}` +
        (payable >= enough
          ? ''
          : payable < next
            ? ', but not the crystal or NCG for any level'
            : `, but the crystal or NCG stop at level ${payable}`),
  stonesLot: (stones: string, ncg: string) => `${stones} stones · ${ncg} NCG`,
  stonesEach: (ncg: string) => `${ncg} per stone`,
  stonesMore: (hidden: number) => `Show more lots (${hidden})`,
  stonesFull: (most: number) => `One payment holds ${most} lots at most.`,
  stonesLater: (later: number) =>
    `The level needs ${later} more ${later === 1 ? 'lot' : 'lots'}, to buy after these.`,
  stonesChoose: 'Choose at least one lot.',
  stonesOver: 'These lots cost more NCG than you hold.',
  stonesTry: 'Try buying (dry run)',
  stonesReal: (ncg: string) => `Buy for real, ${ncg} NCG`,
  stonesConfirm: (ncg: string) => `Pay ${ncg} NCG`,
  stonesLiveNote:
    'Real purchase: one payment for all the lots, or none. Each lot is read again on the chain first.',
  stonesDone: (stones: string, id: string) => `Bought ${stones} stones (transaction ${id}).`,
  stonesUnknown: (message: string, id: string) =>
    `${message} Do not buy these stones again until you have looked at your stones and your ` +
    `balance (transaction ${id}).`,
  stonesEnhance: 'Go on to enhance',

  searchName: 'Search by name',
  named: (name: string) => `“${name}”`,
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
  cpGain: (cp: string) => `+${cp} CP with the rune bonus, where it is equipped`,
  nothingToBuy: 'No stones missing',
  noneToStock: 'none on sale',
  onlyLevelCost: (ncg: string) => `No stones missing, ${ncg} NCG for the level`,
  toBuy: (stones: string, lots: number, ncg: string, each: string) =>
    `To buy: ${stones} stones in ${lots} ${lots === 1 ? 'lot' : 'lots'}, ${ncg} NCG (${each} per stone)`,
  total: (ncg: string) => `${ncg} NCG in all`,
  overBalance: 'more than you hold',
  noneOnSale: 'No stones on sale',
  notEnoughOnSale: (stones: string) => `Only ${stones} stones on sale, not enough`,
  priceUnread: 'The price of its stones was not read',
  perNcg: (cp: string, bonus: string) => `${cp} CP per NCG · bonus +${bonus} per 100 NCG`,
  isReady: 'Can be enhanced now',
  settling: 'Updating after your payment…',
  canReach: (level: number) => `Can reach level ${level} now`,
  isShort: (short: readonly RuneShortage[]) =>
    `Not enough ${short.map((item) => SHORTAGE[item]).join(', ')}`,
  isMax: 'Highest level',
  noCost: 'The cost of the next level is not in the sheet',
} as const;
