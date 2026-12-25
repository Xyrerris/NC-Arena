/**
 * Enhancing a rune (ADR-0056). What must hold: the action is the one the chain executes, a level is
 * never paid twice, and nothing is signed for a rune that is not as the person saw it.
 */

import {
  TEST_AGENT_ADDRESS,
  TEST_PRIVATE_KEY,
  createDownTransactionSource,
  createFakeTransactionSource,
} from '../testing/purchaseFixtures';
import { hexToBytes } from './bencodex';
import { parsePurchaseLog, purchaseLogOver, type PurchaseRecord } from './purchaseLog';
import { err, ok } from './result';
import {
  buildRuneEnhancement,
  describeEnhanceFailure,
  runEnhancement,
  type EnhanceRequest,
} from './runeEnhancement';
import type { AvatarRunes } from './runeSource';
import { plainValueHex, transactionId } from './transaction';
import type { StageError, TransactionSender } from './transactionSender';

const AVATAR = {
  planet: 'heimdall',
  address: '0x1023d8f22c6f5a8701e56a95e18fb2dbe436b41f',
} as const;
const KEY = `rune/${AVATAR.address.slice(2)}/10001/`;

describe('buildRuneEnhancement', () => {
  // Heimdall 27a8056c… (eight levels) and 035b1a25… (one level), both SUCCESS.
  it.each([
    [
      10016,
      8,
      'aea4b7a884721b40ab37d8f7572d5c7e',
      '6475373a747970655f69647531363a72756e65456e68616e63656d656e743275363a76616c7565736475313a6132303aa9843fa08fe952d74b602c29bcab08e2ad7664d375323a696431363aaea4b7a884721b40ab37d8f7572d5c7e75313a7275353a313030313675313a7475313a386565',
    ],
    [
      10050,
      1,
      '81233257f68a454594e41de3eb09ec66',
      '6475373a747970655f69647531363a72756e65456e68616e63656d656e743275363a76616c7565736475313a6132303aa9843fa08fe952d74b602c29bcab08e2ad7664d375323a696431363a81233257f68a454594e41de3eb09ec6675313a7275353a313030353075313a7475313a316565',
    ],
  ])('writes what the chain executed (rune %i, %i levels)', (runeId, levels, id, raw) => {
    const built = buildRuneEnhancement({
      avatar: '0xa9843fa08fe952d74b602c29bcab08e2ad7664d3',
      runeId,
      levels,
      actionId: hexToBytes(id),
    });
    expect(built.ok && plainValueHex(built.value)).toBe(raw);
  });

  it('refuses what makes no sense', () => {
    const args = { avatar: AVATAR.address, runeId: 1, levels: 1, actionId: new Uint8Array(16) };
    for (const odd of [
      { avatar: '0x12' },
      { runeId: 0 },
      { levels: 0 },
      { levels: 1.5 },
      { actionId: new Uint8Array(15) },
    ]) {
      expect(buildRuneEnhancement({ ...args, ...odd }).ok).toBe(false);
    }
  });
});

const HELD: AvatarRunes = {
  levels: new Map([[10001, 1]]),
  stones: new Map([['RUNESTONE_FENRIR1', 60]]),
  crystal: 3000,
  ncg: 5,
  avatarLevel: 100,
  agentAddress: `0x${TEST_AGENT_ADDRESS}`,
};
const STEP = {
  runeId: 10001,
  ticker: 'RUNESTONE_FENRIR1',
  from: 1,
  levels: 1,
  stones: 60,
  crystal: 3000,
  ncg: 0,
};
const past = (overrides: Partial<PurchaseRecord>): string =>
  JSON.stringify([
    {
      id: 'old',
      productId: `${KEY}1`,
      planet: 'heimdall',
      itemId: 10001,
      price: 0,
      mode: 'live',
      status: 'confirmed',
      at: 1,
      transactionId: 'ab',
      note: null,
      ...overrides,
    },
  ]);

const setup = (stored: string | null = null, refusal: StageError | null = null) => {
  let kept = stored;
  const staged: Uint8Array[] = [];
  const statuses: string[] = [];
  const node = createFakeTransactionSource();
  const sender: TransactionSender = {
    name: 'fake',
    stage: (_planet, signed) => {
      staged.push(signed);
      return Promise.resolve(refusal === null ? ok(transactionId(signed)) : err(refusal));
    },
    result: () => Promise.reject(new Error('not asked here')),
  };
  const run = (overrides: Partial<EnhanceRequest> = {}) =>
    runEnhancement({
      avatar: AVATAR,
      shown: STEP,
      fresh: HELD,
      limitNcg: null,
      keyAddress: TEST_AGENT_ADDRESS,
      mode: 'live',
      source: node,
      sender,
      privateKey: hexToBytes(TEST_PRIVATE_KEY),
      log: purchaseLogOver({
        get: () => kept,
        set: (json) => {
          kept = json;
          // What the node had been asked by then: the first record comes before any question.
          statuses.push(`${parsePurchaseLog(json).records.at(-1)?.status}:${node.calls.length}`);
        },
      }),
      actionId: new Uint8Array(16),
      recordId: 'new',
      at: 2,
      ...overrides,
    });
  return {
    run,
    staged,
    statuses,
    node,
    last: () => parsePurchaseLog(kept).records.at(-1),
    text: () => kept,
  };
};

describe('runEnhancement', () => {
  it('records first, then signs and sends once', async () => {
    const { run, staged, statuses, last } = setup();
    expect(await run()).toMatchObject({ kind: 'sent', uncertain: false });
    expect(staged).toHaveLength(1);
    expect(statuses).toEqual(['prepared:0', 'sent:3']);
    expect(last()).toMatchObject({ productId: `${KEY}1`, itemId: 10001, status: 'sent' });
  });

  it('signs for the levels chosen, and blocks them all by where they start', async () => {
    const { run, staged, last } = setup();
    const shown = { ...STEP, levels: 2, stones: 120, crystal: 6000 };
    expect(await run({ shown })).toMatchObject({ refusal: { code: 'SHORT' } });
    const fresh = { ...HELD, stones: new Map([[STEP.ticker, 120]]), crystal: 6000 };
    expect((await run({ shown, fresh })).kind).toBe('sent');
    // `u1:t` `u1:2`: the number of levels in the action.
    expect(Buffer.from(staged[0] ?? []).toString('latin1')).toContain('u1:tu1:2');
    expect(last()).toMatchObject({
      productId: `${KEY}1`,
      what: 'Rune 10001, level 1 to 3',
      status: 'sent',
    });
    expect(await run({ fresh })).toMatchObject({ refusal: { code: 'UNSETTLED' } });
  });

  it('sends one when two begin at the same moment', async () => {
    const { run, staged } = setup();
    const [first, second] = await Promise.all([run(), run({ recordId: 'other' })]);
    expect(first.kind).toBe('sent');
    expect(second).toMatchObject({ kind: 'refused', refusal: { code: 'UNSETTLED' } });
    expect(staged).toHaveLength(1);
  });

  it('sends nothing in a dry run, even when handed a sender, and frees the level', async () => {
    const { run, staged, last } = setup();
    expect((await run({ mode: 'dry-run' })).kind).toBe('dry-run');
    expect(staged).toHaveLength(0);
    expect(last()?.status).toBe('dry-run');
    expect((await run()).kind).toBe('sent');
  });

  it('does not climb the same level twice, whatever the node says it is at', async () => {
    const { run, staged } = setup(past({ status: 'confirmed' }));
    expect(await run()).toMatchObject({ kind: 'refused', refusal: { code: 'ALREADY' } });
    expect(staged).toHaveLength(0);
    // The next level is another matter, and so is another avatar.
    const next = { ...HELD, levels: new Map([[10001, 2]]) };
    expect((await run({ shown: { ...STEP, from: 2 }, fresh: next })).kind).toBe('sent');
  });

  it.each(['prepared', 'sent'] as const)('blocks every level while one is %s', async (status) => {
    const { run } = setup(past({ status }));
    const next = { ...HELD, levels: new Map([[10001, 2]]) };
    expect(await run({ shown: { ...STEP, from: 2 }, fresh: next })).toMatchObject({
      refusal: { code: 'UNSETTLED' },
    });
  });

  it('is not blocked by a failure, another rune or a dry run', async () => {
    for (const other of [
      { status: 'failed' as const },
      { productId: `rune/${AVATAR.address.slice(2)}/1000/1`, status: 'sent' as const },
      { planet: 'odin', status: 'sent' as const },
      { mode: 'dry-run' as const, status: 'dry-run' as const },
    ]) {
      expect((await setup(past(other)).run()).kind).toBe('sent');
    }
  });

  it('refuses what changed, what is short and what is not theirs, writing nothing', async () => {
    const cases: [Partial<EnhanceRequest>, string][] = [
      [{ fresh: null }, 'NOT_READ'],
      [{ fresh: { ...HELD, levels: new Map([[10001, 2]]) } }, 'LEVEL_MOVED'],
      [{ keyAddress: 'aa'.repeat(20) }, 'WRONG_ACCOUNT'],
      [{ fresh: { ...HELD, crystal: 2999 } }, 'SHORT'],
      [{ fresh: { ...HELD, stones: new Map() } }, 'SHORT'],
      [{ shown: { ...STEP, ncg: 2 } }, 'LIMIT'],
      [{ shown: { ...STEP, ncg: 2 }, limitNcg: 1 }, 'LIMIT'],
      [{ shown: { ...STEP, ncg: 6 }, limitNcg: 10 }, 'SHORT'],
    ];
    for (const [change, code] of cases) {
      const { run, text, node } = setup();
      expect(await run(change)).toMatchObject({ kind: 'refused', refusal: { code } });
      expect(text()).toBeNull();
      expect(node.calls).toEqual([]);
    }
  });

  it('never writes over a record it cannot read, and does not go live without a sender', async () => {
    const { run, text } = setup('{broken');
    expect(await run()).toMatchObject({ refusal: { code: 'LOG_UNREADABLE' } });
    expect(text()).toBe('{broken');
    expect(await setup().run({ sender: undefined })).toEqual({ kind: 'live-unavailable' });
  });

  it('keeps the level blocked when the send got no answer, and frees it when it was refused', async () => {
    const unsure = setup(null, { kind: 'UNCERTAIN', message: 'timeout' });
    expect(await unsure.run()).toMatchObject({ kind: 'sent', uncertain: true });
    expect(await unsure.run()).toMatchObject({ refusal: { code: 'UNSETTLED' } });

    const refused = setup(null, { kind: 'REFUSED', message: 'no' });
    expect((await refused.run()).kind).toBe('not-accepted');
    expect(refused.last()?.status).toBe('failed');
  });

  it('records a failure to sign as one', async () => {
    const { run, last, staged } = setup();
    expect((await run({ source: createDownTransactionSource() })).kind).toBe('failed');
    expect(last()?.status).toBe('failed');
    expect(staged).toHaveLength(0);
  });
});

it('says why the chain refused', () => {
  const say = (name: string) => describeEnhanceFailure([`Nekoyume.Action.${name}`]);
  expect(say('NotEnoughFungibleAssetValueException')).toContain('stones');
  expect(say('RuneCostDataNotFoundException')).toContain('highest');
  expect(say('Odd')).toBe('Odd.');
  expect(describeEnhanceFailure([])).toBe('no reason given.');
});
