/**
 * `NodeInventorySource`: a bag is complete or it is a failure, never a smaller bag. "No avatar at
 * this address" is a third answer and is not an empty bag either.
 */

import { bytesToHex, dict, encodeBencodex, type BencodexValue } from '../common/bencodex';
import type { ViewerAvatar } from '../model';
import { NodeInventorySource } from './nodeInventorySource';

const AVATAR: ViewerAvatar = {
  planet: 'heimdall',
  address: '0x1023d8f22c6f5a8701e56a95e18fb2dbe436b41f',
};

const jsonResponse = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status });

const entry = (item: readonly BencodexValue[], count = 1n) =>
  dict([
    ['count', count],
    ['item', item],
  ]);

const GUID_BYTES = Uint8Array.from({ length: 16 }, (_, i) => i);

/** An equipment list as the chain writes it: 23 fields, with what is read at its position. */
const piece = (
  id: string,
  { level = 0n, exp = 0n, equipped = false, skills = 0, buffSkills = 0 } = {},
): BencodexValue[] => {
  const fields: BencodexValue[] = Array<BencodexValue>(23).fill(null);
  fields.splice(0, 3, 2n, id, '2');
  fields[6] = GUID_BYTES;
  fields[8] = Array<BencodexValue>(skills).fill([]);
  fields[9] = Array<BencodexValue>(buffSkills).fill([]);
  fields[11] = equipped;
  fields[12] = level;
  fields[22] = exp;
  return fields;
};

const stateResponse = (entries: BencodexValue): Response =>
  jsonResponse({ data: { state: bytesToHex(encodeBencodex(entries)) } });

describe('NodeInventorySource', () => {
  const originalFetch = global.fetch;
  afterEach(() => {
    global.fetch = originalFetch;
  });

  const mockFetch = (...responses: (Response | Error)[]): jest.Mock => {
    const fetchMock = jest.fn();
    for (const response of responses) {
      if (response instanceof Error) fetchMock.mockRejectedValueOnce(response);
      else fetchMock.mockResolvedValueOnce(response);
    }
    global.fetch = fetchMock as unknown as typeof fetch;
    return fetchMock;
  };

  const source = () => new NodeInventorySource(undefined, () => 1234);

  const failureOf = async (): Promise<string | null> => {
    const result = await source().readInventory(AVATAR);
    return result.ok ? null : result.error.message;
  };

  it('reads equipment with its skill state, and stacks summed by id', async () => {
    const fetchMock = mockFetch(
      stateResponse([
        // Above a 32-bit integer: what the node's `stateQuery` cannot answer (ADR-0052).
        entry(piece('10690003', { level: 13n, exp: 623_618_493_885n, skills: 1 })),
        entry(piece('10690000', { exp: 6_240_000n, equipped: true, buffSkills: 1 })),
        entry(piece('10180000', { level: 23n, exp: 99n })),
        entry([2n, '383002', '3'], 4460n),
        entry([2n, '40100069', '1']),
        entry([2n, '383002', '3'], 40n),
        entry([2n, '201002', '0']),
      ]),
    );

    const result = await source().readInventory(AVATAR);

    // The guid's first three groups are little-endian, the rest as stored.
    const tradableId = '03020100-0504-0706-0809-0a0b0c0d0e0f';
    const held = { tradableId, equipped: false };
    expect(result).toEqual({
      ok: true,
      value: {
        equipment: [
          { ...held, itemId: 10690003, level: 13, hasSkill: true, exp: 623_618_493_885 },
          {
            ...held,
            itemId: 10690000,
            level: 0,
            hasSkill: true,
            exp: 6240000,
            equipped: true,
          },
          { ...held, itemId: 10180000, level: 23, hasSkill: false, exp: 99 },
        ],
        stackable: new Map([
          [383002, 4500],
          [40100069, 1],
          [201002, 1],
        ]),
        source: 'node',
        readAt: 1234,
      },
    });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://heimdall6.9capi.com/graphql');
    expect(String(init.body)).toContain(AVATAR.address);
    expect(String(init.body)).toContain('0x000000000000000000000000000000000000001c');
  });

  it('answers ok(null) when the node has neither an inventory nor an avatar there', async () => {
    mockFetch(
      jsonResponse({ data: { state: null } }),
      jsonResponse({
        data: { stateQuery: { avatar: null } },
        errors: [{ message: 'null', path: ['stateQuery', 'avatar', 'name'] }],
      }),
    );
    expect(await source().readInventory(AVATAR)).toEqual({ ok: true, value: null });
  });

  it('fails for an avatar that exists but has no inventory state', async () => {
    mockFetch(
      jsonResponse({ data: { state: null } }),
      jsonResponse({ data: { stateQuery: { avatar: { name: 'Someone' } } } }),
    );
    expect(await failureOf()).toBe('node: the avatar has no inventory state.');
  });

  it.each<[string, BencodexValue]>([
    ['an equipment list without exp', [entry(piece('10690000').slice(0, 22))]],
    ['an unknown item type', [entry([2n, '1', '9'])]],
    ['an item of another version', [entry([3n, '1', '3'])]],
    ['an item that is not a list', [dict([['item', 'x']])]],
    ['a state that is not a list', 'x'],
  ])('fails, rather than return a smaller bag, on %s', async (_, state) => {
    mockFetch(stateResponse(state));
    expect(await failureOf()).not.toBeNull();
  });

  it('reports a node error, never "no avatar"', async () => {
    mockFetch(jsonResponse({ data: { state: null }, errors: [{ message: 'state is gone' }] }));
    expect(await source().readInventory(AVATAR)).toEqual({
      ok: false,
      error: { reason: 'FAILED', message: 'node: state is gone' },
    });
  });

  it('is OFFLINE when the node cannot be reached', async () => {
    mockFetch(new TypeError('Network request failed'));
    const result = await source().readInventory(AVATAR);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.reason).toBe('OFFLINE');
  });

  it('refuses a malformed address without asking the node', async () => {
    const fetchMock = mockFetch();
    const result = await source().readInventory({ ...AVATAR, address: '0x12"; drop' });
    expect(result.ok).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
