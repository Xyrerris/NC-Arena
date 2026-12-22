/**
 * Reading the node's raw inventory state (ADR-0052): the hex of a Bencodex list, one
 * `{ count, item }` per entry, with each item a list whose first fields are the version (2), the
 * item id, and the item type.
 *
 * Read raw and not through the node's `stateQuery` because its schema types `exp` as a 32-bit
 * `Int`: one piece above 2 147 483 647 (2.1 Gexp) overflows, and the node then answers
 * `avatar: null` for the whole avatar. Observed on Heimdall and Odin on 2026-12-22.
 *
 * **It throws on anything it does not recognise.** A skipped entry would be a smaller bag, and a
 * piece missing from the bag is one the app says is still to buy.
 */

import type { HeldEquipment } from '../common';
import {
  bytesToHex,
  decodeBencodex,
  dictGet,
  hexToBytes,
  type BencodexValue,
} from '../common/bencodex';

export class InventoryStateError extends Error {}

export interface InventoryState {
  readonly equipment: readonly HeldEquipment[];
  /** Everything that is not equipment: item id to how many are held. */
  readonly stackable: ReadonlyMap<number, number>;
}

/** The serialised item types: consumable, costume, equipment, material. */
const EQUIPMENT_TYPE = '2';
const STACKABLE_TYPES: ReadonlySet<string> = new Set(['0', '1', '3']);

/** Positions in an equipment's list. lib9c appends new fields, so a longer list is still read. */
const AT = { guid: 6, skills: 8, buffSkills: 9, equipped: 11, level: 12, exp: 22 } as const;

const fail = (message: string): never => {
  throw new InventoryStateError(message);
};

const integer = (value: BencodexValue | undefined, what: string): number => {
  const number = typeof value === 'bigint' ? Number(value) : Number.NaN;
  return Number.isSafeInteger(number) ? number : fail(`${what} is not an integer`);
};

const list = (value: BencodexValue | undefined, what: string): readonly BencodexValue[] =>
  Array.isArray(value) ? value : fail(`${what} is not a list`);

/** A .NET `Guid` as it is written out: its first three groups are stored little-endian. */
const guid = (value: BencodexValue | undefined): string => {
  if (!(value instanceof Uint8Array) || value.length !== 16) return fail('a piece has no id');
  const hex = (from: number, to: number) => bytesToHex(value.slice(from, to));
  const reversed = (from: number, to: number) => bytesToHex(value.slice(from, to).reverse());
  return [reversed(0, 4), reversed(4, 6), reversed(6, 8), hex(8, 10), hex(10, 16)].join('-');
};

const equipmentPiece = (itemId: number, item: readonly BencodexValue[]): HeldEquipment => {
  const equipped = item[AT.equipped];
  if (item.length <= AT.exp || typeof equipped !== 'boolean') {
    return fail(`equipment ${itemId} is in an unknown layout`);
  }
  return {
    itemId,
    level: integer(item[AT.level], 'a level'),
    hasSkill:
      list(item[AT.skills], 'the skills').length > 0 ||
      list(item[AT.buffSkills], 'the buff skills').length > 0,
    exp: integer(item[AT.exp], 'an experience'),
    tradableId: guid(item[AT.guid]),
    equipped,
  };
};

/** The inventory in a node's raw state (hex of Bencodex). */
export function parseInventoryState(hex: string): InventoryState {
  const equipment: HeldEquipment[] = [];
  const stackable = new Map<number, number>();

  for (const entry of list(decodeBencodex(hexToBytes(hex)), 'the state')) {
    const item = list(dictGet(entry, 'item'), 'an item');
    const [version, id, type] = item;
    if (version !== 2n || typeof id !== 'string' || !/^[1-9]\d*$/.test(id)) {
      return fail('an item is in an unknown layout');
    }
    const itemId = Number(id);
    if (type === EQUIPMENT_TYPE) {
      equipment.push(equipmentPiece(itemId, item));
    } else if (typeof type === 'string' && STACKABLE_TYPES.has(type)) {
      const count = integer(dictGet(entry, 'count'), 'a count');
      stackable.set(itemId, (stackable.get(itemId) ?? 0) + count);
    } else {
      return fail(`item ${itemId} has an unknown type`);
    }
  }

  return { equipment, stackable };
}
