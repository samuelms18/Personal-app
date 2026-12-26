# 5. Design system

**Direction:** calm and exact, like a well-kept ledger. Neutral surfaces, one blue accent, large figures, very little decoration. Colour means something or is absent. Blue is chosen for trust; green, amber and red are reserved for status.

Your design notes suggest minimalism plus one accent trend. The one used here is **large typography**, for the figure that matters on each screen. Translucency is limited to system bars.

## 5.1 Tokens

Three tiers: `core` (raw values) → `alias` (meaning) → `component`. Screens use alias and component tokens only. Names follow `category-property-surface-variant-state`, for example `color-background-button-primary-hover`. One source in `packages/tokens` generates the Tailwind and React Native themes.

### Colour

| Alias | Light | Dark | Use |
|---|---|---|---|
| `background-canvas` | `#F5F5F2` | `#0E1013` | Page |
| `background-surface` | `#FFFFFF` | `#181B20` | Cards, lists, sheets |
| `background-sunken` | `#ECECE7` | `#22262D` | Inputs, wells |
| `text-primary` | `#17191C` | `#F1F2F4` | Main text |
| `text-secondary` | `#565B63` | `#B0B5BE` | Supporting text |
| `text-tertiary` | `#636871` | `#9399A3` | Hints, timestamps |
| `accent` | `#2456C4` | `#8FB2FF` | Actions, selection |
| `text-on-accent` | `#FFFFFF` | `#0D1A38` | On accent fills |
| `accent-soft` | `#E6EDFB` | `#1C2A4A` | Selected rows |
| `positive` | `#1B7348` | `#66CB95` | Income, on track |
| `warning` | `#8F5300` | `#EDB258` | Due soon |
| `negative` | `#B3322B` | `#FF8F87` | Overdue, errors, destructive |
| `border-control` | `#83878F` | `#727883` | Input outlines |

All text colours reach at least 4.5:1 on canvas, surface and sunken backgrounds in both themes, and control borders reach 3:1 (calculated, WCAG 2.x formula).

- Ordinary expenses use primary text, not red. Spending money is not an error.
- Status always has an icon or word as well as colour. Amounts always carry a sign or label.
- Chart colours are a separate palette, to be validated for colour-blindness in Milestone 3.

### Type

iOS uses SF Pro through the system font. The web uses the system font on Apple devices and self-hosted Inter elsewhere, because SF Pro may not be served as a web font. Amounts use tabular figures so columns align.

| Token | iOS (default size) | Web | Use |
|---|---|---|---|
| `display` | 40/46 semibold | 48/54 | The one key figure |
| `title-1` | 28/34 bold | 30/38 | Screen title |
| `title-2` | 22/28 semibold | 22/30 | Section |
| `headline` | 17/22 semibold | 16/24 | Row title, button |
| `body` | 17/22 regular | 16/24 | Text |
| `callout` | 15/20 | 14/20 | Supporting text |
| `caption` | 13/18 | 12/16 | Metadata |

iOS follows Dynamic Type through the accessibility sizes. Rows stack instead of truncating amounts.

### Space, shape, depth, motion

| Group | Values |
|---|---|
| Space | 4, 8, 12, 16, 24, 32, 48, 64 (8-point base; 4 and 12 inside components) |
| Radius | 8 control, 12 card, 20 sheet, full for chips; continuous corners on iOS |
| Depth | Light: hairline border, shadow only on floating items. Dark: lighter surface, no shadow |
| Motion | 120 ms feedback, 220 ms change, 320 ms sheet; system spring on iOS. Reduced Motion replaces movement with a fade |
| Touch target | 44 × 44 pt on iOS and touch web; 32 px minimum with a pointer |
| Icons | SF Symbols on iOS; one matching outline set on web |

## 5.2 Layout

| Width | Columns, margin, gutter | Structure |
|---|---|---|
| 375–479 | 4, 16, 16 | One column, tab bar |
| 480–767 | 4, 24, 16 | One column, tab bar |
| 768–1024 | 8, 32, 20 | Icon sidebar, list and detail |
| 1025–1280 | 12, 32, 24 | Full sidebar, list and detail |
| 1281 and up | 12, 32, 32, content max 1440 | Sidebar, list, detail, optional panel |

Test sizes: 375×812, 393×852, 440×956, 820×1180, 1366×768 and 1920×1080. Also at 200% zoom on web, down to 320 px wide.

## 5.3 Components

| Group | Components |
|---|---|
| Actions | Button (primary, secondary, plain, destructive), icon button, menu, swipe action |
| Input | Text, **amount**, date and time, picker, segmented control, switch, tag input, **repeat rule**, **visibility chip** |
| Display | **Record row**, **money text**, card, stat, progress bar, badge, avatar, timeline, attachment tile |
| Structure | Tab bar, sidebar, header, sheet, dialog, split view, filter bar |
| Feedback | Toast with Undo, banner, skeleton, empty state, **sync marker**, **conflict view** |
| Charts | Bar, line, stacked bar, allocation bar; each with a text summary and table view |

The bold ones are specific to this product and get designed first. Every component is documented with default, hover, pressed, focus, disabled, loading and error states in both themes.

**Money text** is one component on each platform. It handles Indian grouping (₹12,34,567.00), sign, currency, the hide-amounts setting and the screen-reader label.

## 5.4 Platform differences

| | iOS | Web |
|---|---|---|
| Create and edit | Sheet, swipe to dismiss, unsaved check | Dialog or side panel, `Esc` to close |
| Row actions | Swipe and long-press | Hover buttons and right-click, all reachable by keyboard |
| Tables | Lists with drill-down | Real tables from 1025 px |
| Refresh | Pull | Automatic, plus button |
| Focus | VoiceOver order | Visible 2 px ring with 2 px offset |

## 5.5 Checks before a screen ships

Grayscale test, contrast test, largest text size, VoiceOver or keyboard-only pass, both themes, offline, empty, and a long-content test (long names, ₹99,99,99,999). For Home and Quick Add, also a five-second test with two family members.
