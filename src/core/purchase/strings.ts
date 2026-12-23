/**
 * The words of the cart: the sheet that buys a selection of listings, in groups. They live
 * with the sheet and not with a feature because more than one feature buys through it (the
 * collection's offers and the upgrade's materials), and a sentence written twice would be two
 * sentences to keep in step.
 */

export const purchaseStrings = {
  listingCp: (cp: string) => `CP ${cp}`,
  listingSeller: (seller: string) => `seller ${seller}`,
  batchTry: 'Try buying the selection (dry run)',
  batchTryA11y: 'Check and sign every selected piece, sending nothing',
  batchBuy: (total: string) => `Buy the selection for real (${total} NCG)`,
  batchBuyA11y: 'Open the confirmation to pay for every selected piece',
  batchConfirm: (total: string) => `Confirm and pay ${total} NCG`,
  batchWarning: (count: number, total: string) =>
    `You are about to pay ${total} NCG for ${count} ${count === 1 ? 'piece' : 'pieces'}, in groups of ` +
    'up to 10. Each payment cannot be undone once it is sent. If something goes wrong the rest are not bought.',
  batchTitle: 'Buy the selection',
  /** Where the limits and the keystore are set: the wallet page under You. */
  openYou: 'Open You',
  batchClose: 'Close',
  batchCloseA11y: 'Close the batch',
  batchTotalLine: (count: number, total: string) =>
    `${count} ${count === 1 ? 'piece' : 'pieces'} · ${total} NCG in all`,
  batchLimitLine: (limit: string | null) =>
    limit === null
      ? 'No batch limit is set, so no selection can be bought. Set one on the You screen.'
      : `Batch limit: ${limit} NCG`,
  batchExcluded: (count: number) =>
    `${count} selected ${count === 1 ? 'offer' : 'offers'} left out: materials and lots of ` +
    'several units cannot be bought from here so far.',
  batchNothing: 'Nothing in the selection can be bought from here yet.',
  batchOrder:
    'Bought in groups of up to 10, in this order. Each piece is checked again, and each group is one ' +
    'payment that is settled before the next. If a piece was sold meanwhile, the group is split to find it.',
  batchRowWaiting: 'waiting',
  batchRowWorking: 'checking, signing, waiting for the chain…',
  /** A dry run sends nothing, so there is no chain to wait for. */
  batchRowWorkingDry: 'checking and signing…',
  batchRowNotAttempted: 'not attempted',
  batchSkipped: (why: string) => `Skipped, nothing moved: ${why}`,
  /** The row says it once; the closing line says nothing was sent and gives the group's one id. */
  batchSigned: 'Checked and signed.',
  batchBought: (id: string) => `Bought (${id}).`,
  batchChainFailed: (reason: string) => `The chain refused it, nothing was bought: ${reason}`,
  batchUnknown: (message: string, id: string) =>
    `${message} Do not buy this piece again until you have looked at your inventory and your balance (${id}).`,
  batchNotAccepted: (message: string) =>
    `The network did not accept it, so nothing was bought: ${message}`,
  batchAllDry: (count: number, id: string | null) =>
    `${count} ${count === 1 ? 'piece' : 'pieces'} checked and signed. Nothing was sent${id === null ? '' : ` (${id})`}.`,
  batchAllBought: (count: number, spent: string) =>
    `All ${count} ${count === 1 ? 'piece' : 'pieces'} bought for ${spent} NCG.`,
  batchStopped: (label: string, left: number) =>
    `The batch stopped at ${label}.` +
    (left === 0 ? '' : ` ${left} ${left === 1 ? 'piece was' : 'pieces were'} not attempted.`),
  batchSpent: (spent: string) => `Spent so far: ${spent} NCG.`,
} as const;
