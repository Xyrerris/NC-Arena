import { NodeStoneOfferSource, productAddress } from './nodeStoneOfferSource';

const STATE =
  '6c31363a5eca424e454fdc40834d328e7fae987c7531383a46756e6769626c65417373657456616c75656c647531333a646563696d616c506c61636573313a0275373a6d696e746572736e75363a7469636b657275333a4e43476569313030656575373a3232383331323732303aff3ef4c402a4e780cdf551f8c5eaaff023eb4a7932303a24fb2d96e0152a102893a056072d45c7f9f20aec6c647531333a646563696d616c506c61636573313a0075373a6d696e746572736e75363a7469636b65727531373a52554e4553544f4e455f46454e524952316569353030656565';
const ID = '4e42ca5e-4f45-40dc-834d-328e7fae987c';
const source = new NodeStoneOfferSource({ odin: 'https://node.test/graphql' });
const answer = (body: unknown) =>
  jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(new Response(JSON.stringify(body), { status: 200 }));
afterEach(() => jest.restoreAllMocks());

it('asks for every lot at its address, and tells a sold one', async () => {
  const spy = answer({ data: { p0: STATE, p1: null } });
  const read = await source.readOffers('odin', [ID, ID.replace('4e', '4f')]);
  expect(read).toMatchObject({ ok: true, value: [{ quantity: 500, productId: ID }, null] });
  expect(String(spy.mock.calls[0]?.[1]?.body)).toContain(productAddress(ID));
  expect(productAddress(ID.toUpperCase())).toBe(productAddress(ID));
});

it('is a failure whenever a lot is not known to be sold', async () => {
  for (const body of [
    { data: { p0: null }, errors: [{ message: 'busy' }] },
    { data: {} },
    { data: null },
    { data: { p0: '6c65' } },
  ]) {
    answer(body);
    expect((await source.readOffers('odin', [ID])).ok).toBe(false);
  }
});

it('asks nothing for a malformed id, none, or a planet it does not serve', async () => {
  const spy = jest.spyOn(globalThis, 'fetch');
  expect((await source.readOffers('odin', ['") { x }'])).ok).toBe(false);
  expect((await source.readOffers('odin', [])).ok).toBe(false);
  expect((await source.readOffers('heimdall', [ID])).ok).toBe(false);
  expect(spy).not.toHaveBeenCalled();
});
