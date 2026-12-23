import { PlusGlyph } from './plus';
import { RefreshGlyph } from './refresh';
import { SearchGlyph } from './search';
import { CheckGlyph } from './check';
import { TrophyGlyph } from './trophy';
import { GridGlyph } from './grid';
import { UpGlyph } from './up';
import { AlertGlyph } from './alert';
import { UsersGlyph } from './users';
import { BackGlyph } from './back';
import { ChevronGlyph } from './chevron';
import { PersonGlyph } from './person';
import { MinusGlyph } from './minus';
import { EditGlyph } from './edit';
import { ImageGlyph } from './image';
import { InfoGlyph } from './info';
import { RuneGlyph } from './rune';

/** Every glyph of the approved mockup, and `rune` (24 px box, stroked, never filled). */
export const glyphs = {
  plus: PlusGlyph,
  refresh: RefreshGlyph,
  search: SearchGlyph,
  check: CheckGlyph,
  trophy: TrophyGlyph,
  grid: GridGlyph,
  up: UpGlyph,
  alert: AlertGlyph,
  users: UsersGlyph,
  back: BackGlyph,
  chevron: ChevronGlyph,
  person: PersonGlyph,
  minus: MinusGlyph,
  edit: EditGlyph,
  image: ImageGlyph,
  info: InfoGlyph,
  rune: RuneGlyph,
} as const;

export type IconName = keyof typeof glyphs;
