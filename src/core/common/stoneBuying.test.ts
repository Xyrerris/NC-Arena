/**
 * Buying rune stones (ADR-0057). What must hold: the action is the one the chain executes, and
 * nothing is paid for a lot that the chain does not hold exactly as it was shown.
 */

import {
  TEST_AGENT_ADDRESS,
  TEST_PRIVATE_KEY,
  createDownTransactionSource,
  createFakeTransactionSource,
} from '../testing/purchaseFixtures';
import { dict, hexToBytes, type BencodexValue } from './bencodex';
import { parsePurchaseLog, purchaseLogOver, type PurchaseRecord } from './purchaseLog';
import { err, ok } from './result';
import type { AvatarRunes, StoneLot } from './runeSource';
import {
  describeStoneFailure,
  orderNcg,
  overLimits,
  runStonePurchase,
  type StoneRequest,
} from './stoneBuying';
import { parseStoneOffer, type StoneOffer } from './stoneOffer';
import { buildBuyStones, plainValueHex, transactionId } from './transaction';
import type { StageError, TransactionSender } from './transactionSender';

const ncg = (minters: BencodexValue): BencodexValue =>
  dict([
    ['decimalPlaces', Uint8Array.of(2)],
    ['minters', minters],
    ['ticker', 'NCG'],
  ]);

describe('buildBuyStones', () => {
  // Heimdall 1605ff86… and Odin cef030a1…, both SUCCESS.
  it.each([
    [
      'heimdall',
      {
        buyerAvatar: '57c847c002efa13b5018b02253922581168f39d4',
        actionId: hexToBytes('77d52df71c6c9f4aa57ce6372b12b0b1'),
        currency: ncg(null),
        offers: [
          {
            productId: 'eeae9150-9eb0-4699-bb32-ad7811e41f3c',
            rawPrice: 100000n,
            sellerAgent: hexToBytes('bc618f7189672cb5c72a835d379b551a699e520f'),
            sellerAvatar: hexToBytes('776860c97c3fb8b178c6132b2bfd41e6e447b19a'),
          },
        ],
      },
      '6475373a747970655f69647531323a6275795f70726f647563743375363a76616c7565736475313a6132303a57c847c002efa13b5018b02253922581168f39d475323a696431363a77d52df71c6c9f4aa57ce6372b12b0b175313a706c6c31363a5091aeeeb09e9946bb32ad7811e41f3c6c647531333a646563696d616c506c61636573313a0275373a6d696e746572736e75363a7469636b657275333a4e43476569313030303030656532303abc618f7189672cb5c72a835d379b551a699e520f32303a776860c97c3fb8b178c6132b2bfd41e6e447b19a7531383a46756e6769626c65417373657456616c756565656565',
    ],
    [
      'odin',
      {
        buyerAvatar: 'b81542a8f5ba292b8b61a5be35513fd9749af1cd',
        actionId: hexToBytes('47024e87684f0c43a2d45fe39ec1f81f'),
        currency: ncg([hexToBytes('47d082a115c63e7b58b1532d20e631538eafadde')]),
        offers: [
          {
            productId: 'c41a0608-eb8b-4b7c-9f32-82eba4fd7ecd',
            rawPrice: 12800n,
            sellerAgent: hexToBytes('3aa244fea8329626e7b7a204d238eb42dd8d073b'),
            sellerAvatar: hexToBytes('3adae71507c387fea3a479ffd687d07326691008'),
          },
        ],
      },
      '6475373a747970655f69647531323a6275795f70726f647563743375363a76616c7565736475313a6132303ab81542a8f5ba292b8b61a5be35513fd9749af1cd75323a696431363a47024e87684f0c43a2d45fe39ec1f81f75313a706c6c31363a08061ac48beb7c4b9f3282eba4fd7ecd6c647531333a646563696d616c506c61636573313a0275373a6d696e746572736c32303a47d082a115c63e7b58b1532d20e631538eafadde6575363a7469636b657275333a4e434765693132383030656532303a3aa244fea8329626e7b7a204d238eb42dd8d073b32303a3adae71507c387fea3a479ffd687d073266910087531383a46756e6769626c65417373657456616c756565656565',
    ],
  ])('writes what the chain executed (%s)', (_planet, args, raw) => {
    const built = buildBuyStones(args);
    expect(built.ok && plainValueHex(built.value)).toBe(raw);
  });

  it('refuses none, a repeat and more than the chain takes', () => {
    const offer = (n: number) => ({
      productId: `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`,
      rawPrice: 1n,
      sellerAgent: new Uint8Array(20),
      sellerAvatar: new Uint8Array(20),
    });
    const build = (offers: ReturnType<typeof offer>[]) =>
      buildBuyStones({
        buyerAvatar: '11'.repeat(20),
        currency: ncg(null),
        actionId: new Uint8Array(16),
        offers,
      }).ok;
    const many = Array.from({ length: 21 }, (_, n) => offer(n));
    expect(build(many.slice(0, 20))).toBe(true);
    expect(build(many)).toBe(false);
    expect(build([])).toBe(false);
    expect(build([offer(1), offer(1)])).toBe(false);
    expect(build([{ ...offer(1), rawPrice: 0n }])).toBe(false);
  });
});

/** Read on Odin on 2026-12-24: 500 Fenrir stones for 1 NCG. */
const STATE =
  '6c31363a5eca424e454fdc40834d328e7fae987c7531383a46756e6769626c65417373657456616c75656c647531333a646563696d616c506c61636573313a0275373a6d696e746572736e75363a7469636b657275333a4e43476569313030656575373a3232383331323732303aff3ef4c402a4e780cdf551f8c5eaaff023eb4a7932303a24fb2d96e0152a102893a056072d45c7f9f20aec6c647531333a646563696d616c506c61636573313a0075373a6d696e746572736e75363a7469636b65727531373a52554e4553544f4e455f46454e524952316569353030656565';
const STATE_ID = '4e42ca5e-4f45-40dc-834d-328e7fae987c';

describe('parseStoneOffer', () => {
  it('reads a lot as the chain holds it', () => {
    expect(parseStoneOffer(STATE, STATE_ID)).toMatchObject({
      ticker: 'RUNESTONE_FENRIR1',
      quantity: 500,
      rawPrice: 100n,
      sellerAgent: hexToBytes('ff3ef4c402a4e780cdf551f8c5eaaff023eb4a79'),
      sellerAvatar: hexToBytes('24fb2d96e0152a102893a056072d45c7f9f20aec'),
    });
  });

  it('throws on another product, another kind and stones with decimals', () => {
    expect(() => parseStoneOffer(STATE, STATE_ID.replace('4e', '4f'))).toThrow('another one');
    const text = (from: string, to: string) =>
      STATE.replace(Buffer.from(from).toString('hex'), Buffer.from(to).toString('hex'));
    expect(() => parseStoneOffer(text('FungibleAsset', 'FungibleOther'), STATE_ID)).toThrow('lot');
    const decimals = STATE.replace('506c61636573313a00', '506c61636573313a12');
    expect(() => parseStoneOffer(decimals, STATE_ID)).toThrow('currency');
    expect(() => parseStoneOffer('6c65', STATE_ID)).toThrow('lot');
  });
});

const AVATAR = {
  planet: 'heimdall',
  address: '0x1023d8f22c6f5a8701e56a95e18fb2dbe436b41f',
} as const;
const T = 'RUNESTONE_FENRIR1';
const lot = (n: number, price: number, quantity: number): StoneLot => ({
  productId: `00000000-0000-0000-0000-00000000000${n}`,
  ticker: T,
  price,
  quantity,
  sellerAgentAddress: 'f0',
});
const LOTS = [lot(1, 3, 50), lot(2, 1.5, 20)];
const ORDER = {
  runeId: 10001,
  runeName: 'Fenrir HP Rune',
  ticker: T,
  from: 1,
  held: 5,
  lots: LOTS,
  later: 0,
};
/** The currency of the fake node, byte for byte. */
const FAKE_NCG = dict([
  ['ticker', 'NCG'],
  ['decimalPlaces', Uint8Array.of(2)],
  ['minters', null],
]);
const onChain = (each: StoneLot, overrides: Partial<StoneOffer> = {}): StoneOffer => ({
  productId: each.productId,
  ticker: each.ticker,
  quantity: each.quantity,
  currency: FAKE_NCG,
  rawPrice: BigInt(each.price * 100),
  sellerAgent: new Uint8Array(20).fill(1),
  sellerAvatar: new Uint8Array(20).fill(2),
  ...overrides,
});
const OFFERS = LOTS.map((each) => onChain(each));
const HELD: AvatarRunes = {
  levels: new Map([[10001, 1]]),
  stones: new Map([[T, 5]]),
  crystal: 0,
  ncg: 10,
  avatarLevel: 100,
  agentAddress: `0x${TEST_AGENT_ADDRESS}`,
};
const past = (overrides: Partial<PurchaseRecord>): string =>
  JSON.stringify([
    {
      id: 'old',
      productId: 'x',
      planet: 'heimdall',
      itemId: 10001,
      price: 1,
      mode: 'live',
      status: 'confirmed',
      at: 1,
      transactionId: null,
      note: null,
      ...overrides,
    },
  ]);

const setup = (stored: string | null = null, refusal: StageError | null = null) => {
  let kept = stored;
  const staged: Uint8Array[] = [];
  const writes: string[] = [];
  const node = createFakeTransactionSource();
  const sender: TransactionSender = {
    name: 'fake',
    stage: (_planet, signed) => {
      staged.push(signed);
      return Promise.resolve(refusal === null ? ok(transactionId(signed)) : err(refusal));
    },
    result: () => Promise.reject(new Error('not asked here')),
  };
  const run = (overrides: Partial<StoneRequest> = {}) =>
    runStonePurchase({
      avatar: AVATAR,
      order: ORDER,
      fresh: HELD,
      offers: OFFERS,
      limitNcg: 3,
      batchLimitNcg: 4.5,
      keyAddress: TEST_AGENT_ADDRESS,
      mode: 'live',
      source: node,
      sender,
      privateKey: hexToBytes(TEST_PRIVATE_KEY),
      log: purchaseLogOver({
        get: () => kept,
        set: (json) => {
          kept = json;
          const statuses = parsePurchaseLog(json).records.map((r) => r.status);
          writes.push(`${statuses.join()}:${node.calls.length}`);
        },
      }),
      actionId: new Uint8Array(16),
      recordIds: ['a', 'b'],
      at: 2,
      ...overrides,
    });
  return { run, staged, writes, node, text: () => kept };
};

describe('runStonePurchase', () => {
  it('records every lot first, then sends them in one payment', async () => {
    const { run, staged, writes, text } = setup();
    expect(await run()).toMatchObject({ kind: 'sent' });
    expect(staged).toHaveLength(1);
    expect(writes[0]).toBe('prepared,prepared:0');
    expect(parsePurchaseLog(text()).records).toMatchObject([
      {
        productId: LOTS[0]?.productId,
        price: 3,
        status: 'sent',
        what: 'Fenrir HP Rune, 50 stones',
      },
      { productId: LOTS[1]?.productId, price: 1.5, status: 'sent' },
    ]);
  });

  it('sends nothing in a dry run, and one when two begin at the same moment', async () => {
    const dry = setup();
    expect((await dry.run({ mode: 'dry-run' })).kind).toBe('dry-run');
    expect(dry.staged).toHaveLength(0);

    const { run, staged } = setup();
    const both = await Promise.all([run(), run({ recordIds: ['c', 'd'] })]);
    expect(both[1]).toMatchObject({ refusal: { code: 'UNSETTLED' } });
    expect(staged).toHaveLength(1);
  });

  const second = LOTS[1] as StoneLot;
  const chain = (overrides: Partial<StoneOffer>): Partial<StoneRequest> => ({
    offers: [OFFERS[0] as StoneOffer, onChain(second, overrides)],
  });
  const cases: [string, Partial<StoneRequest>, string][] = [
    ['another stone on the chain', chain({ ticker: 'RUNESTONE_CRI' }), 'DIFFERENT'],
    ['fewer stones on the chain', chain({ quantity: 2 }), 'DIFFERENT'],
    ['another price on the chain', chain({ rawPrice: 151n }), 'DIFFERENT'],
    ['another product', chain({ productId: 'x' }), 'DIFFERENT'],
    ['a lot that is sold', { offers: [OFFERS[0] as StoneOffer, null] }, 'GONE'],
    ['lots that were not read', { offers: null }, 'NOT_READ'],
    ['an avatar that was not read', { fresh: null }, 'NOT_READ'],
    ['their own lot', chain({ sellerAgent: hexToBytes(TEST_AGENT_ADDRESS) }), 'SELF'],
    ['another account', { keyAddress: 'aa'.repeat(20) }, 'WRONG_ACCOUNT'],
    ['stones that arrived since', { fresh: { ...HELD, stones: new Map([[T, 75]]) } }, 'MOVED'],
    ['a level climbed since', { fresh: { ...HELD, levels: new Map([[10001, 2]]) } }, 'MOVED'],
    ['no limit', { limitNcg: null }, 'LIMIT'],
    ['a lot over the limit', { limitNcg: 2 }, 'LIMIT'],
    ['several lots and no batch limit', { batchLimitNcg: null }, 'LIMIT'],
    ['a total over the batch limit', { batchLimitNcg: 4 }, 'LIMIT'],
    ['too little NCG', { fresh: { ...HELD, ncg: 4.49 } }, 'SHORT'],
  ];
  it.each(cases)('refuses %s, writing nothing', async (_what, change, code) => {
    const { run, text, node } = setup();
    expect(await run(change)).toMatchObject({ kind: 'refused', refusal: { code } });
    expect(text()).toBeNull();
    expect(node.calls).toEqual([]);
  });

  it('names the lots that are of no use any more', async () => {
    expect(await setup().run({ offers: [null, OFFERS[1] as StoneOffer] })).toMatchObject({
      refusal: { gone: [LOTS[0]?.productId] },
    });
  });

  it('does not pay twice for a lot, nor while anything of the rune has no known end', async () => {
    const twice = setup(past({ productId: second.productId }));
    expect(await twice.run()).toMatchObject({
      refusal: { code: 'ALREADY', gone: [second.productId] },
    });
    expect(await setup(past({ status: 'sent' })).run()).toMatchObject({
      refusal: { code: 'UNSETTLED' },
    });
    for (const harmless of [
      { status: 'sent' as const, itemId: 10002 },
      { status: 'sent' as const, planet: 'odin' },
      { status: 'failed' as const, productId: second.productId },
    ]) {
      expect((await setup(past(harmless)).run()).kind).toBe('sent');
    }
  });

  it('fails without signing when a lot is not priced in the gold currency', async () => {
    const { run, node, staged, text } = setup();
    expect(await run(chain({ currency: ncg([new Uint8Array(20)]) }))).toMatchObject({
      kind: 'failed',
      error: { stage: 'currency' },
    });
    expect(node.calls).toEqual(['goldCurrency']);
    expect(staged).toHaveLength(0);
    expect(parsePurchaseLog(text()).records.map((r) => r.status)).toEqual(['failed', 'failed']);
    expect((await run({ source: createDownTransactionSource() })).kind).toBe('failed');
  });

  it('keeps the rune blocked when the send got no answer', async () => {
    const { run } = setup(null, { kind: 'UNCERTAIN', message: 'timeout' });
    expect(await run()).toMatchObject({ kind: 'sent', uncertain: true });
    expect(await run()).toMatchObject({ refusal: { code: 'UNSETTLED' } });
  });

  it('never writes over a record it cannot read, and does not go live without a sender', async () => {
    const { run, text } = setup('{broken');
    expect(await run()).toMatchObject({ refusal: { code: 'LOG_UNREADABLE' } });
    expect(text()).toBe('{broken');
    expect(await setup().run({ sender: undefined })).toEqual({ kind: 'live-unavailable' });
  });
});

it('sums in hundredths, and needs no batch limit for one lot', () => {
  expect(orderNcg([lot(1, 0.1, 1), lot(2, 0.2, 1)])).toBe(0.3);
  expect(overLimits([lot(1, 3, 1)], 3, null)).toBeNull();
});

it('says why the chain refused', () => {
  expect(describeStoneFailure(['A.ProductNotFoundException'])).toContain('sold');
  expect(describeStoneFailure(['A.Odd'])).toBe('Odd.');
});
