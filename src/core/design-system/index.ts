/**
 * Design system — tokens and shared components.
 *
 * This is also the only module allowed to contain `Platform.select`, so that keeping the
 * app iOS-capable (ARCHITECTURE.md §9.6) never leaks platform forks into feature code, and
 * the only module allowed to write a raw hex colour or a raw spacing number — enforced by
 * `no-restricted-syntax` in eslint.config.js.
 */

export { ArenaButton, type ArenaButtonProps, type ArenaButtonVariant } from './ArenaButton';
export { ArenaText, type ArenaTextProps, type Tone } from './ArenaText';
export { CompareBar, type CompareBarProps } from './CompareBar';
export { ProgressBar, type ProgressBarProps } from './ProgressBar';
export { FormField, type FormFieldProps } from './FormField';
export { RecordBadge, type RecordBadgeProps } from './RecordBadge';
export { ScreenScaffold, screenGutter, type ScreenScaffoldProps } from './ScreenScaffold';
export { SearchField, type SearchFieldProps } from './SearchField';
export { SegmentedTabs, type SegmentedTab, type SegmentedTabsProps } from './SegmentedTabs';
export { SortChip, type SortChipProps } from './SortChip';
export { StatRow, type StatRowProps } from './StatRow';
export { ViewerCard, type ViewerCardProps } from './ViewerCard';

export { AppBar, type AppBarAction, type AppBarProps } from './AppBar';
export { BottomBar, type BottomBarItem, type BottomBarProps } from './BottomBar';
export { Dialog, type DialogAction, type DialogProps } from './Dialog';
export { FilterChip, type FilterChipProps } from './FilterChip';
export { RecordText, type RecordTextProps } from './RecordText';
export { SearchInput, type SearchInputProps } from './SearchInput';
export { SelectedBlock } from './SelectedBlock';
export { Meter, type MeterProps } from './Meter';
export { Notice, type NoticeProps } from './Notice';
export { SelectToggle, type SelectToggleProps } from './SelectToggle';
export { SelectableRow, type SelectableRowProps } from './SelectableRow';
export { SelectionBar, type SelectionBarAction, type SelectionBarProps } from './SelectionBar';
export { PageSection, type PageSectionProps } from './PageSection';
export { StatusLine, type StatusLineProps } from './StatusLine';
export { ThemedField, type ThemedFieldProps } from './ThemedField';
export { UnderlineTabs, type UnderlineTab, type UnderlineTabsProps } from './UnderlineTabs';
export { HERO_MAX_SCALE, STACK_FONT_SCALE } from './fontScaleRules';
export { PushedPage, PushedScreen, PushedScroll } from './PushedScreen';
export { PinnedBar } from './PinnedBar';
export { NavRow, type NavRowProps } from './NavRow';
export { StatLine, type StatLineProps } from './StatLine';
export { CompareLine, type CompareLineProps } from './CompareLine';
export { CountStepper, type CountStep, type CountStepperProps } from './CountStepper';
export { Icon, type IconProps } from './Icon';
export { IconButton, type IconButtonProps } from './IconButton';
export { type IconName } from './icons';
export { InsetGroup, type InsetGroupProps } from './InsetGroup';
export { ListRow, type ListRowProps } from './ListRow';
export { Sheet, SheetActions, SheetFooter, type SheetProps } from './Sheet';
export {
  EmptyState,
  ErrorState,
  LoadingState,
  type EmptyStateProps,
  type ErrorStateProps,
  type LoadingStateProps,
  type StateAction,
} from './StateViews';
export { ThemedButton, type ThemedButtonProps, type ThemedButtonVariant } from './ThemedButton';
export { ThemedText, type ThemedTextProps } from './ThemedText';
export { type ThemeTone } from './themeTone';
export { Toast, type ToastProps } from './Toast';

export { color, layout, radius, space, type Radius, type Space } from './tokens';
export {
  colorSchemes,
  darkScheme,
  lightScheme,
  resolveScheme,
  type ColorScheme,
  type SchemeName,
} from './themes';
export { useTheme, type Theme } from './useTheme';
export { FONTS_BUNDLED, FONT_ASSETS } from './fontAssets';
export {
  REQUIRED_FONT_ASSETS,
  fontAssetName,
  fontFamily,
  lineHeightFor,
  typeScale,
  type TypeRole,
  type TypeStyle,
} from './typography';
export { useArenaFonts, type ArenaFontsState } from './useArenaFonts';
