import { Position } from 'vscode';
import { ReadonlyCursor } from '../../common/motion/cursor';
import { configuration } from '../../configuration/configuration';
import { Mode } from '../../mode/mode';
import { VimState } from '../../state/vimState';
import { TextObject } from '../../textobject/textobject';
import { WordType } from '../../textobject/word';
import { RegisterAction } from '../base';
import { BaseMovement, IMovement } from '../baseMotion';
import { ChangeOperator } from '../operator';

abstract class CamelCaseBaseMovement extends BaseMovement {
  protected override isEnabled(): boolean {
    return configuration.camelCaseMotion.enable;
  }
}

abstract class CamelCaseTextObjectMovement extends TextObject {
  protected override isEnabled(): boolean {
    return configuration.camelCaseMotion.enable;
  }
}

// based off of `MoveWordBegin`
@RegisterAction
class MoveCamelCaseWordBegin extends CamelCaseBaseMovement {
  keys = ['<leader>', 'w'];

  public override async execAction(
    { stop: position }: ReadonlyCursor,
    vimState: VimState,
  ): Promise<Position> {
    if (
      !configuration.changeWordIncludesWhitespace &&
      vimState.recordedState.operator instanceof ChangeOperator
    ) {
      // TODO use execForOperator? Or maybe dont?

      // See note for w
      this.inclusive = true;
      return position.nextWordEnd(vimState.document, { wordType: WordType.CamelCase }).getRight();
    } else {
      return position.nextWordStart(vimState.document, { wordType: WordType.CamelCase });
    }
  }
}

// based off of `MoveWordEnd`
@RegisterAction
class MoveCamelCaseWordEnd extends CamelCaseBaseMovement {
  keys = ['<leader>', 'e'];
  override inclusive = true;

  public override async execAction(
    { stop: position }: ReadonlyCursor,
    vimState: VimState,
  ): Promise<Position> {
    return position.nextWordEnd(vimState.document, { wordType: WordType.CamelCase });
  }

  public override async execActionForOperator(
    { stop: position }: ReadonlyCursor,
    vimState: VimState,
  ): Promise<Position> {
    const end = position.nextWordEnd(vimState.document, { wordType: WordType.CamelCase });

    return new Position(end.line, end.character + 1);
  }
}

// based off of `MoveBeginningWord`
@RegisterAction
class MoveBeginningCamelCaseWord extends CamelCaseBaseMovement {
  keys = ['<leader>', 'b'];

  public override async execAction(
    { stop: position }: ReadonlyCursor,
    vimState: VimState,
  ): Promise<Position> {
    return position.prevWordStart(vimState.document, { wordType: WordType.CamelCase });
  }
}

// based off of `SelectInnerWord`
@RegisterAction
class SelectInnerCamelCaseWord extends CamelCaseTextObjectMovement {
  override modes = [Mode.Normal, Mode.Visual];
  keys = ['i', '<leader>', 'w'];

  public async execAction(cursor: ReadonlyCursor, vimState: VimState): Promise<IMovement> {
    const position = cursor.stop;
    let start: Position;
    let stop: Position;
    const currentChar = vimState.document.lineAt(position).text[position.character];

    if (/\s/.test(currentChar)) {
      start = position.prevWordEnd(vimState.document, { wordType: WordType.CamelCase }).getRight();
      stop = position
        .nextWordStart(vimState.document, { wordType: WordType.CamelCase })
        .getLeftThroughLineBreaks();
    } else {
      start = position.prevWordStart(vimState.document, {
        wordType: WordType.CamelCase,
        inclusive: true,
      });
      stop = position.nextWordEnd(vimState.document, {
        wordType: WordType.CamelCase,
        inclusive: true,
      });
    }

    if (vimState.currentMode === Mode.Visual && !cursor.stop.isEqual(cursor.start)) {
      start = cursor.start;

      if (cursor.stop.isBefore(cursor.start)) {
        // If current cursor postion is before cursor start position, we are selecting words in reverser order.
        if (/\s/.test(currentChar)) {
          stop = position
            .prevWordEnd(vimState.document, { wordType: WordType.CamelCase })
            .getRight();
        } else {
          stop = position.prevWordStart(vimState.document, {
            wordType: WordType.CamelCase,
            inclusive: true,
          });
        }
      }
    }

    return {
      start,
      stop,
    };
  }
}
