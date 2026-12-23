/**
 * The Runes section's two sources over a plain node (ADR-0054).
 *
 * The levels are raw state in account `0x…22` under the avatar's address. The stones are balances of
 * the **avatar**, one currency per rune, while crystal and NCG are the **account's**: so the account
 * is asked for first, with the levels, and every balance comes back in a second request.
 */

import { z } from 'zod';

import { parseRuneState } from '../collection';
import {
  err,
  ok,
  type AvatarRunes,
  type Result,
  type RuneError,
  type RuneSheets,
  type RuneSource,
  type SheetError,
  type SheetSource,
} from '../common';
import { normaliseAvatarAddress, type Planet, type ViewerAvatar } from '../model';
import { networkFailure, postGraphql } from './chainGraphql';
import { NODE_ENDPOINTS, type NodeEndpoints } from './nodeCollectionSource';
import { readNodeSheets } from './nodeSheets';

/** The account the rune levels live under. */
const RUNE_ACCOUNT = '0x0000000000000000000000000000000000000022';

const SHEETS = [
  'RuneSheet',
  'RuneListSheet',
  'RuneOptionSheet',
  'RuneCostSheet',
  'RuneLevelBonusSheet',
] as const;

/** Thor has no node here; the sheets are the game's own, so Heimdall's are read for it. */
const FALLBACK_PLANET: Planet = 'heimdall';

/** The rune sheets, about 1 MB of text: apart from the others, so only this section pays for them. */
export class NodeRuneSheetSource implements SheetSource<RuneSheets> {
  readonly name = 'node';

  constructor(private readonly endpoints: NodeEndpoints = NODE_ENDPOINTS) {}

  async read(planet: Planet): Promise<Result<RuneSheets, SheetError>> {
    const read = await readNodeSheets(
      this.endpoints,
      this.endpoints[planet] === undefined ? FALLBACK_PLANET : planet,
      SHEETS,
      this.name,
    );
    if (!read.ok) return read;
    const sheet = (name: (typeof SHEETS)[number]): string => read.value[name] as string;
    return ok({
      runeCsv: sheet('RuneSheet'),
      listCsv: sheet('RuneListSheet'),
      optionCsv: sheet('RuneOptionSheet'),
      costCsv: sheet('RuneCostSheet'),
      bonusCsv: sheet('RuneLevelBonusSheet'),
    });
  }
}

const ownerSchema = z.object({
  state: z.string().nullish(),
  stateQuery: z.object({
    avatar: z
      .object({ level: z.number().int(), agentAddress: z.string().regex(/^0x[0-9a-fA-F]{40}$/) })
      .nullable(),
  }),
});

const balanceSchema = z.object({ quantity: z.string().regex(/^\d+(\.\d+)?$/) });
const balancesSchema = z.object({
  goldBalance: z.string().regex(/^\d+(\.\d+)?$/),
  stateQuery: z.record(z.string(), balanceSchema),
});

const balance = (alias: string, address: string, ticker: string, decimals: number): string =>
  `${alias}: balance(address: "${address}", currency: {ticker: "${ticker}", ` +
  `decimalPlaces: ${decimals}, minters: null}) { quantity }`;

export class NodeRuneSource implements RuneSource {
  readonly name = 'node';

  constructor(private readonly endpoints: NodeEndpoints = NODE_ENDPOINTS) {}

  async readRunes(
    avatar: ViewerAvatar,
    tickers: readonly string[],
  ): Promise<Result<AvatarRunes | null, RuneError>> {
    const endpoint = this.endpoints[avatar.planet];
    if (endpoint === undefined) return err(this.failed(`it does not serve ${avatar.planet}.`));
    // Both are written into the query text, so both are re-checked.
    const address = normaliseAvatarAddress(avatar.address);
    if (address === null) return err(this.failed('the avatar address is malformed.'));
    if (!tickers.every((ticker) => /^[A-Z0-9_]+$/.test(ticker))) {
      return err(this.failed('a ticker is malformed.'));
    }

    const owner = await postGraphql(
      endpoint,
      `{ state(address: "${address}", accountAddress: "${RUNE_ACCOUNT}") ` +
        `stateQuery { avatar(avatarAddress: "${address}") { level agentAddress } } }`,
    );
    if (!owner.ok) return err(networkFailure(this.name, owner.error));
    const found = ownerSchema.safeParse(owner.value.data);
    // A missing avatar is `null` plus an error under its own path (see `NodeAvatarSource`).
    const stray = owner.value.errors.find(
      (e) => !(e.path?.[0] === 'stateQuery' && e.path[1] === 'avatar'),
    );
    if (stray !== undefined) return err(this.failed(stray.message));
    if (!found.success) return err(this.failed('the answer did not match the expected shape.'));
    const { state, stateQuery } = found.data;
    if (stateQuery.avatar === null) return ok(null);
    if (state == null) {
      return err({ reason: 'NO_STATE', message: `${this.name}: the avatar has no rune state.` });
    }

    let levels: ReadonlyMap<number, number>;
    try {
      levels = parseRuneState(state);
    } catch (cause) {
      return err(this.failed(cause instanceof Error ? cause.message : 'undecodable state.'));
    }

    const { agentAddress: agent, level: avatarLevel } = stateQuery.avatar;
    const fields = tickers.map((ticker, index) => balance(`s${index}`, address, ticker, 0));
    const answer = await postGraphql(
      endpoint,
      `{ goldBalance(address: "${agent}") stateQuery { ` +
        `${balance('crystal', agent, 'CRYSTAL', 18)} ${fields.join(' ')} } }`,
    );
    if (!answer.ok) return err(networkFailure(this.name, answer.error));
    const parsed = balancesSchema.safeParse(answer.value.data);
    if (!parsed.success || answer.value.errors.length > 0) {
      return err(this.failed(answer.value.errors[0]?.message ?? 'the balances did not come back.'));
    }

    const quantity = (alias: string): number | undefined => {
      const text = parsed.data.stateQuery[alias]?.quantity;
      return text === undefined ? undefined : Math.floor(Number(text));
    };
    const crystal = quantity('crystal');
    const stones = new Map<string, number>();
    for (const [index, ticker] of tickers.entries()) {
      const held = quantity(`s${index}`);
      if (held === undefined) return err(this.failed(`the ${ticker} balance did not come back.`));
      stones.set(ticker, held);
    }
    if (crystal === undefined) return err(this.failed('the crystal balance did not come back.'));
    return ok({
      levels,
      stones,
      crystal,
      ncg: Number(parsed.data.goldBalance),
      avatarLevel,
      agentAddress: agent,
    });
  }

  private failed(message: string): RuneError {
    return { reason: 'FAILED', message: `${this.name}: ${message}` };
  }
}
