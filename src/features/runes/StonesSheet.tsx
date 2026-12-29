/**
 * Buying stones of a rune (ADR-0057, ADR-0060): the lots on sale by price per stone, chosen for a
 * level or one by one, the total and what it leaves. Once they are there it leads to the
 * enhancement, which is a payment of its own with its own passphrase.
 */

import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { statFormatter, type StoneLot } from '@/core/common';
import { orderNcg, orderStones, overLimits, type StoneOrder } from '@/core/common/stoneBuying';
import { MAX_PRODUCTS } from '@/core/common/transaction';
import { useArenaData } from '@/core/data';
import { Icon, ThemedButton, ThemedText, layout, space, useTheme } from '@/core/design-system';
import type { ViewerAvatar } from '@/core/model';
import { formatNcg, formatUnitNcg } from '@/core/purchase';

import { LevelPicker } from './LevelPicker';
import { SpendSheet } from './SpendSheet';
import type { Settling } from './settling';
import { canChange } from './spendState';
import { reachWith, stoneTargets, suggestLots, type StoneShop } from './stoneChoice';
import { runesStrings as words } from './strings';
import { useBuyStones } from './useBuyStones';

export interface StonesSheetProps {
  avatar: ViewerAvatar;
  shop: StoneShop;
  onClose: () => void;
  /** Lots that are bought, sold or not what they seemed. */
  onGone: (productIds: readonly string[]) => void;
  settling: Settling;
  /** Goes on to the enhancement, once the stones have been read on the avatar. */
  onEnhance: (() => void) | null;
}

/** A stone can have over a thousand lots: the cheapest are shown, and more on request. */
const PAGE = 10;

export function StonesSheet({
  avatar,
  shop: opened,
  onClose,
  onGone,
  settling,
  onEnhance,
}: StonesSheetProps) {
  const { purchases } = useArenaData();
  const [gone, setGone] = useState<ReadonlySet<string>>(new Set());
  const shop = useMemo<StoneShop>(
    () => ({ ...opened, lots: opened.lots.filter((lot) => !gone.has(lot.productId)) }),
    [opened, gone],
  );
  const targets = useMemo(() => stoneTargets(shop), [shop]);
  const [index, setIndex] = useState(0);
  const [suggested, setSuggested] = useState(() => suggestLots(shop, targets[0]));
  const [chosen, setChosen] = useState(suggested.ids);
  const [shown, setShown] = useState(PAGE);

  const { rune, held } = shop;
  // The one order: what is read here is what is signed.
  const order = useMemo<StoneOrder>(
    () => ({
      runeId: rune.id,
      runeName: rune.name,
      ticker: rune.ticker,
      from: held.levels.get(rune.id) ?? 0,
      held: held.stones.get(rune.ticker) ?? 0,
      lots: shop.lots.filter((lot) => chosen.has(lot.productId)),
    }),
    [rune, held, shop, chosen],
  );
  const { lots } = order;
  const spend = useBuyStones(
    avatar,
    order,
    onGone,
    (ids) => {
      setGone((before) => new Set([...before, ...ids]));
      onGone(ids);
    },
    settling,
  );
  const open = canChange(spend.state);
  const full = lots.length >= MAX_PRODUCTS;
  // Also when a suggested lot turned out to be gone.
  const own = chosen !== suggested.ids || lots.length < suggested.ids.size;

  const aim = (next: number): void => {
    spend.reset();
    const suggestion = suggestLots(shop, targets[next]);
    setIndex(next);
    setSuggested(suggestion);
    setChosen(suggestion.ids);
  };
  const toggle = (id: string): void => {
    spend.reset();
    // From the lots still there: one that is gone must not take up a place.
    const next = new Set(lots.map((lot) => lot.productId));
    if (!next.delete(id) && next.size < MAX_PRODUCTS) next.add(id);
    setChosen(next);
  };

  const exact = statFormatter.exact;
  const ncg = orderNcg(lots);
  const total = formatNcg(ncg);
  const count = orderStones(lots);
  const reach = reachWith(shop, lots);
  // A lot chosen for a level can be far down the list, and stays in sight if it is then left out.
  const visible = shop.lots.filter(({ productId }, at) =>
    open ? at < shown || suggested.ids.has(productId) : chosen.has(productId),
  );
  const hidden = shop.lots.length - visible.length;
  const position = Math.min(index, targets.length - 1);
  const target = targets[position];
  const first = targets[0];
  const bought = spend.state.kind === 'settled' && spend.state.outcome.kind === 'confirmed';

  return (
    <SpendSheet
      id="stones"
      title={words.stonesTitle}
      closeA11y={words.stonesCloseA11y}
      name={rune.name}
      spend={spend}
      own={{ confirmed: (id) => words.stonesDone(exact(count), id), unknown: words.stonesUnknown }}
      cost={words.ncg(total)}
      labels={{
        dry: words.stonesTry,
        live: words.stonesReal(total),
        confirm: words.stonesConfirm(total),
      }}
      liveNote={words.stonesLiveNote}
      notYet={lots.length === 0 ? words.stonesChoose : ncg > held.ncg ? words.stonesOver : null}
      blocked={
        purchases === undefined || lots.length === 0
          ? null
          : overLimits(lots, purchases.getLimit(), purchases.getBatchLimit())
      }
      onClose={onClose}
      after={
        onEnhance === null || !bought ? null : (
          <ThemedButton
            label={words.stonesEnhance}
            variant="secondary"
            onPress={onEnhance}
            testID="stones-enhance"
          />
        )
      }
      below={
        <>
          <View testID="stones-lots">
            {visible.map((lot) => {
              const selected = chosen.has(lot.productId);
              return (
                <LotRow
                  key={lot.productId}
                  lot={lot}
                  selected={selected}
                  disabled={!open || (full && !selected)}
                  onPress={() => toggle(lot.productId)}
                />
              );
            })}
          </View>
          {!open || hidden === 0 ? null : (
            <View style={styles.more}>
              <ThemedButton
                label={words.stonesMore(hidden)}
                variant="quiet"
                onPress={() => setShown((now) => now + PAGE)}
                testID="stones-more-lots"
              />
            </View>
          )}
        </>
      }
    >
      {!open || target === undefined || first === undefined ? null : (
        <>
          <ThemedText variant="bodySmall" tone="muted">
            {words.stonesFor}
          </ThemedText>
          <LevelPicker
            id="stones"
            value={position + 1}
            max={targets.length}
            text={own ? words.stonesOwn : words.stonesLevel(target.level)}
            first={{ label: words.stonesLevel(first.level), selected: !own && position === 0 }}
            onChange={(value) => aim(value - 1)}
          />
        </>
      )}
      <ThemedText variant="bodyMedium" tone="strong" testID="stones-total">
        {lots.length === 0
          ? words.stonesNone
          : words.stonesTotal(exact(count), lots.length, total, formatUnitNcg(ncg, count))}
      </ThemedText>
      <ThemedText variant="bodySmall" tone="body" testID="stones-reach">
        {words.stonesReach(exact(reach.stones), reach.next, reach.enough, reach.payable)}
      </ThemedText>
      {ncg > held.ncg ? null : (
        <ThemedText variant="bodySmall" tone="muted" testID="stones-left">
          {words.spendLeft(words.ncg(formatNcg(held.ncg - ncg)))}
        </ThemedText>
      )}
      {own || suggested.later === 0 ? null : (
        <ThemedText variant="bodySmall" tone="muted" testID="stones-later">
          {words.stonesLater(suggested.later)}
        </ThemedText>
      )}
      {!open || !full ? null : (
        <ThemedText variant="bodySmall" tone="muted" testID="stones-full">
          {words.stonesFull(MAX_PRODUCTS)}
        </ThemedText>
      )}
    </SpendSheet>
  );
}

function LotRow({
  lot,
  selected,
  disabled,
  onPress,
}: {
  lot: StoneLot;
  selected: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  const { color } = useTheme();
  const what = words.stonesLot(statFormatter.exact(lot.quantity), formatNcg(lot.price));
  const each = words.stonesEach(formatUnitNcg(lot.price, lot.quantity));
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={`${what}, ${each}`}
      accessibilityState={{ checked: selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.lot,
        { borderBottomColor: color.divider },
        selected && { backgroundColor: color.accentWashFaint },
      ]}
      testID={`stones-lot-${lot.productId}`}
    >
      <View style={styles.check}>
        {selected ? <Icon name="check" tone="accent" size={CHECK} /> : null}
      </View>
      <View style={styles.says}>
        <ThemedText variant="bodySmall" tone={selected ? 'primary' : 'body'}>
          {what}
        </ThemedText>
        <ThemedText variant="numericSmall" tone={selected ? 'primary' : 'muted'}>
          {each}
        </ThemedText>
      </View>
    </Pressable>
  );
}

const CHECK = 18;

const styles = StyleSheet.create({
  lot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[8],
    minHeight: layout.minTouchTarget,
    paddingVertical: space[4],
    paddingHorizontal: space[10],
    borderBottomWidth: 1,
  },
  check: { width: CHECK },
  // Wraps, so at a large text size the price per stone goes under the lot.
  says: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    columnGap: space[12],
  },
  more: { flexDirection: 'row' },
});
