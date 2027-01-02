import type { Position } from 'vscode';
import type { Cursor } from '../common/motion/cursor';
import type { VimState } from '../state/vimState';

export type ActionType = 'command' | 'motion' | 'operator' | 'number' | 'forcedMotion';

export interface IBaseAction {
  readonly name: string | undefined;
  readonly actionType: ActionType;
  readonly isJump: boolean;
  readonly createsUndoPoint: boolean;

  keysPressed: readonly string[];
  multicursorIndex: number | undefined;

  readonly preservesDesiredColumn: boolean;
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
