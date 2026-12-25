import type { Position } from 'vscode';
import type { Cursor } from '../common/motion/cursor';
import type { VimState } from '../state/vimState';

export type ActionType = 'command' | 'motion' | 'operator' | 'number';

/** [line, character] */
export type SerializedPosition = [number, number];

/**
 * What it takes to recreate an action in another session, as plain JSON.
 * If this changes, so should `REGISTER_FORMAT_VERSION`.
 */
export interface SerializedAction {
  keysPressed: readonly string[];

  /** Set only for a `DocumentContentChangeAction` */
  insertion?: {
    cursorStart: SerializedPosition;
    cursorEnd: SerializedPosition;
    changes: Array<{
      start: SerializedPosition;
      end: SerializedPosition;
      rangeOffset: number;
      rangeLength: number;
      text: string;
    }>;
  };
}

export interface IBaseAction {
  readonly name: string | undefined;
  readonly actionType: ActionType;
  readonly isJump: boolean;
  readonly createsUndoPoint: boolean;

  keysPressed: readonly string[];
  multicursorIndex: number | undefined;

  readonly preservesDesiredColumn: boolean;

  /** Used to save the macro this action is a part of */
  serialize(): SerializedAction;
}

export interface IBaseCommand extends IBaseAction {
  exec(vimState: VimState): Promise<void>;
}

export interface IBaseOperator extends IBaseAction {
  run(vimState: VimState, start: Position, stop: Position, cursor: Cursor): Promise<Cursor | void>;
  runRepeat(
    vimState: VimState,
    position: Position,
    count: number,
    cursor: Cursor,
  ): Promise<Cursor | void>;
}
