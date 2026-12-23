import { RunesScreen } from '@/features/runes';
import { SectionFrame } from '@/features/sectionTabs';

/** Runes route: the viewer's runes and what the next level of each takes (ADR-0054). */
export default function RunesRoute() {
  return (
    <SectionFrame current="runes">
      <RunesScreen />
    </SectionFrame>
  );
}
