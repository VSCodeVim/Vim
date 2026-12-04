import * as _ from 'lodash';
import { escapeRegExp } from 'lodash';
import { Position, Selection } from 'vscode';
import { SearchCommandLine } from '../../cmd_line/commandLine';
import { Cursor } from '../../common/motion/cursor';
import { sorted } from '../../common/motion/position';
import { configuration } from '../../configuration/configuration';
import { VimError } from '../../error';
import { Mode, isVisualMode } from '../../mode/mode';
import { Register } from '../../register/register';
import { globalState } from '../../state/globalState';
import { SearchState } from '../../state/searchState';
import { VimState } from '../../state/vimState';
import { StatusBar } from '../../statusBar';
import { TextEditor } from '../../textEditor';
import { TextObject } from '../../textobject/textobject';
import { reportSearch } from '../../util/statusBarTextUtils';
import { SearchDirection } from '../../vimscript/pattern';
import { BaseCommand, RegisterAction } from '../base';
import { IMovement, failedMovement } from '../baseMotion';

/**
 * Search for the word under the cursor; used by [g]* and [g]#
 */
async function searchCurrentWord(
  vimState: VimState,
  direction: SearchDirection,
  isExact: boolean,
  count: number,
): Promise<void> {
  let currentWord = TextEditor.getWord(vimState.document, vimState.cursor.stop);

  if (currentWord) {
    if (/\W/.test(currentWord[0]) || /\W/.test(currentWord[currentWord.length - 1])) {
      // TODO: this kind of sucks. JS regex does not consider the boundary between a special
      // character and whitespace to be a "word boundary", so we can't easily do an exact search.
      isExact = false;
    }

    if (isExact) {
      currentWord = _.escapeRegExp(currentWord);
    }
    // If the search is going left then use `getWordLeft()` on position to start
    // at the beginning of the word. This ensures that any matches happen
    // outside of the currently selected word.
    const searchStartCursorPosition =
      direction === SearchDirection.Backward
        ? vimState.cursor.stop.prevWordStart(vimState.document, { inclusive: true })
        : vimState.cursor.stop;

    await createSearchStateAndMoveToMatch({
      needle: currentWord,
      vimState,
      direction,
      isExact,
      searchStartCursorPosition,
      count,
    });
  } else {
    StatusBar.displayError(vimState, VimError.NoStringUnderCursor());
  }
}

/**
 * Search for the word under the cursor; used by [g]* and [g]# in visual mode when `visualstar` is enabled
 */
async function searchCurrentSelection(
  vimState: VimState,
  direction: SearchDirection,
  count: number,
) {
  const currentSelection = vimState.document.getText(vimState.editor.selection);

  // Go back to Normal mode, otherwise the selection grows to the next match.
  await vimState.setCurrentMode(Mode.Normal);

  const [start, end] = sorted(vimState.cursorStartPosition, vimState.cursorStopPosition);

  // Ensure that any matches happen outside of the currently selected word.
  const searchStartCursorPosition =
    direction === SearchDirection.Backward ? start.getLeft() : end.getRight();

  await createSearchStateAndMoveToMatch({
    needle: currentSelection,
    vimState,
    direction,
    isExact: false,
    searchStartCursorPosition,
    count,
  });
}

/**
 * Used by [g]* and [g]#
 */
async function createSearchStateAndMoveToMatch(args: {
  needle: string;
  vimState: VimState;
  direction: SearchDirection;
  isExact: boolean;
  searchStartCursorPosition: Position;
  /**
   * Move to the count'th match. Without `wrapscan`, the cursor stays put if that's past the end
   * of the file, though `searchCurrentSelection` has already left Visual mode.
   */
  count: number;
}): Promise<void> {
  const { needle, vimState, isExact } = args;

  if (needle.length === 0) {
    return;
  }

  const escapedNeedle = escapeRegExp(needle).replaceAll('/', '\\/');
  const searchString = isExact ? `\\<${escapedNeedle}\\>` : escapedNeedle;

  // Start a search for the given term.
  globalState.searchState = new SearchState(args.direction, vimState.cursor.stop, searchString, {
    ignoreSmartcase: true,
  });
  Register.setReadonlyRegister('/', globalState.searchState.searchString);
  void SearchCommandLine.addSearchStateToHistory(globalState.searchState);

  // Turn one of the highlighting flags back on (turned off with :nohl)
  globalState.hl = true;

  const nextMatch = globalState.searchState.getNextSearchMatchPosition(
    vimState,
    args.searchStartCursorPosition,
    SearchDirection.Forward,
    args.count - 1,
  );
  if (nextMatch) {
    vimState.cursorStopPosition = nextMatch.pos;

    reportSearch(
      nextMatch.index,
      globalState.searchState.getMatchRanges(vimState).length,
      vimState,
    );
  } else {
    StatusBar.displayError(
      vimState,
      args.direction === SearchDirection.Forward
        ? VimError.SearchHitBottom(globalState.searchState.searchString)
        : VimError.SearchHitTop(globalState.searchState.searchString),
    );
  }
}

abstract class SearchCurrentWordCommand extends BaseCommand {
  modes = [Mode.Normal, Mode.Visual, Mode.VisualLine];
  override actionType = 'motion' as const;
  override isJump = true;

  protected abstract readonly direction: SearchDirection;
  /** Match whole words only (`*` and `#`, not `g*` and `g#`); also enables `visualstar` */
  protected abstract readonly isExact: boolean;

  public override async exec(vimState: VimState): Promise<void> {
    // A count searches once for the count'th match, so the text to search for comes from where
    // the cursor started, not from where an intermediate match would land
    const count = vimState.recordedState.count || 1;
    if (this.isExact && isVisualMode(vimState.currentMode) && configuration.visualstar) {
      await searchCurrentSelection(vimState, this.direction, count);
    } else {
      await searchCurrentWord(vimState, this.direction, this.isExact, count);
    }
  }
}

@RegisterAction
class SearchCurrentWordExactForward extends SearchCurrentWordCommand {
  keys = ['*'];
  protected readonly direction = SearchDirection.Forward;
  protected readonly isExact = true;
}

@RegisterAction
class SearchCurrentWordForward extends SearchCurrentWordCommand {
  keys = ['g', '*'];
  protected readonly direction = SearchDirection.Forward;
  protected readonly isExact = false;
}

@RegisterAction
class SearchCurrentWordExactBackward extends SearchCurrentWordCommand {
  keys = ['#'];
  protected readonly direction = SearchDirection.Backward;
  protected readonly isExact = true;
}

@RegisterAction
class SearchCurrentWordBackward extends SearchCurrentWordCommand {
  keys = ['g', '#'];
  protected readonly direction = SearchDirection.Backward;
  protected readonly isExact = false;
}

@RegisterAction
class SearchForwards extends BaseCommand {
  modes = [Mode.Normal, Mode.Visual, Mode.VisualLine, Mode.VisualBlock];
  keys = ['/'];
  override actionType = 'motion' as const;
  override isJump = true;
  override runsOnceForEveryCursor() {
    return false;
  }

  public override async exec(vimState: VimState): Promise<void> {
    await vimState.setCurrentMode(Mode.SearchInProgressMode);
  }
}

@RegisterAction
class SearchBackwards extends BaseCommand {
  modes = [Mode.Normal, Mode.Visual, Mode.VisualLine, Mode.VisualBlock];
  keys = ['?'];
  override actionType = 'motion' as const;
  override isJump = true;
  override runsOnceForEveryCursor() {
    return false;
  }

  public override async exec(vimState: VimState): Promise<void> {
    await vimState.setModeData({
      mode: Mode.SearchInProgressMode,
      commandLine: new SearchCommandLine(vimState, '', SearchDirection.Backward),
      firstVisibleLineBeforeSearch: vimState.editor.visibleRanges[0].start.line,
    });
  }
}

abstract class SearchObject extends TextObject {
  override modes = [Mode.Normal, Mode.Visual, Mode.VisualBlock];
  protected abstract readonly direction: SearchDirection;

  /**
   * With a count, selects the count-th match, counting the one `gn` alone would select as the first,
   * like Vim. It doesn't extend the selection over the matches in between.
   */
  public override async execActionWithCount(
    cursor: Cursor,
    vimState: VimState,
    count: number,
  ): Promise<IMovement> {
    return this.selectMatch(cursor, vimState, Math.max(count, 1));
  }

  public async execAction(cursor: Cursor, vimState: VimState): Promise<IMovement> {
    return this.selectMatch(cursor, vimState, 1);
  }

  private async selectMatch(cursor: Cursor, vimState: VimState, count: number): Promise<IMovement> {
    const searchState = globalState.searchState;
    if (!searchState || searchState.searchString === '') {
      return failedMovement(cursor);
    }

    const newSearchState = new SearchState(
      this.direction,
      cursor.stop,
      searchState.searchString,
      {},
    );

    // At first, try to search for current word, and stop searching if matched.
    // Try to search for the next word if not matched or
    // if the cursor is at the end of a match string in visual-mode.
    let result = newSearchState.findContainingMatchRange(vimState, cursor.stop);
    if (
      result &&
      vimState.currentMode === Mode.Visual &&
      cursor.stop.isEqual(result.range.end.getLeftThroughLineBreaks())
    ) {
      result = undefined;
    }

    if (result === undefined) {
      // Try to search for the next word
      result = newSearchState.getNextSearchMatchRange(vimState, cursor.stop);
      if (result === undefined) {
        return failedMovement(cursor);
      }
    }

    if (count > 1) {
      // The match after (or before, for `gN`) that one is relative index 0.
      result = newSearchState.getNextSearchMatchRange(
        vimState,
        result.range.start,
        SearchDirection.Forward,
        count - 2,
      );
      if (result === undefined) {
        return failedMovement(cursor);
      }
    }

    reportSearch(result.index, searchState.getMatchRanges(vimState).length, vimState);

    const [start, stop] = [
      vimState.currentMode === Mode.Normal ? result.range.start : cursor.stop,
      result.range.end.getLeftThroughLineBreaks(),
    ];

    // Move the cursor, this is a bit hacky...
    vimState.editor.selection = new Selection(start, stop);

    await vimState.setCurrentMode(Mode.Visual);

    return {
      start,
      stop,
    };
  }

  public override async execActionForOperator(
    cursor: Cursor,
    vimState: VimState,
  ): Promise<IMovement> {
    return this.execAction(cursor, vimState);
  }
}

@RegisterAction
class SearchObjectForward extends SearchObject {
  keys = ['g', 'n'];
  direction = SearchDirection.Forward;
}

@RegisterAction
class SearchObjectBackward extends SearchObject {
  keys = ['g', 'N'];
  direction = SearchDirection.Backward;
}
