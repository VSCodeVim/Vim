import type { ActionType, IBaseAction, SerializedAction } from '../actions/types';

/**
 * An action of a macro that was loaded from disk.
 *
 * Which action a key sequence stands for depends on the mode and the configuration, so this only
 * knows the keys. `ModeHandler.runMacro` looks up the actual action when it gets there.
 */
export class SavedAction implements IBaseAction {
  readonly name = undefined;
  readonly actionType: ActionType = 'command';
  readonly isJump = false;
  readonly createsUndoPoint = false;
  readonly preservesDesiredColumn = false;
  multicursorIndex: number | undefined;
  keysPressed: readonly string[];

  private readonly serialized: SerializedAction;

  constructor(serialized: SerializedAction) {
    this.serialized = serialized;
    this.keysPressed = serialized.keysPressed;
  }

  public serialize(): SerializedAction {
    return this.serialized;
  }
}
