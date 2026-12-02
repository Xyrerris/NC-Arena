import { ViewerScreen } from '@/features/playerForm';

/**
 * The viewer's own player (ADR-0022): the form, or "who are you" while nobody is chosen.
 *
 * The device's settings are on `/you` and its pages.
 *
 * `/me` is a static segment at the root, so it cannot collide with `/player/[id]`: the two
 * live in different directories, and nothing here is a player id.
 */
export default function ViewerRoute() {
  return <ViewerScreen />;
}
