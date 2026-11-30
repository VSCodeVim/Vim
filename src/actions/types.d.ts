import type { Position } from 'vscode';
import type { VimState } from '../state/vimState';

export type ActionType = 'command' | 'motion' | 'operator' | 'number';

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
  exec(position: Position, vimState: VimState): Promise<void>;
}

export interface IBaseOperator extends IBaseAction {
  run(vimState: VimState, start: Position, stop: Position): Promise<void>;
  runRepeat(vimState: VimState, position: Position, count: number): Promise<void>;
}
