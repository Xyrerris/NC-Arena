/**
 * `InventorySource` over a plain node: the raw inventory state, read with the root
 * `state(address, accountAddress)` query and decoded by `parseInventoryState` (ADR-0052).
 *
 * Not through `stateQuery { avatar { inventory } }`, which types `exp` as a 32-bit `Int` and
 * answers `avatar: null` for any avatar holding a piece above 2.1 Gexp.
 *
 * `0x…1c` is the account the inventory lives under (observed on Heimdall 2026-12-22: 4197
 * entries, 3494 of them equipment, about 2 MB of hex for a full bag).
 *
 * No inventory state is `ok(null)` only when the node has no avatar there either. An avatar
 * without one, a node error and a state the decoder refuses are all failures, never a smaller bag.
 */

import { z } from 'zod';

import { parseInventoryState } from '../collection';
import {
  err,
  ok,
  type AvatarInventory,
  type InventoryError,
  type InventorySource,
  type Result,
} from '../common';
import { normaliseAvatarAddress, type ViewerAvatar } from '../model';
import { networkFailure, postGraphql } from './chainGraphql';
import { NODE_ENDPOINTS, type NodeEndpoints } from './nodeCollectionSource';

/** The inventory account. */
const INVENTORY_ACCOUNT = '0x000000000000000000000000000000000000001c';

const avatarSchema = z.object({
  stateQuery: z.object({ avatar: z.object({ name: z.string() }).nullable() }),
});

export class NodeInventorySource implements InventorySource {
  readonly name = 'node';

  constructor(
    private readonly endpoints: NodeEndpoints = NODE_ENDPOINTS,
    private readonly now: () => number = Date.now,
  ) {}

  async readInventory(
    avatar: ViewerAvatar,
  ): Promise<Result<AvatarInventory | null, InventoryError>> {
    const endpoint = this.endpoints[avatar.planet];
    if (endpoint === undefined) return err(this.failed(`it does not serve ${avatar.planet}.`));

    // Interpolated into the query text, so it is re-checked: only `0x` and 40 hex digits gets in.
    const address = normaliseAvatarAddress(avatar.address);
    if (address === null) return err(this.failed('the avatar address is malformed.'));

    const response = await postGraphql(
      endpoint,
      `{ state(address: "${address}", accountAddress: "${INVENTORY_ACCOUNT}") }`,
    );
    if (!response.ok) return err(networkFailure(this.name, response.error));

    const { data, errors } = response.value;
    if (errors.length > 0) {
      return err(this.failed(errors[0]?.message ?? 'the node reported an error.'));
    }

    const state = (data as { state?: unknown } | null)?.state;
    if (state === null) return this.withoutInventory(endpoint, address);
    if (typeof state !== 'string') return err(this.failed('the answer held no state field.'));

    try {
      return ok({ ...parseInventoryState(state), source: this.name, readAt: this.now() });
    } catch (cause) {
      return err(
        this.failed(cause instanceof Error ? cause.message : 'the state could not be decoded.'),
      );
    }
  }

  /** No inventory state: a mistyped address, or an avatar whose bag is not where it is read. */
  private async withoutInventory(
    endpoint: string | readonly string[],
    address: string,
  ): Promise<Result<null, InventoryError>> {
    const response = await postGraphql(
      endpoint,
      `{ stateQuery { avatar(avatarAddress: "${address}") { name } } }`,
    );
    if (!response.ok) return err(networkFailure(this.name, response.error));

    const { data, errors } = response.value;
    const parsed = avatarSchema.safeParse(data);
    // A missing avatar is `null` plus an error under its own path (see `NodeAvatarSource`).
    const underAvatar = errors.every((e) => e.path?.[0] === 'stateQuery' && e.path[1] === 'avatar');
    if (parsed.success && parsed.data.stateQuery.avatar === null && underAvatar) return ok(null);

    return err(this.failed(errors[0]?.message ?? 'the avatar has no inventory state.'));
  }

  private failed(message: string): InventoryError {
    return { reason: 'FAILED', message: `${this.name}: ${message}` };
  }
}
