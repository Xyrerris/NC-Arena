import { RosterScreen } from '@/features/roster';
import { SectionFrame } from '@/features/sectionTabs';

/**
 * Roster route.
 *
 * Thin on purpose (ARCHITECTURE.md §4): the route layer wires and navigates, the feature
 * renders. Everything the screen needs arrives through `ArenaDataProvider` in `_layout`. The
 * one thing composed here is the section bar (ADR-0044): it belongs to no section, and a
 * feature may not import another.
 */
export default function RosterRoute() {
  return (
    <SectionFrame current="arena">
      <RosterScreen />
    </SectionFrame>
  );
}
