import { Position } from 'vscode';
import { Cursor } from '../common/motion/cursor';
import { isLiteralMode, unmapLiteral } from '../configuration/langmap';
import { Mode } from './../mode/mode';
import { VimState } from './../state/vimState';
import { KeyTrie, keyMatchesToken, keySequences } from './keyTrie';
import { ActionType, IBaseAction } from './types';

export abstract class BaseAction implements IBaseAction {
  abstract readonly actionType: ActionType;

  public readonly name: string | undefined;

  /**
   * If true, the cursor position will be added to the jump list on completion.
   */
  public readonly isJump: boolean = false;

  /**
   * If true, the action will create an undo point.
   */
  public readonly createsUndoPoint: boolean = false;

  /**
   * If this is being run in multi cursor mode, the index of the cursor
   * this action is being applied to.
   */
  public multicursorIndex: number | undefined;

  /**
   * Whether we should change `vimState.desiredColumn`
   */
  public readonly preservesDesiredColumn: boolean = false;

  /**
   * Modes that this action can be run in.
   */
  public abstract readonly modes: readonly Mode[];

  /**
   * The sequence of keys you use to trigger the action, or a list of such sequences.
   *
   * Actions are looked up by these keys, so `isEnabled` or an override of `doesActionApply`
   * or `couldActionApply` can reject keys listed here but can't accept others (repeated
   * operators like `dd` are the one exception, handled in `getRelevantAction`).
   */
  public abstract keys: readonly string[] | readonly string[][];

  /**
   * The keys pressed at the time that this action was triggered.
   */
  public keysPressed: readonly string[] = [];

  /**
   * Is this action valid in the current Vim state?
   */
  public doesActionApply(vimState: VimState, keysPressed: string[]): boolean {
    if (
      vimState.currentModeIncludingPseudoModes === Mode.OperatorPendingMode &&
      this.actionType === 'command'
    ) {
      return false;
    }

    return (
      this.modes.includes(vimState.currentMode) &&
      BaseAction.CompareKeypressSequence(this.keys, keysPressed) &&
      this.isEnabled(vimState, keysPressed)
    );
  }

  /**
   * Could the user be in the process of doing this action.
   */
  public couldActionApply(vimState: VimState, keysPressed: string[]): boolean {
    if (
      vimState.currentModeIncludingPseudoModes === Mode.OperatorPendingMode &&
      this.actionType === 'command'
    ) {
      return false;
    }

    if (!this.modes.includes(vimState.currentMode)) {
      return false;
    }

    const keysSlice = keySequences(this.keys).map((x) => x.slice(0, keysPressed.length));
    if (!BaseAction.CompareKeypressSequence(keysSlice, keysPressed)) {
      return false;
    }

    return this.isEnabled(vimState, keysPressed);
  }

  /**
   * Conditions beyond mode and keys that must hold for this action to apply, such as a setting
   * that turns it on. `doesActionApply` and `couldActionApply` both check this once the mode and
   * keys match, so `keysPressed` may be only a prefix of this action's keys.
   */
  protected isEnabled(vimState: VimState, keysPressed: readonly string[]): boolean {
    return true;
  }

  public static CompareKeypressSequence(
    one: readonly string[] | readonly string[][],
    two: readonly string[],
  ): boolean {
    return keySequences(one).some(
      (sequence) =>
        sequence.length === two.length &&
        sequence.every((token, i) => keyMatchesToken(token, two[i])),
    );
  }

  public toString(): string {
    return this.keys.join('');
  }
}

/**
 * A command is something like <Esc>, :, v, i, etc.
 */
export abstract class BaseCommand extends BaseAction {
  override actionType: ActionType = 'command' as const;

  /**
   * If isCompleteAction is true, then triggering this command is a complete action -
   * that means that we'll go and try to run it.
   */
  public isCompleteAction = true;

  /**
   * In multi-cursor mode, do we run this command for every cursor, or just once?
   */
  public runsOnceForEveryCursor(): boolean {
    return true;
  }

  /**
   * If true, exec() will get called N times where N is the count.
   *
   * If false, exec() will only be called once, and you are expected to
   * handle count prefixes (e.g. the 3 in 3w) yourself.
   */
  public readonly runsOnceForEachCountPrefix: boolean = false;

  /**
   * Run the command a single time.
   */
  public async exec(position: Position, vimState: VimState): Promise<void> {
    throw new Error('Not implemented!');
  }

  /**
   * Run the command the number of times VimState wants us to.
   */
  public async execCount(position: Position, vimState: VimState): Promise<void> {
    const timesToRepeat = this.runsOnceForEachCountPrefix ? vimState.recordedState.count || 1 : 1;

    if (!this.runsOnceForEveryCursor()) {
      vimState.recordedState.transformer.cursorIndex = 0;
      for (let i = 0; i < timesToRepeat; i++) {
        await this.exec(position, vimState);
      }

      return;
    }

    const cursorsToIterateOver = [...vimState.cursors].sort((a, b) =>
      a.start.line > b.start.line ||
      (a.start.line === b.start.line && a.start.character > b.start.character)
        ? 1
        : -1,
    );

    const resultingCursors: Cursor[] = [];

    for (const [index, { start, stop }] of cursorsToIterateOver.entries()) {
      this.multicursorIndex = index;
      vimState.recordedState.transformer.cursorIndex = index;

      vimState.cursorStopPosition = stop;
      vimState.cursorStartPosition = start;

      for (let j = 0; j < timesToRepeat; j++) {
        await this.exec(stop, vimState);
      }

      resultingCursors.push(new Cursor(vimState.cursorStartPosition, vimState.cursorStopPosition));
    }

    vimState.cursors = resultingCursors;
  }
}

export enum KeypressState {
  WaitingOnKeys,
  NoPossibleMatch,
}

type ActionConstructor = new () => BaseAction;

interface RegisteredAction {
  /** Registration order; when several actions match, the first one registered wins */
  readonly order: number;
  readonly construct: ActionConstructor;
}

/**
 * Every Vim action is added to these with the @RegisterAction decorator: one key trie
 * per mode the action runs in.
 */
const actionTries = new Map<Mode, KeyTrie<RegisteredAction>>();
const registeredActions = new Map<ActionConstructor, RegisteredAction>();

/**
 * Gets the action that should be triggered given a key sequence.
 *
 * If there is a definitive action that matched, returns that action.
 *
 * If an action could potentially match if more keys were to be pressed, returns `KeyPressState.WaitingOnKeys`
 * (e.g. you pressed "g" and are about to press "g" action to make the full action "gg")
 *
 * If no action could ever match, returns `KeypressState.NoPossibleMatch`.
 */
export function getRelevantAction(
  keysPressed: string[],
  vimState: VimState,
): BaseAction | KeypressState {
  const matches = actionTries.get(vimState.currentMode)?.lookup(keysPressed);
  if (matches === undefined) {
    return KeypressState.NoPossibleMatch;
  }

  for (const { construct } of withRepeatedOperator(matches.complete, keysPressed, vimState)) {
    const action = new construct();
    if (action.doesActionApply(vimState, keysPressed)) {
      action.keysPressed = isLiteralMode(vimState.currentMode)
        ? [...vimState.recordedState.actionKeys]
        : unmapLiteral(action.keys, vimState.recordedState.actionKeys);
      return action;
    }
  }

  for (const { construct } of matches.prefixed) {
    if (new construct().couldActionApply(vimState, keysPressed)) {
      return KeypressState.WaitingOnKeys;
    }
  }

  return KeypressState.NoPossibleMatch;
}

/**
 * `dd`, `gUU`, `>>` and the like repeat the previous operator's last key, which
 * `BaseOperator.doesRepeatedOperatorApply` matches instead of the operator's `keys`,
 * so the trie can't find them. Adds the previous operator to the candidates, in order.
 */
function withRepeatedOperator(
  candidates: readonly RegisteredAction[],
  keysPressed: readonly string[],
  vimState: VimState,
): readonly RegisteredAction[] {
  if (keysPressed.length !== 1) {
    return candidates;
  }
  const previousAction = vimState.recordedState.actionsRun.findLast((a) => a.name !== 'cmd_num');
  const previous =
    previousAction && registeredActions.get(previousAction.constructor as ActionConstructor);
  if (previous === undefined || candidates.includes(previous)) {
    return candidates;
  }
  return [...candidates, previous].sort((a, b) => a.order - b.order);
}

export function RegisterAction(action: ActionConstructor): void {
  const actionInstance = new action();
  if (actionInstance.keys === undefined) {
    // action that can't be called directly
    return;
  }

  const registered: RegisteredAction = { order: registeredActions.size, construct: action };
  registeredActions.set(action, registered);

  const sequences = keySequences(actionInstance.keys);
  for (const mode of actionInstance.modes) {
    let trie = actionTries.get(mode);
    if (trie === undefined) {
      trie = new KeyTrie();
      actionTries.set(mode, trie);
    }
    for (const sequence of sequences) {
      trie.insert(sequence, registered);
    }
  }
}
