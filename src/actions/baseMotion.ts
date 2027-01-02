import { Position } from 'vscode';
import { ReadonlyCursor } from '../common/motion/cursor';
import { Mode } from '../mode/mode';
import { VimState } from '../state/vimState';
import { clamp } from '../util/util';
import { BaseAction } from './base';

export function isIMovement(o: IMovement | Position): o is IMovement {
  return (o as IMovement).start !== undefined && (o as IMovement).stop !== undefined;
}

export enum SelectionType {
  Concatenating, // Selections that concatenate repeated movements
  Expanding, // Selections that expand the start and end of the previous selection
}

/**
 * The result of a (more sophisticated) Movement.
 */
export interface IMovement {
  start: Position;
  stop: Position;

  /**
   * Whether this motion succeeded. Some commands, like fx when 'x' can't be found,
   * will not move the cursor. Furthermore, dfx won't delete *anything*, even though
   * deleting to the current character would generally delete 1 character.
   */
  failed?: boolean;

  /**
   * Whether this motion resulted in the current multicursor index being removed.
   * This happens when multiple selections combine into one.
   */
  removed?: boolean;
}

/**
 * Which run of a counted movement this is: `3w` runs `w` three times, the first of them first and
 * the third last.
 */
export interface Iteration {
  readonly first: boolean;
  readonly last: boolean;
}

/**
 * The iteration of a movement run once, which is both its first and its last.
 */
export const singleIteration: Iteration = { first: true, last: true };

export function failedMovement(cursor: ReadonlyCursor): IMovement {
  return {
    start: cursor.start,
    stop: cursor.stop,
    failed: true,
  };
}

export abstract class BaseMovement extends BaseAction {
  modes = [Mode.Normal, Mode.Visual, Mode.VisualLine, Mode.VisualBlock];

  override actionType = 'motion' as const;

  /**
   * If movement can be repeated with semicolon or comma this will be true when
   * running the repetition.
   */
  isRepeat = false;

  /**
   * Whether an operator also acts on the character at the end of this movement, which is what Vim
   * calls an inclusive motion. The movement itself still has to return the position after that
   * character for operators.
   */
  inclusive = false;

  protected selectionType = SelectionType.Concatenating;

  constructor(keysPressed?: readonly string[], isRepeat?: boolean) {
    super();

    if (keysPressed) {
      this.keysPressed = keysPressed;
    }

    if (isRepeat) {
      this.isRepeat = isRepeat;
    }
  }

  /**
   * Run the movement a single time.
   *
   * `cursor.stop` is where the movement starts from. `cursor.start` is the anchor: the other end of
   * the Visual selection, or where the movement started outside Visual mode. A counted movement
   * keeps the anchor from one iteration to the next, so outside Visual mode `cursor.start` and
   * `cursor.stop` differ after the first iteration; check the mode to tell whether there's a
   * selection.
   *
   * Generally returns a new Position. If necessary, it can return an IMovement instead.
   * Note: If returning an IMovement, make sure that repeated actions on a
   * visual selection work. For example, V}}
   *
   * `iteration` says which of the count's runs this is; it's omitted for a movement run once.
   */
  public abstract execAction(
    cursor: ReadonlyCursor,
    vimState: VimState,
    iteration?: Iteration,
  ): Promise<Position | IMovement>;

  /**
   * Run the movement in an operator context a single time.
   *
   * Some movements operate over different ranges when used for operators.
   */
  protected async execActionForOperator(
    cursor: ReadonlyCursor,
    vimState: VimState,
    iteration?: Iteration,
  ): Promise<Position | IMovement> {
    return this.execAction(cursor, vimState, iteration);
  }

  /**
   * Run a movement count times.
   *
   * count: the number prefix the user entered, or 0 if they didn't enter one.
   */
  public async execActionWithCount(
    cursor: ReadonlyCursor,
    vimState: VimState,
    count: number,
  ): Promise<Position | IMovement> {
    let result!: Position | IMovement;
    let prevResult: Position | IMovement = failedMovement(cursor);
    let firstMovementStart = cursor.stop;

    count = clamp(count, 1, 99999);

    for (let i = 0; i < count; i++) {
      const iteration: Iteration = { first: i === 0, last: i === count - 1 };
      result =
        vimState.recordedState.operator && iteration.last
          ? await this.execActionForOperator(cursor, vimState, iteration)
          : await this.execAction(cursor, vimState, iteration);

      if (result instanceof Position) {
        /**
         * This position will be passed to the `motion` on the next iteration,
         * it may cause some issues when count > 1.
         */
        cursor = cursor.withNewStop(result);
      } else {
        if (result.failed) {
          return prevResult;
        }

        if (iteration.first) {
          firstMovementStart = result.start;
        }

        cursor = this.adjustCursor(cursor, result, iteration.last);
      }
      prevResult = result;
    }

    if (this.selectionType === SelectionType.Concatenating && isIMovement(result)) {
      result.start = firstMovementStart;
    }

    return result;
  }

  /**
   * Returns the cursor that the next iteration of a counted movement starts from.
   */
  protected adjustCursor(
    cursor: ReadonlyCursor,
    result: IMovement,
    lastIteration: boolean,
  ): ReadonlyCursor {
    if (!lastIteration) {
      cursor = cursor.withNewStop(result.stop.getRightThroughLineBreaks());
    }
    return cursor;
  }
}

/**
 * A movement that handles its count itself, all at once, instead of being run once per count.
 */
export abstract class CountedMovement extends BaseMovement {
  /**
   * Run the movement once, as if no count were given.
   */
  public override async execAction(
    cursor: ReadonlyCursor,
    vimState: VimState,
  ): Promise<Position | IMovement> {
    return this.execActionWithCount(cursor, vimState, 1);
  }

  public abstract override execActionWithCount(
    cursor: ReadonlyCursor,
    vimState: VimState,
    count: number,
  ): Promise<Position | IMovement>;
}
