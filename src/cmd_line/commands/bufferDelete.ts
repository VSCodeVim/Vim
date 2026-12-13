import { alt, optWhitespace, Parser, seq, whitespace } from 'parsimmon';
import * as vscode from 'vscode';

import { VimError } from '../../error';
import { VimState } from '../../state/vimState';
import { findTabInActiveTabGroup } from '../../util/util';
import { ExCommand } from '../../vimscript/exCommand';
import { bangParser, fileNameParser, numberParser } from '../../vimscript/parserUtils';

interface IBufferDeleteCommandArguments {
  bang: boolean;
  buffers: Array<string | number>;
}

//
//  Implements :bd
// http://vimdoc.sourceforge.net/htmldoc/windows.html#buffers
//
export class BufferDeleteCommand extends ExCommand {
  public static readonly argParser: Parser<BufferDeleteCommand> = seq(
    bangParser.skip(optWhitespace),
    alt<string | number>(numberParser, fileNameParser).sepBy(whitespace),
  ).map(([bang, buffers]) => new BufferDeleteCommand({ bang, buffers }));

  public readonly arguments: IBufferDeleteCommandArguments;
  constructor(args: IBufferDeleteCommandArguments) {
    super();
    this.arguments = args;
  }

  async execute(vimState: VimState): Promise<void> {
    if (vimState.document.isDirty && !this.arguments.bang) {
      throw VimError.NoWriteSinceLastChange();
    }

    // Find every tab before closing any, since closing one shifts the positions of those after it
    const tabs = vscode.window.tabGroups.activeTabGroup.tabs;
    const buffers =
      this.arguments.buffers.length > 0
        ? this.arguments.buffers
        : [tabs.findIndex((t) => t.isActive) + 1];
    const tabsToClose = new Set<vscode.Tab>();
    for (const buffer of buffers) {
      if (typeof buffer === 'string') {
        tabsToClose.add(findTabInActiveTabGroup(buffer)[1]);
        continue;
      }
      if (buffer < 1) {
        throw VimError.PositiveCountRequired();
      }
      if (buffer <= tabs.length) {
        tabsToClose.add(tabs[buffer - 1]);
      }
    }

    let deletedBuffers = 0;

    for (const tab of tabsToClose) {
      const index = vscode.window.tabGroups.activeTabGroup.tabs.indexOf(tab);
      if (index === -1) {
        continue;
      }

      if (!tab.isActive) {
        try {
          await vscode.commands.executeCommand('workbench.action.openEditorAtIndex', index);
        } catch (e) {
          continue;
        }
      }

      if (this.arguments.bang) {
        await vscode.commands.executeCommand('workbench.action.revertAndCloseActiveEditor');
      } else {
        await vscode.commands.executeCommand('workbench.action.closeActiveEditor');
      }
      ++deletedBuffers;
    }

    if (deletedBuffers === 0) {
      throw VimError.NoBuffersDeleted();
    }
  }

  // TODO: executeWithRange
}
