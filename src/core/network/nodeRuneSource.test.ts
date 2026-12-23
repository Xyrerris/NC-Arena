/** The Runes section's sources: a reading is complete or a failure, and "no avatar" is neither. */

import { bytesToHex, encodeBencodex } from '../common/bencodex';
import type { ViewerAvatar } from '../model';
import { NodeRuneSheetSource, NodeRuneSource } from './nodeRuneSource';

const ADDRESS = '0x1023d8f22c6f5a8701e56a95e18fb2dbe436b41f';
const AGENT = '0xD7E47C36F676922985eD5ca079579234D0027875';
const AVATAR: ViewerAvatar = { planet: 'heimdall', address: ADDRESS };
const STATE = bytesToHex(encodeBencodex([['10001', '46']]));

describe('rune sources', () => {
  const originalFetch = global.fetch;
  afterEach(() => {
    global.fetch = originalFetch;
  });
  const answer = (...bodies: readonly (object | Error)[]): jest.Mock => {
    const mock = jest.fn();
    for (const body of bodies) {
      if (body instanceof Error) mock.mockRejectedValueOnce(body);
      else mock.mockResolvedValueOnce(new Response(JSON.stringify(body)));
    }
    global.fetch = mock as unknown as typeof fetch;
    return mock;
  };
  const query = (mock: jest.Mock, call: number): string =>
    (JSON.parse((mock.mock.calls[call] as [string, { body: string }])[1].body) as { query: string })
      .query;

  const owner = (state: string | null) => ({
    data: { state, stateQuery: { avatar: { level: 400, agentAddress: AGENT } } },
  });
  const balances = {
    data: {
      goldBalance: '12.5',
      stateQuery: {
        crystal: { quantity: '3505.75' },
        s0: { quantity: '40' },
        s1: { quantity: '0' },
      },
    },
  };
  const read = (tickers = ['RUNESTONE_A', 'RUNESTONE_B']) =>
    new NodeRuneSource({ heimdall: 'https://node' }).readRunes(AVATAR, tickers);

  it('reads the levels, the avatar’s stones and the account’s crystal and NCG', async () => {
    const mock = answer(owner(STATE), balances);

    expect(await read()).toEqual({
      ok: true,
      value: {
        levels: new Map([[10001, 46]]),
        stones: new Map([
          ['RUNESTONE_A', 40],
          ['RUNESTONE_B', 0],
        ]),
        crystal: 3505,
        ncg: 12.5,
        avatarLevel: 400,
        agentAddress: AGENT,
      },
    });
    expect(query(mock, 1)).toContain(
      `s0: balance(address: "${ADDRESS}", currency: {ticker: "RUNESTONE_A", decimalPlaces: 0`,
    );
    expect(query(mock, 1)).toContain(
      `crystal: balance(address: "${AGENT}", currency: {ticker: "CRYSTAL", decimalPlaces: 18`,
    );
  });

  it('tells no avatar apart from an avatar with no rune state', async () => {
    answer({
      data: { state: null, stateQuery: { avatar: null } },
      errors: [{ message: 'null', path: ['stateQuery', 'avatar', 'agentAddress'] }],
    });
    expect(await read()).toEqual({ ok: true, value: null });

    answer(owner(null));
    expect(await read()).toMatchObject({ ok: false, error: { reason: 'NO_STATE' } });
  });

  it.each([
    ['a state it cannot decode', [owner('6e')]],
    ['an error outside the avatar', [{ data: null, errors: [{ message: 'x', path: ['state'] }] }]],
    [
      'a stone balance that did not come back',
      [
        owner(STATE),
        {
          data: {
            goldBalance: '1',
            stateQuery: { crystal: { quantity: '1' }, s0: { quantity: '1' } },
          },
        },
      ],
    ],
    ['an error beside the balances', [owner(STATE), { ...balances, errors: [{ message: 'x' }] }]],
  ])('fails on %s', async (_what, bodies) => {
    answer(...bodies);
    expect(await read()).toMatchObject({ ok: false, error: { reason: 'FAILED' } });
  });

  it('is offline when the node is not reached', async () => {
    answer(new TypeError('Network request failed'));
    expect(await read()).toMatchObject({ ok: false, error: { reason: 'OFFLINE' } });
  });

  it('asks nothing for a ticker that is not one, or a planet it does not serve', async () => {
    const mock = answer();
    expect(await read(['A") { x }'])).toMatchObject({ ok: false });
    expect(
      await new NodeRuneSource({}).readRunes({ planet: 'thor', address: ADDRESS }, []),
    ).toMatchObject({ ok: false });
    expect(mock).not.toHaveBeenCalled();
  });

  it('reads the five sheets in one request, from Heimdall where the planet has no node', async () => {
    const text = (csv: string): string => bytesToHex(encodeBencodex(csv));
    const mock = answer({
      data: { s0: text('a'), s1: text('b'), s2: text('c'), s3: text('d'), s4: text('e') },
    });
    const sheets = await new NodeRuneSheetSource({ heimdall: 'https://node' }).read('thor');

    expect(mock).toHaveBeenCalledTimes(1);
    expect(sheets).toEqual({
      ok: true,
      value: { runeCsv: 'a', listCsv: 'b', optionCsv: 'c', costCsv: 'd', bonusCsv: 'e' },
    });
  });
});
