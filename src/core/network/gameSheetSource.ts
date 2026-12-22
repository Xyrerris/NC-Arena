/**
 * `SheetSource` over a node, with Mimir and lib9c on GitHub as the fallback (ADR-0044).
 *
 * - **Every sheet comes from a node when it has them** (ADR-0047, ADR-0052): the chain's own copy,
 *   in one request. lib9c and Mimir are behind it. Measured on 2026-12-22: the chain has 1016
 *   collections and lib9c 942, and Mimir's item sheets lack 61 items those collections ask for.
 * - **All from the node or all from the old sources**, and `onChain` says which. The old ones are
 *   lib9c for the collection and enhancement sheets and Mimir for the item sheets.
 * - A planet with no node or no Mimir here (Thor) is read from Heimdall's.
 *
 * It is fetched when the screen opens, not bundled: lib9c is GPL-3.0 and shipping a copy in the
 * app is a licence decision that is still the owner's (ADR-0044, "Where item names are").
 *
 * On the fallback, no collection sheet or any one item sheet missing fails the read.
 */

import { z } from 'zod';

import {
  err,
  ok,
  type GameSheets,
  type Result,
  type SheetError,
  type SheetSource,
} from '../common';
import type { Planet } from '../model';
import { networkFailure, postGraphql, type GraphqlEndpoints } from './chainGraphql';
import type { NetworkError } from './errors';
import { HttpClient } from './httpClient';
import { MIMIR_ENDPOINTS } from './mimirCollectionSource';
import { NODE_ENDPOINTS } from './nodeCollectionSource';
import { readNodeSheets } from './nodeSheets';

const COLLECTION_SHEET = 'CollectionSheet';
const EQUIPMENT_SHEET = 'EquipmentItemSheet';
const ENHANCEMENT_SHEET = 'EnhancementCostSheetV3';
const COSTUME_SHEET = 'CostumeItemSheet';
const MATERIAL_SHEET = 'MaterialItemSheet';
const CONSUMABLE_SHEET = 'ConsumableItemSheet';
const NODE_SHEETS = [
  COLLECTION_SHEET,
  EQUIPMENT_SHEET,
  ENHANCEMENT_SHEET,
  COSTUME_SHEET,
  MATERIAL_SHEET,
  CONSUMABLE_SHEET,
];

export const LIB9C_COLLECTION_SHEET_URL =
  'https://raw.githubusercontent.com/planetarium/lib9c/development/Lib9c/TableCSV/CollectionSheet.csv';

/** What raising a piece costs (ADR-0046); fetched like the collection sheet, never bundled. */
export const LIB9C_ENHANCEMENT_SHEET_URL =
  'https://raw.githubusercontent.com/planetarium/lib9c/development/Lib9c/TableCSV/EnhancementCostSheetV3.csv';

/** Thor has no Mimir endpoint, and the item sheet is the same on every planet that has one. */
const FALLBACK_PLANET: Planet = 'heimdall';

const csvSchema = z.object({ csv: z.string().min(1) }).nullish();

/**
 * The four item sheets in one request, by alias: Mimir serves them all the same way, and four
 * requests for sheets that are only useful together would be four chances to fail.
 */
const ITEM_SHEETS_QUERY =
  '{ equipment: sheet(sheetName: "EquipmentItemSheet") { csv } ' +
  'costume: sheet(sheetName: "CostumeItemSheet") { csv } ' +
  'material: sheet(sheetName: "MaterialItemSheet") { csv } ' +
  'consumable: sheet(sheetName: "ConsumableItemSheet") { csv } }';

const itemSheetsSchema = z.object({
  equipment: csvSchema,
  costume: csvSchema,
  material: csvSchema,
  consumable: csvSchema,
});

interface ItemSheets {
  readonly equipmentCsv: string;
  readonly costumeCsv: string;
  readonly materialCsv: string;
  readonly consumableCsv: string;
}

export class GameSheetSource implements SheetSource {
  readonly name = 'lib9c+mimir';

  constructor(
    private readonly collectionSheetUrl: string = LIB9C_COLLECTION_SHEET_URL,
    private readonly endpoints: GraphqlEndpoints = MIMIR_ENDPOINTS,
    private readonly enhancementSheetUrl: string = LIB9C_ENHANCEMENT_SHEET_URL,
    private readonly nodeEndpoints: GraphqlEndpoints = NODE_ENDPOINTS,
  ) {}

  async read(planet: Planet): Promise<Result<GameSheets, SheetError>> {
    // The chain's own copy, newer than both Mimir's and lib9c's; they are only asked without it.
    const chain = await readNodeSheets(
      this.nodeEndpoints,
      this.nodeEndpoints[planet] === undefined ? FALLBACK_PLANET : planet,
      NODE_SHEETS,
      'node',
    );
    if (chain.ok) {
      const sheet = (name: string): string => chain.value[name] as string;
      return ok({
        collectionCsv: sheet(COLLECTION_SHEET),
        equipmentCsv: sheet(EQUIPMENT_SHEET),
        enhancementCsv: sheet(ENHANCEMENT_SHEET),
        costumeCsv: sheet(COSTUME_SHEET),
        materialCsv: sheet(MATERIAL_SHEET),
        consumableCsv: sheet(CONSUMABLE_SHEET),
        onChain: true,
        source: this.name,
      });
    }

    const items = await this.readItemSheets(planet);
    if (!items.ok) return err(items.error);

    const [collection, enhancement] = await Promise.all([
      new HttpClient(this.collectionSheetUrl, null).requestText(''),
      new HttpClient(this.enhancementSheetUrl, null).requestText(''),
    ]);
    if (!collection.ok) return err(this.failure(collection.error));
    if (collection.value.trim() === '') return err(this.failed('the collection sheet was empty.'));
    return ok({
      collectionCsv: collection.value,
      ...items.value,
      // Not all-or-nothing: the costs only add upgradable offers and verdicts to the offers view.
      ...(enhancement.ok && enhancement.value.trim() !== ''
        ? { enhancementCsv: enhancement.value }
        : {}),
      onChain: false,
      source: this.name,
    });
  }

  private async readItemSheets(planet: Planet): Promise<Result<ItemSheets, SheetError>> {
    const endpoint = this.endpoints[planet] ?? this.endpoints[FALLBACK_PLANET];
    if (endpoint === undefined) return err(this.failed('there is no endpoint for the item sheet.'));

    const response = await postGraphql(endpoint, ITEM_SHEETS_QUERY);
    if (!response.ok) return err(this.failure(response.error));

    const parsed = itemSheetsSchema.safeParse(response.value.data ?? {});
    const sheets = parsed.success ? parsed.data : undefined;
    if (
      sheets?.equipment == null ||
      sheets.costume == null ||
      sheets.material == null ||
      sheets.consumable == null
    ) {
      return err(
        this.failed(response.value.errors[0]?.message ?? 'the item sheets did not come back.'),
      );
    }
    return ok({
      equipmentCsv: sheets.equipment.csv,
      costumeCsv: sheets.costume.csv,
      materialCsv: sheets.material.csv,
      consumableCsv: sheets.consumable.csv,
    });
  }

  private failed(message: string): SheetError {
    return { reason: 'FAILED', message: `${this.name}: ${message}` };
  }

  private failure(error: NetworkError): SheetError {
    return networkFailure(this.name, error);
  }
}
