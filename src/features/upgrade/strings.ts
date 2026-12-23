/** The words of the Upgrade section (the upgrade plan, phase 3), called "Equip" on screen. */

export const upgradeStrings = {
  title: 'Equip',
  youA11y: 'You',
  intro:
    'Equipment bought as material for raising another piece, ranked by NCG per billion experience ' +
    '(Gexp) against a ceiling for its grade. Nothing is read until you ask.',
  sheetLoading: 'Reading the equipment sheets…',
  sheetFailedOffline: 'Could not reach the sheets. Check the connection.',
  sheetFailedOther: 'The equipment sheets could not be read.',
  sheetMalformed: 'The equipment sheets came back in a form this app cannot read.',
  sheetNoExp: 'The experience sheet is missing, so nothing can be valued.',
  sheetRetry: 'Try again',
  notOnChain:
    'The newest grade and today’s experience values are missing: the network could not be reached, ' +
    'so these sheets are older than the chain.',
  find: 'Find material',
  findA11y: 'Read the market for equipment worth buying as material',
  again: 'Read again',
  againA11y: 'Read the market again',
  stop: 'Stop',
  stopA11y: 'Stop reading the market',
  retryFailed: 'Retry failed',
  retryFailedA11y: 'Read again only the items that failed',
  failed: (count: number) => `${count} ${count === 1 ? 'item' : 'items'} could not be read.`,
  status: (done: number, total: number, running: boolean) =>
    running ? `Reading the market: ${done} of ${total} items…` : `Read ${done} of ${total} items.`,
  withValkyrie: 'Grade 7 on',
  withoutValkyrie: 'Grade 7 off',
  valkyrieA11y: 'Include grade 7 in the reading: it is the slowest and the least valuable',
  gradeAll: 'All grades',
  gradeAllA11y: 'Show every grade',
  gradeChip: (grade: number) => `Grade ${grade}`,
  gradeChipA11y: (grade: number) => `Show only grade ${grade}`,
  slotAll: 'All slots',
  slotAllA11y: 'Show every slot',
  slotChip: (slot: string) => slot,
  slotChipA11y: (slot: string) => `Show only ${slot}`,
  onlyRaised: 'Only raised',
  levelsA11y: 'Switch between only pieces raised above +0 and every piece',
  thresholds: 'Ceilings and bargains',
  thresholdsDefault: 'Ceilings and bargains · default',
  thresholdsEdit: 'Edit',
  /** The same fold and words as the Collection's filters. */
  filters: 'Filters',
  /** The folded bar: the name, then what is in use. */
  filtersBar: 'Filters:',
  filtersNone: 'any',
  filtersToggleA11y: (open: boolean) => (open ? 'Hide the filters' : 'Show the filters'),
  thresholdsA11y: (title: string, open: boolean) =>
    `${title}. ${open ? 'Hide' : 'Show'} the thresholds in NCG per Gexp`,
  progressA11y: 'Reading the market',
  grade7Note: 'Changing grade 7 clears what has been read.',
  bargainLabel: (grade: number) => `Grade ${grade} bargain threshold, NCG per Gexp`,
  bargainHint: (current: string) =>
    `An offer at or under this is a bargain. Now ${current}. Leave empty for the default.`,
  ceilingLabel: (grade: number) => `Grade ${grade} ceiling, NCG per Gexp`,
  ceilingHint: (current: string) => `Now ${current}. Leave empty for the default.`,
  overCeiling: (count: number) =>
    `${count} ${count === 1 ? 'offer is' : 'offers are'} over the ceiling and not listed.`,
  leftOutAtZero: (count: number) =>
    `${count} ${count === 1 ? 'piece' : 'pieces'} at +0 qualify but are hidden by Only raised.`,
  nothingYet: 'Nothing is in range yet. Find material to read the market.',
  nothingInRange: 'Nothing on the market is under the ceilings right now.',
  select: 'Select',
  selected: 'Selected',
  selectA11y: (label: string) => `Select ${label} to buy`,
  unselectA11y: (label: string) => `Remove ${label} from the selection`,
  rowA11y: (label: string, price: string) => `${label}, ${price} NCG`,
  piece: (name: string, level: number, element: string) =>
    `${name} +${level}${element === '' ? '' : ` · ${element}`}`,
  price: (price: string) => `${price} NCG`,
  detail: (r: string, ng: string, gexp: string) =>
    `${ng} NCG per Gexp · ${gexp} Gexp · ${r} NCG per +0 piece`,
  bandOptimum: 'Bargain',
  bandWithin: 'in range',
  addBargains: (count: number) => `Add all bargains (${count})`,
  addBargainsA11y: (count: number) =>
    `Add the ${count} ${count === 1 ? 'bargain' : 'bargains'} in the list to the selection`,
  toTop: '↑ Top',
  toTopA11y: 'Scroll back to the top of the list',
  barTitle: (count: number, total: string) =>
    `${count} ${count === 1 ? 'piece' : 'pieces'} selected · ${total} NCG`,
  barNote:
    'Asking prices, read a little while ago. Each piece is checked again before it is bought. ' +
    'Buy for the upgrade you have planned, not for a stock.',
  buy: 'Buy the selection',
  buyA11y: 'Review and buy the selected pieces',
  clear: 'Clear',
  clearA11y: 'Clear the selection',
  plan: 'Plan an upgrade',
  planA11y: 'Choose one of your pieces and a level, and see what to buy to reach it',
  plannerTitle: 'Plan an upgrade',
  plannerClose: 'Close',
  plannerCloseA11y: 'Close the planner',
  plannerReading: 'Reading your bag…',
  plannerNoAvatar: 'No avatar is set, so your pieces cannot be read.',
  plannerOffline: 'Could not reach the network to read your bag. Check the connection.',
  plannerFailed: 'Your bag could not be read.',
  plannerNone: 'No piece of grade 7 or more in your bag can be raised any further.',
  plannerRetry: 'Read again',
  plannerPick: 'Choose the piece to raise:',
  /** What a piece is worth to the plan, under its name: experience, skill, worn. */
  plannerPieceDetail: (exp: string, hasSkill: boolean, equipped: boolean) =>
    `${exp} Gexp${hasSkill ? ' · with skill' : ''}${equipped ? ' · worn' : ''}`,
  plannerChange: 'Change',
  plannerChangeA11y: 'Choose another piece',
  plannerNoneInSlot: 'No piece of this slot can be raised.',
  plannerPieceA11y: (label: string) => `Raise ${label}`,
  plannerTarget: (level: number) => `Target level: +${level}`,
  plannerLowerA11y: 'One level lower',
  plannerHigherA11y: 'One level higher',
  planNeed: (gexp: string, from: number, to: number) =>
    `+${from} to +${to} takes ${gexp} Gexp more.`,
  planNothingToBuy: 'The piece already holds enough experience: no material is needed.',
  planBuy: (count: number, ncg: string) =>
    `${count} ${count === 1 ? 'piece' : 'pieces'} of material for ${ncg} NCG.`,
  planUpgradeCost: (ncg: string) => `The upgrade itself costs ${ncg} NCG.`,
  planUpgradeUnknown: 'The cost of the upgrade itself is not in the sheet.',
  planTotal: (ncg: string) => `About ${ncg} NCG in all.`,
  planActions: (count: number) =>
    `${count} ${count === 1 ? 'upgrade action' : 'upgrade actions'} (50 pieces at most each).`,
  planSurplus: (gexp: string) => `${gexp} Gexp would be left over.`,
  planShortfall: (gexp: string) =>
    `The offers in range fall ${gexp} Gexp short of this level: raise a ceiling or read grade 7.`,
  planSelect: 'Select these pieces',
  planSelectA11y: 'Select the pieces of this plan in the list to buy them',
} as const;
