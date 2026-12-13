// eslint-disable-next-line id-denylist
import { all, alt, optWhitespace, Parser, regexp, seq, string } from 'parsimmon';
import * as path from 'path';
import * as fs from 'platform/fs';
import * as vscode from 'vscode';
import { VimState } from '../../state/vimState';
import { StatusBar } from '../../statusBar';
import { Logger } from '../../util/logger';
import { ExCommand } from '../../vimscript/exCommand';
import { bangParser, fileNameParser, FileOpt, fileOptParser } from '../../vimscript/parserUtils';
import { configuration } from './../../configuration/configuration';

export type IWriteCommandArguments = {
  bang: boolean;
  opt: FileOpt;
  bgWrite: boolean;
  /** Set by `:noautocmd`: save without formatting or other save participants */
  noautocmd?: boolean;
  file?: string;
  cmd?: string;
};

//
//  Implements :write
//  http://vimdoc.sourceforge.net/htmldoc/editing.html#:write
//
export class WriteCommand extends ExCommand {
  public static readonly argParser: Parser<WriteCommand> = seq(
    bangParser.skip(optWhitespace),
    fileOptParser.skip(optWhitespace),
    alt<{ cmd: string } | { file: string }>(
      string('!')
        .then(all)
        .map((cmd) => {
          return { cmd };
        }),
      fileNameParser.map((file) => {
        return { file };
      }),
      // TODO: Support `:help :w_a` ('>>')
    ).fallback({}),
  ).map(([bang, opt, other]) => new WriteCommand({ bang, opt, bgWrite: true, ...other }));

  // Implements `:noautocmd w[rite]`. note that commands after `:noautocmd` are not supported yet
  public static readonly noautocmdParser: Parser<WriteCommand> = optWhitespace
    .then(regexp(/w(r(i(te?)?)?)?(?![a-z])/))
    .then(optWhitespace)
    .then(WriteCommand.argParser)
    .map((command) => new WriteCommand({ ...command.arguments, noautocmd: true }));

  public readonly arguments: IWriteCommandArguments;

  constructor(args: IWriteCommandArguments) {
    super();
    this.arguments = args;
  }

  async execute(vimState: VimState): Promise<void> {
    // TODO: Use arguments: opt, file, cmd

    // If the file isn't on disk because it's brand new or on a remote file system, let VS Code handle it
    if (vimState.document.isUntitled || vimState.document.uri.scheme !== 'file') {
      await this.background(vscode.commands.executeCommand(this.saveCommandId()));
      return;
    }

    if (this.arguments.noautocmd && this.arguments.file) {
      // saveAs() runs save participants, so refuse rather than format anyway
      StatusBar.setText(vimState, ':noautocmd write {file} is not yet supported', true);
      return;
    }

    try {
      if (this.arguments.file) {
        await this.saveAs(vimState, this.arguments.file);
      } else {
        await fs.accessAsync(vimState.document.fileName, fs.constants.W_OK);
        await this.save(vimState);
      }
    } catch (accessErr) {
      if (this.arguments.bang) {
        try {
          const mode = await fs.getMode(vimState.document.fileName);
          await fs.chmodAsync(vimState.document.fileName, 0o666);
          // We must do a foreground write so we can await the save
          // and chmod the file back to its original state
          this.arguments.bgWrite = false;
          await this.save(vimState);
          await fs.chmodAsync(vimState.document.fileName, mode);
        } catch (e) {
          // eslint-disable-next-line @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-member-access
          StatusBar.setText(vimState, e.message);
        }
      } else {
        // eslint-disable-next-line @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-member-access
        StatusBar.setText(vimState, accessErr.message);
      }
    }
  }

  private async saveAs(vimState: VimState, fileName: string): Promise<void> {
    try {
      const filePath = path.resolve(path.dirname(vimState.document.fileName), fileName);
      const fileExists = await fs.existsAsync(filePath);
      const uri = vscode.Uri.file(path.resolve(path.dirname(vimState.document.fileName), filePath));
      // An extension to the file must be specified.
      if (path.extname(filePath) === '') {
        StatusBar.setText(vimState, `E357: The file extension must be specified`, true);
        return;
      }
      // Checks if the file exists.
      if (fileExists) {
        const stats = await vscode.workspace.fs.stat(uri);
        const isDirectory = stats.type === vscode.FileType.Directory;
        // If it's a directory, throw an error.
        if (isDirectory) {
          StatusBar.setText(vimState, `E17: "${filePath}" is a directory`, true);
          return;
        }
        // Create a pop-up asking if user wants to overwrite the file.
        const confirmOverwrite = await vscode.window.showWarningMessage(
          `File "${fileName}" already exists. Do you want to overwrite it?`,
          { modal: true },
          'Yes',
          'No',
        );

        if (confirmOverwrite === 'No') {
          return;
        }
      }

      // Create a new file in 'filePath', appending the current's file content to it.
      await vscode.window.showTextDocument(vimState.document, { preview: false });
      await vscode.commands.executeCommand('workbench.action.files.save', uri);
      await vscode.workspace.fs.copy(vimState.document.uri, uri, { overwrite: true });

      StatusBar.setText(
        vimState,
        `"${fileName}" ${fileExists ? '' : '[New]'} ${vimState.document.lineCount}L ${
          vimState.document.getText().length
        }C written`,
      );
    } catch (e) {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-member-access
      StatusBar.setText(vimState, e.message);
    }
  }

  private async save(vimState: VimState): Promise<void> {
    if (this.shouldShowDocument(vimState.document.uri)) {
      await vscode.window.showTextDocument(vimState.document, { preview: false });
    }

    // Fixes https://github.com/VSCodeVim/Vim/issues/9883
    const shouldRunFormatDocSinceExpectedAndWontBeDoneBySave =
      !this.arguments.noautocmd &&
      !vimState.document.isDirty &&
      configuration?.getConfiguration('editor')?.get<boolean>('formatOnSave');
    if (shouldRunFormatDocSinceExpectedAndWontBeDoneBySave) {
      await vscode.commands.executeCommand('editor.action.formatDocument');
    }

    // TextDocument.save() always runs save participants, so :noautocmd needs the VS Code command,
    // which acts on the active editor
    const saved: Thenable<boolean> = this.arguments.noautocmd
      ? vscode.commands.executeCommand(this.saveCommandId()).then(() => !vimState.document.isDirty)
      : vimState.document.save();

    await this.background(
      saved.then((success) => {
        if (success) {
          StatusBar.setText(
            vimState,
            `"${path.basename(vimState.document.fileName)}" ${vimState.document.lineCount}L ${
              vimState.document.getText().length
            }C written`,
          );
        } else {
          Logger.warn(':w failed');
          // TODO: What's the right thing to do here?
        }
      }),
    );
  }

  private saveCommandId(): string {
    return this.arguments.noautocmd
      ? 'workbench.action.files.saveWithoutFormatting'
      : 'workbench.action.files.save';
  }

  /**
   * Determines whether to call showTextDocument when saving.
   * Avoids disrupting diff views and handles preview tab pinning.
   */
  private shouldShowDocument(documentUri: vscode.Uri): boolean {
    const uriString = documentUri.toString();
    const matchingTab = vscode.window.tabGroups.activeTabGroup.tabs.find((tab: vscode.Tab) =>
      this.tabContainsDocument(tab, uriString),
    );

    if (matchingTab) {
      return matchingTab.isPreview;
    }

    // No matching tab found, show it
    return true;
  }

  /**
   * Check if a tab contains the specified document URI.
   * Handles regular tabs and diff tabs.
   */
  private tabContainsDocument(tab: vscode.Tab, uriString: string): boolean {
    const input = tab.input as
      { uri?: vscode.Uri; original?: vscode.Uri; modified?: vscode.Uri } | undefined;

    return (
      input?.uri?.toString() === uriString ||
      input?.original?.toString() === uriString ||
      input?.modified?.toString() === uriString
    );
  }

  private async background<T>(fn: Thenable<T>): Promise<void> {
    if (!this.arguments.bgWrite) {
      await fn;
    }
  }
}
