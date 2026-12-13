# Change Log

## [v1.33.1](https://github.com/vscodevim/vim/tree/v1.33.1) (2026-11-30)

### Changed

- Faster startup, and the configuration no longer reloads when non-Vim settings change ([@J-Fields](https://github.com/J-Fields)).

### Fixed

- Fixed VS Code's cursor in Visual Line mode after `o` ([@J-Fields](https://github.com/J-Fields)).
- Fixed the cursor position after undoing `:s` ([@J-Fields](https://github.com/J-Fields)).
- Fixed `i` and `a` after a register, such as `"ai` ([@J-Fields](https://github.com/J-Fields)).
- Fixed `:bd {N} {M}` closing the wrong tabs ([@J-Fields](https://github.com/J-Fields)).
- Fixed the Neovim integration preferring the last `nvim` on `PATH` over the first ([@J-Fields](https://github.com/J-Fields)).
- Fixed several multi-cursor bugs ([@J-Fields](https://github.com/J-Fields)).
  - Typing emoji or multi-character text now inserts it at every cursor.
  - `r<CR>`, `r<Tab>`, and `<Tab>` in Replace mode insert one line break or tab per cursor.

## [v1.33.0](https://github.com/vscodevim/vim/tree/v1.33.0) (2026-11-29)

### Added

- Added `vim.tildeop`, which makes `~` behave as an operator (like `g~`) ([@benjaAguilar](https://github.com/benjaAguilar)).
- Added `:fo[ld]`, `:foldc[lose]`, `:foldo[pen]`, `:foldd[oopen]`, and `:folddoc[losed]` ([@xuhuafeifei](https://github.com/xuhuafeifei)).
- Added `vim.startInInsertModeSchemes` to automatically start in Insert mode for documents with the given URI schemes ([@astron8t-voyagerx](https://github.com/astron8t-voyagerx)).

### Changed

- VS Code 1.90 or newer is now required ([@J-Fields](https://github.com/J-Fields)).
- The Visual mode cursor now uses the same text color as VS Code's block cursor, so it stays readable with themes such as Red and Solarized Dark ([@J-Fields](https://github.com/J-Fields)).
- Typing in the command line is faster, and macros, remaps, and `.` run faster ([@J-Fields](https://github.com/J-Fields)).

### Fixed

- Fixed `a`, `r`, `s`, `~`, and `ga` on characters encoded as surrogate pairs, such as emoji ([@k1832](https://github.com/k1832)).
- Fixed `.` not repeating insertions consisting only of `<Tab>` ([@cdthompson](https://github.com/cdthompson)).
- Fixed `<C-o>` followed by `G`, `gg`, `H`, or `L` leaving text selected in Insert mode ([@imeerkhurram](https://github.com/imeerkhurram)).
- Fixed `:set tw=N` having no effect ([@sferencik](https://github.com/sferencik)).
- Fixed `:r[ead] {file}` with a relative path, which is now relative to the current file ([@FidelSch](https://github.com/FidelSch)).
- Fixed `:w` not triggering format on save when the document is not dirty ([@teslae1](https://github.com/teslae1)).
- Fixed `gf` when using WSL ([@teslae1](https://github.com/teslae1)).
- Fixed `vim.smartRelativeLine` showing relative line numbers after the extension is disabled ([@Melochaotic](https://github.com/Melochaotic)).
- Fixed `vim.statusBarColorControl` not coloring prominent status bar items ([@houfeng0923](https://github.com/houfeng0923)).
- Fixed the cursor position after Visual `C`, `R`, or `S` on a selection ending with a line break ([@J-Fields](https://github.com/J-Fields)).
- Fixed `dit` on empty tags with multiple cursors ([@J-Fields](https://github.com/J-Fields)).
- Fixed `gq`, line completion, and the Neovim integration in files with CRLF line endings ([@J-Fields](https://github.com/J-Fields)).
- Fixed registers sometimes not being saved between sessions ([@J-Fields](https://github.com/J-Fields)).
- Fixed `\O` in search patterns ([@J-Fields](https://github.com/J-Fields)).
- Fixed several bugs in expressions ([@J-Fields](https://github.com/J-Fields)).
  - Fixed parsing of `<=` and `>=`.
  - Fixed negative indexing, such as `[1, 2, 3][-1]`, and made out-of-range indices in slices and List and Blob functions behave as in Vim.
  - Comparisons now respect `ignorecase`, `#`, and `?` correctly, and compare values of different types as Vim does (e.g. `[1] == [1.0]` is false).
  - Blob literals now accept all hex digits.
  - `mode()` and `visualmode()` can be called without arguments, `tr()` requires three arguments, and `fullcommand()` works.
- Fixed quotes in strings inside Lists and Dictionaries not being escaped when displayed ([@bardrop](https://github.com/bardrop)).

## [v1.32.4](https://github.com/vscodevim/vim/tree/v1.32.4) (2025-12-14)

### Fixed

- Improved undo behavior after document is changed by an external process ([@J-Fields](https://github.com/J-Fields)).
- Fixed spurious `Already at oldest change` message ([@J-Fields](https://github.com/J-Fields)).

## [v1.32.3](https://github.com/vscodevim/vim/tree/v1.32.3) (2025-12-10)

### Fixed

- Fixed jump tracking when document is changed by an external process ([@J-Fields](https://github.com/J-Fields)).
- Fixed `<` and `>` marks after backward selection in Visual mode ([@paakmau](https://github.com/paakmau)).

## [v1.32.2](https://github.com/vscodevim/vim/tree/v1.32.2) (2025-11-30)

### Fixed

- Improved multi-cursor support ([@J-Fields](https://github.com/J-Fields)).
  - `j` and `k` no longer force cursors to same column.
  - Fix recording and executing macros with multi-cursor.
  - `u` no longer cancels multi-cursor.
  - Fixed several actions in VisualBlock mode.
  - Fixed several actions incorrectly being executed once per cursor.

- Fix several bugs in `:bd[elete]` ([@J-Fields](https://github.com/J-Fields)).
  - `bd!` suppresses unsaved changes warning.
  - `bd {bufname}` closes the specified buffer.
  - Fixed `bd {N}` with high index.
  - Better error handling.

- Fix cursor rendering when `cursorStylePerMode.visual` is set ([@jheroy](https://github.com/jheroy)).

- Fix an infinite loop ([@J-Fields](https://github.com/J-Fields)).

## [v1.32.1](https://github.com/vscodevim/vim/tree/v1.32.1) (2025-11-9)

### Fixed

- Fixed clipboard register, which was broken in `v1.32.0` ([@J-Fields](https://github.com/J-Fields)).

## [v1.32.0](https://github.com/vscodevim/vim/tree/v1.32.0) (2025-11-8)

### Added

- Improved expression support ([@J-Fields](https://github.com/J-Fields)).
- `:let` can now set registers and environment variables ([@J-Fields](https://github.com/J-Fields)).
- `:s[ubstitute]` can now replace instances with the value of an expression ([@J-Fields](https://github.com/J-Fields)).

### Fixed

- Fixed `:qa!` prompting about unsaved changes ([@hirokiokada77](https://github.com/hirokiokada77)).
- Fixed Ex commands being repeatable with `.` ([@coxxny](https://github.com/coxxny)).
- Fixed bug that would freeze editor if `.` was pressed twice after a non-repeatable action at startup ([@coxxny](https://github.com/coxxny)).
- Fixed some motions like `[{` when executed with a high count ([@brasswood](https://github.com/brasswood)).
- Fixed `j` and `k` with multiple cursors and `vim.foldfix` enabled ([@dandn9](https://github.com/dandn9)).
- Fixed `showTextDocument` being executed for non-preview tabs on `:w[rite]` ([@mccheesy](https://github.com/mccheesy)).
- Fixed various Ex command error messages ([@J-Fields](https://github.com/J-Fields)).

## [v1.31.0](https://github.com/vscodevim/vim/tree/v1.31.0) (2025-10-5)

### Added

- Added `:gr[ep]` and `:vim[grep]` ([@AzimovParviz](https://github.com/AzimovParviz)).
- Added `:c[hange]` ([@kiing-dom](https://github.com/kiing-dom)).
- Added better expression support ([@J-Fields](https://github.com/J-Fields)).
- Added unpacking, indexing, and slicing with `:let` ([@J-Fields](https://github.com/J-Fields)).
- Added `:unl[et]` ([@J-Fields](https://github.com/J-Fields)).

### Changed

- `:w` now disables preview for the saved editor, like VS Code's native `workbench.action.files.save` ([@mangas](https://github.com/mangas)).

### Fixed

- Fixed significant delay after confirming IME input ([@s-kai273](https://github.com/s-kai273)).
- Fixed `<Esc>` not closing quick diff ([@jacklee1792](https://github.com/jacklee1792)).
- Fixed `Vi{` incorrectly including the ending braces ([@Whiskas101](https://github.com/Whiskas101)).
- Fixed small delete register (`"-`) not being updated while recording a macro ([@J-Fields](https://github.com/J-Fields)).

## [v1.30.1](https://github.com/vscodevim/vim/tree/v1.30.1) (2025-05-28)

### Added

- Added a few character classes to Vim regexes ([@J-Fields](https://github.com/@J-Fields)).

### Fixed

- Fixed an issue where the cursor would jump away after some VS Code navigation commands ([@alythobani](https://github.com/@alythobani)).
- Fixed surround with tags containing non-word characters ([@robertmoura](https://github.com/@robertmoura)).
- Fixed a performance issue when typing `(` or similar in large files ([@J-Fields](https://github.com/@J-Fields)).

## [v1.30.0](https://github.com/vscodevim/vim/tree/v1.30.0) (2025-05-22)

### Added

- Added `:pw[d]` ([@zeevoffen](https://github.com/zeevoffen)).
- Added `:ma[rk]` ([@arunchaganty](https://github.com/arunchaganty)).

### Changed

- Enabled emulated Vim plugins in web extension ([@joshuali925](https://github.com/joshuali925)).
- `gf` now interprets relative paths as relative to current file. If that fails, it tries relative to workspace root ([@J-Fields](https://github.com/J-Fields)).

### Fixed

- Fixed Python function motions `[m`/`]m` with `async def` ([@nathan-gage](https://github.com/nathan-gage)).
- Fixed `o` in Visual mode when selection starts at line end ([@kajikentaro](https://github.com/kajikentaro)).
- Fixed `i(` when cursor is between two pairs of parentheses ([@prakhargupta-jan](https://github.com/prakhargupta-jan)).
- Fixed global marks jumping to the wrong position ([@NeedsSoySauce](https://github.com/NeedsSoySauce)).
- Fixed global marks messing up your position in the file you came from ([@J-Fields](https://github.com/J-Fields)).
- Fixed `gf` with paths containing `..` ([@ekinakkaya](https://github.com/ekinakkaya)).
- Fixed cursor position after `:ju[mps]` and `breakl[ist]` ([@J-Fields](https://github.com/J-Fields))
- Fixed jumps going to right file, but wrong line ([@J-Fields](https://github.com/J-Fields)).
- Fixed `:norm[al]` with a double quote (`"`) in the argument ([@s-kai273](https://github.com/s-kai273)).

## [v1.29.2](https://github.com/vscodevim/vim/tree/v1.29.2) (2025-05-16)

### Fixed

- Revert make tab and escape fix for native vscode keybindings ([@ulugbekna](https://github.com/ulugbekna)).
- Dismiss inline suggestion/NES on Escape without interfering with Vim modes ([@ulugbekna](https://github.com/ulugbekna)).

## [v1.29.1](https://github.com/vscodevim/vim/tree/v1.29.1) (2025-05-15)

### Fixed

- fix(keybindings): make tab and escape play nicer with native vscode keybindings ([@ulugbekna](https://github.com/ulugbekna)).

## [v1.29.0](https://github.com/vscodevim/vim/tree/v1.29.0) (2024-12-04)

### Added

- Support `langmap` ([@Opisek](https://github.com/Opisek)).
- Partial support for expressions, `:let`, and `:ec[ho]` ([@J-Fields](https://github.com/J-Fields)).

## [v1.28.1](https://github.com/vscodevim/vim/tree/v1.28.1) (2024-09-07)

### Fixed

- Fixed `h` with unicode surrogate pairs ([@semicube](https://github.com/semicube)).

## [v1.28.0](https://github.com/vscodevim/vim/tree/v1.28.0) (2024-08-25)

### Added

- Support `:norm[al]` ([@s-kai273](https://github.com/s-kai273)).
- Status item click mapped to `toggleVim` command ([@JoeyShapiro](https://github.com/JoeyShapiro)).
- Set `vim.command` in `VSCodeContext` on key press ([@raineorshine](https://github.com/raineorshine)).
- Support `:b[uffer] {bufname}` ([@ccassise](https://github.com/ccassise)).
- Support `<Del>` in Replace mode ([@s-kai273](https://github.com/s-kai273)).

### Changed

- `:on[ly]` joins groups but does not close editors ([@kopiczko](https://github.com/kopiczko)).

### Fixed

- Fixed split pane (`<C-w>v` and `<C-w>s`) on VS Code 1.90 ([@HenryTSZ](https://github.com/HenryTSZ)).
- Fixed `:tabe[dit]` with relative path ([@iblislin](https://github.com/iblislin)).
- Fixed `easymotionDimColor` ([@HenryTSZ](https://github.com/HenryTSZ)).
- Fixed escaping multiple forward slashes in `visualstar` search ([@zaneduffield](https://github.com/zaneduffield)).
- Fixed `.` with numbered registers ([@SirTomme](https://github.com/SirTomme)).
- Fixed `H` and `L` not respecting `scrolloff` ([@rpuhalovich](https://github.com/rpuhalovich)).
- Fixed surround with HTML tag attributes ([@Nestastnikos](https://github.com/Nestastnikos)).
- Fixed deleting unicode surrogate pairs ([@semicube](https://github.com/semicube)).
- Fixed repeating Ex commands with `<Leader>` in them ([@HenryTSZ](https://github.com/HenryTSZ)).

## [v1.27.3](https://github.com/vscodevim/vim/tree/v1.27.3) (2024-05-20)

### Added

- Custom digraphs can be added via `:dig[raphs]` ([@J-Fields](https://github.com/J-Fields)).
- `:Ex[plore]` is mapped to `workbench.view.explorer` ([@JaiminBrahmbhatt](https://github.com/JaiminBrahmbhatt)).

### Changed

- When used with a count, `<C-d>` and `<C-u>` set the `scroll` option to the count ([@ontanj](https://github.com/ontanj)).

### Fixed

- Fix `:s[ubstitute]` with the `n` flag moving cursor ([@J-Fields](https://github.com/J-Fields)).
- Fix special marks displaying in gutter ([@shinohara-rin](https://github.com/shinohara-rin)).
- Fix several edge cases of `<C-o>` ([@harunou](https://github.com/harunou)).
- Fix incorrect digraph mappings ([@mlbykn](https://github.com/mlbykn)).
- Fix `gv` after visual selection with mouse or command ([@zyd2001](https://github.com/zyd2001)).
- Fix `gv` being unaffected by `m<` and `m>` ([@J-Fields](https://github.com/J-Fields)).

## [v1.27.2](https://github.com/vscodevim/vim/tree/v1.27.2) (2023-12-22)

### Added

- Map `:ls` to `workbench.action.quickOpenLeastRecentlyUsedEditorInGroup` ([@riyuejiuzhao](https://github.com/riyuejiuzhao)).

### Fixed

- Fix scrolling when `editor.smoothScrolling` is enabled ([@zhuowei](https://github.com/zhuowei)).
- Fix cursor movement when `vim.foldfix` is enabled ([@HenryTSZ](https://github.com/HenryTSZ)).
- Fix `editor.action.smartSelection.expand` command in VisualLine mode ([@rogeryk](https://github.com/rogeryk)).

## [v1.27.1](https://github.com/vscodevim/vim/tree/v1.27.1) (2023-11-22)

### Fixed

- Fix `:sp[lit]` and `:vs[plit]` with no file name ([@bcho](https://github.com/bcho)).

## [v1.27.0](https://github.com/vscodevim/vim/tree/v1.27.0) (2023-11-17)

### Added

- Allow `:sp[lit]` and `:vs[plit]` to open non-existing files ([@JLMSC](https://github.com/JLMSC)).
- Support changing case via `:s[ubstitute]` with `\L`, `\U`, `\E`, `\u`, and `\l` ([@J-Fields](https://github.com/J-Fields)).
- Add border to search and `:s[ubstitute]` decorations, based on the `editor.findMatchBorder` and `editor.findMatchHighlightBorder` ThemeColors ([@bryclee](https://github.com/bryclee)).

### Fixed

- Make `gf` interpret non-absolute paths as relative to project root ([@Foo-x](https://github.com/Foo-x)).
- Fix `gf` with a line number after the path ([@Foo-x](https://github.com/Foo-x)).
- Fix status bar color in VisualLine mode ([@chandradeepdey](https://github.com/chandradeepdey)).

## [v1.26.2](https://github.com/vscodevim/vim/tree/v1.26.2) (2023-10-21)

### Fixed

- Fixed illegible text with certain color schemes when `vim.statusBarColorControl` is enabled ([@chandradeepdey](https://github.com/chandradeepdey)).

### Changed

- Changed extension's `activationEvents` to include `onStartupFinished` rather than `*`, which may improve startup performance ([@whitphx](https://github.com/whitphx)).

## [v1.26.1](https://github.com/vscodevim/vim/tree/v1.26.1) (2023-10-09)

### Fixed

- Fixed several Insert mode bugs caused by a regression in `v1.26.0` ([@nullbus](https://github.com/nullbus)).
- Fixed dot repeat (`.`) after `:reg[isters]` ([@dannoe](https://github.com/dannoe)).
- Fixed overlapping text in Quick Pick caused by `:reg[isters]` ([@dannoe](https://github.com/dannoe)).
- Fixed some uses of `vim.remap` ([@jdanbrown](https://github.com/jdanbrown)).

## [v1.26.0](https://github.com/vscodevim/vim/tree/v1.26.0) (2023-09-09)

### Added

- Implemented `:m[ove]` ([@zhanyi22333](https://github.com/zhanyi22333)).
- Implemented `:red[o]` ([@hamza-tam](https://github.com/hamza-tam)).
- Implemented `:pu[t] =` ([@elazarcoh](https://github.com/elazarcoh)).

### Fixed

- Fixed misbehavior when selecting from bottom to top with shift+click ([@lqqyt2423](https://github.com/lqqyt2423)).
- Fixed `@@` when used in a different editor ([@J-Fields](https://github.com/J-Fields)).
- Fixed race condition in the `c` operator and a few other actions when `vim.autoSwitchInputMethod` is enabled ([@listenerri](https://github.com/listenerri)).
- Fixed `when` clause for provided `<C-p>` key bind to enable it being remapped ([@grosssoftware](https://github.com/grosssoftware)).
- Fixed `:sp[lit] [file]` ([@fernando-gap](https://github.com/fernando-gap)).
- Fixed `<Tab>` key bind which was blocking menu navigation in VS Code's find dialog ([@devrelm](https://github.com/devrelm)).
- Fixed VSCode's auto-surround functionality in Insert mode ([@Elliot-Roberts](https://github.com/Elliot-Roberts)).
- Fixed `<C-d>` and `<C-u>` not respecting `[count]` ([@rpuhalovich](https://github.com/rpuhalovich)).

## [v1.25.2](https://github.com/vscodevim/vim/tree/v1.25.2) (2023-03-01)

### Added

- Support for `:w <FILENAME>` ([@JLMSC](https://github.com/JLMSC)).

### Changed

- Reduced extension bundle size by removing source maps ([@kidonng](https://github.com/kidonng)).
- Replaced "Report bug" popup on exceptions with an error log message ([@J-Fields](https://github.com/J-Fields)).

### Fixed

- Fixed remaps which pass multiple positional arguments to a command ([@elmar-peise](https://github.com/elmar-peise)).
- Fixed cursor position after certain surround actions ([@J-Fields](https://github.com/J-Fields)).

## [v1.25.0](https://github.com/vscodevim/vim/tree/v1.25.0) (2023-02-28)

### Added

- Support for `:cw[indow]`, `:lw[indow]`, and related commands ([@mogelbrod](https://github.com/mogelbrod)).

### Changed

- Logging is now done to a `LogOutputChannel`. It can be accessed in the `Output` panel and configured using `workbench.action.setLogLevel` ([@J-Fields](https://github.com/J-Fields)).
- Scope for settings under `vim.autoSwitchInputMethod.*` is now `machine` ([@Quanuanc](https://github.com/Quanuanc)).

### Fixed

- Fixed undo/redo after recent VS Code update ([@J-Fields](https://github.com/J-Fields)).
- Fixed `.` after exiting Visual mode or command line with `<Esc>` ([@wgr45097](https://github.com/wgr45097)).
- Fixed ex command line ranges with no explicit start, such as `,5` ([@lazygyu](https://github.com/lazygyu)).

## [v1.24.3](https://github.com/vscodevim/vim/tree/v1.24.3) (2022-11-06)

### Added

- Text registers can now be executed as macros with `@` ([@elazarcoh](https://github.com/elazarcoh)).

### Fixed

- Fixed some ex commands when repeated with `@:` ([@J-Fields](https://github.com/J-Fields)).
- Fixed cursor position after `gp` or `gP` in VisualBlock mode ([@burnsdy](https://github.com/burnsdy)).
- Fixed edge case of `i{` and `a{` ([@elazarcoh](https://github.com/elazarcoh)).

## [v1.24.2](https://github.com/vscodevim/vim/tree/v1.24.2) (2022-10-29)

### Added

- Support for the `'scrolloff'` option, which is mapped to VS Code's `editor.cursorSurroundingLines` setting ([@LinHeLurking](https://github.com/LinHeLurking)).

### Fixed

- Fixed indent (`>`) and outdent (`<`) in VisualBlock mode ([@burnsdy](https://github.com/burnsdy)).
- Fixed `cW` when the cursor is on the last character of a word ([@wgr45097](https://github.com/wgr45097)).
- Fixed indent textobjects (`ii`, `ai`, and `aI`) in VisualLine mode ([@mogelbrod](https://github.com/mogelbrod)).

## [v1.24.1](https://github.com/vscodevim/vim/tree/v1.24.1) (2022-09-26)

### Fixed

- Fixed `gt` and `gT` ([@J-Fields](https://github.com/J-Fields)).

## [v1.24.0](https://github.com/vscodevim/vim/tree/v1.24.0) (2022-09-26)

### Added

- Support for `zf`/`zd` commands, which fold/unfold arbitrary ranges ([@elazarcoh](https://github.com/elazarcoh)).
- Support for surrounding with function call ([@riccardofano](https://github.com/riccardofano)).
- Support for `:sor[t] n`, which sorts lines numerically, rather than lexicographically ([@jan25](https://github.com/jan25)).

### Changed

- `P` in Visual modes no longer overwrites the default register with the selection's contents ([@J-Fields](https://github.com/J-Fields)).
- Yanking block-wise now pads shorter lines with spaces ([@burnsdy](https://github.com/burnsdy)).
- `<C-]>` now goes to definition, not declaration ([@J-Fields](https://github.com/J-Fields)).
- `:tabn[ext] {N}` now goes to the Nth tab, not N tabs forward [@elazarcoh](https://github.com/elazarcoh).

### Fixed

- Fixed insertion of surrogate pairs, like emoji 🙂 ([@garzj](https://github.com/garzj)).
- Fixed `<BS>` and `<Del>` when cursor is at start of command line ([@J-Fields](https://github.com/J-Fields)).

## [v1.23.2](https://github.com/vscodevim/vim/tree/v1.23.2) (2022-08-01)

### Fixed

- Fix the jump list ([@pitkali](https://github.com/pitkali)).
- Make increment/decrement (`<C-a>` and `<C-x>`) preserve case of hex numbers ([@smallkirby](https://github.com/smallkirby)).
- Fix search highlights on inactive but visible editors ([@J-Fields](https://github.com/J-Fields)).

## [v1.23.1](https://github.com/vscodevim/vim/tree/v1.23.1) (2022-06-28)

### Fixed

- Fold commands such as `zo` and `zc` no longer throw error ([@J-Fields](https://github.com/J-Fields)).
- Fix regression in VisualBlock `c` ([@J-Fields](https://github.com/J-Fields)).

## [v1.23.0](https://github.com/vscodevim/vim/tree/v1.23.0) (2022-06-27)

### Added

- Partial implementation of the [targets.vim](https://github.com/wellle/targets.vim#quote-text-objects) plugin ([@elazarcoh](https://github.com/elazarcoh)).
  - See the configuration available under `vim.targets`.
- Support for `:breaka[dd]`, `:breakd[el]`, and `:breakl[ist]` ([@elazarcoh](https://github.com/elazarcoh)).
- Support for `:ret[ab]` ([@ivanmaeder](https://github.com/ivanmaeder)).
- Support for `:<` and `:>` ([@J-Fields](https://github.com/J-Fields)).
- In the replacement string of `:s[ubstitute]`, `~` stands for previous replace string ([@J-Fields](https://github.com/J-Fields)).

### Changed

- Searches now abort after ~1 second, rather than after finding 1000 matches ([@elazarcoh](https://github.com/elazarcoh)).
- In the replacement string of `:s[ubstitute]`, `&` (rather than `\&`) stands for entire matched text ([@J-Fields](https://github.com/J-Fields)).
- The `vim.textwidth` configuration option can now be set per-language ([@BlakeWilliams](https://github.com/BlakeWilliams)).

### Fixed

- Allow space in ex command file names if preceded by a backslash ([@J-Fields](https://github.com/J-Fields)).
- Fix Replace mode with multiple cursors ([@J-Fields](https://github.com/J-Fields)).
- Fix `<C-e>` and `<C-y>` (scroll view) with multiple cursors ([@J-Fields](https://github.com/J-Fields)).
- Fix `<C-^>` (go to alternate file) ([@J-Fields](https://github.com/J-Fields)).
- Fix the `CamelCaseMotion` plugin ([@rcywongaa](https://github.com/rcywongaa))
- Fix behavior around surrogate pairs ([@smallkirby](https://github.com/smallkirby)).
- Fix `:delm[arks]` ([@chewcw](https://github.com/chewcw)).
- Fix `<C-d>` in Insert mode when tabs are used ([@J-Fields](https://github.com/J-Fields)).
- Fix `c` in VisualBlock mode when block extends over short lines ([@J-Fields](https://github.com/J-Fields)).
- Make `c`, `s`, and `D` in VisualBlock mode copy to register ([@monjara](https://github.com/monjara)).
- Fix several edge cases of `gv` ([@J-Fields](https://github.com/J-Fields)).
- Fix `p` in Visual modes with multiple cursors ([@joel1st](https://github.com/joel1st)).
- Improve search performance ([@J-Fields](https://github.com/J-Fields)).

### Removed

- Remove the following deprecated and unused configuration ([@J-Fields](https://github.com/J-Fields)):
  - `vim.easymotionMarkerForegroundColorTwoChar`
  - `vim.easymotionMarkerWidthPerChar`
  - `vim.easymotionMarkerFontFamily`
  - `vim.easymotionMarkerFontSize`
  - `vim.easymotionMarkerMargin`

## **_For versions older than 1.23.0, please see [CHANGELOG.OLD.md](CHANGELOG.OLD.md)_**
