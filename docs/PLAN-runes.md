# Plan — Runes: from reading to enhancing

Phase 1 (read only) is done: ADR-0054. **Each later phase starts only when the owner says so.** The facts below were
read on 2026-12-23 from the chain, the market service and lib9c's `main`.

| Phase | What                                                                               |
| ----- | ---------------------------------------------------------------------------------- |
| 2     | Market prices of the stones, and which enhancement is worth most for what it costs |
| 3     | Enhancing a rune from the app                                                      |
| 4     | Buying stones, then "buy and enhance"                                              |

## Market (phase 2)

- `…/Market/products/fav?limit=&offset=&order=unit_price&tickers=RUNESTONE_X`. `…/fav/{ticker}` does not exist and
  answers an HTML 404 page with status 200.
- The answer's `fungibleAssetValueProducts` hold `ticker, quantity, price, unitPrice`. `unitPrice` is rounded to four
  decimals: use price / quantity.
- `tickers` is a substring filter; today no ticker contains another. Pages repeat products: scan per ticker.

## Enhancing (phase 3)

- The action is `runeEnhancement2`: `a` avatar, `id`, `r` rune id as text, `t` try count as text.
- `t` means "climb this many levels", so a transaction sent twice enhances twice and spends twice.
- Successful examples (Heimdall): `27a8056c69079a61df57e39a7bccec348ecb395f6f07787bee1f24440b1ba2ab`,
  `035b1a255a7b300cf365470088d67104b20b26937be5e12795e52ab6af0f40fa`.
- `BoostScheduleSheet` (cost discounts) is null on chain but lib9c reads it: check it before showing a final cost.

## Buying stones (phase 4)

- `buy_product3` with a five-field product: `productId, [currency, amount], agent, avatar, "FungibleAssetValue"`.
- **The action names neither ticker nor quantity,** so a wrong listing would be signed unseen. Read the product state on
  chain first: HMAC-SHA1 with the product id as key and address `0x…0017` as message, in the legacy account
  `0x1000…0000`.
- Successful examples: Heimdall `1605ff86f6a28ff6b41326d55f4f4d1e0037ce582f6164b58e2a5ab4bc05d00b`, Odin
  `cef030a102d2bea6f27b5fc888bb5c01ab02cf3c72ecfe1ab13602c76ded2de6`.
