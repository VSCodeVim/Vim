import path from 'path';
import { doesFileExist } from 'platform/fs';
import { Range, Uri, window, workspace } from 'vscode';
import { FileCommand } from '../../cmd_line/commands/file';
import { VimError } from '../../error';
import { Mode } from '../../mode/mode';
import { Register } from '../../register/register';
import { RecordedState } from '../../state/recordedState';
import { VimState } from '../../state/vimState';
import { StatusBar } from '../../statusBar';
import { WordType } from '../../textobject/word';
import { reportFileInfo } from '../../util/statusBarTextUtils';
import { BaseCommand, RegisterAction } from '../base';

@RegisterAction
class ShowFileInfo extends BaseCommand {
  modes = [Mode.Normal];
  keys = ['<C-g>'];

  override runsOnceForEveryCursor() {
    return false;
  }

  public override async exec(vimState: VimState): Promise<void> {
    reportFileInfo(vimState.cursor.stop, vimState);
  }
}

@RegisterAction
class GoToAlternateFile extends BaseCommand {
  modes = [Mode.Normal];
  keys = [['<C-6>'], ['<C-^>']];

  override runsOnceForEveryCursor() {
    return false;
  }

  public override async exec(vimState: VimState): Promise<void> {
    const altFile = await Register.get('#');
    if (altFile?.text instanceof RecordedState) {
      throw new Error(`# register unexpectedly contained a RecordedState`);
    } else if (altFile === undefined || altFile.text === '') {
      StatusBar.displayError(vimState, VimError.NoAlternateFile());
    } else {
      let files: Uri[];
      if (await doesFileExist(Uri.file(altFile.text))) {
        files = [Uri.file(altFile.text)];
      } else {
        files = await workspace.findFiles(altFile.text);
      }

      // TODO: if the path matches a file from multiple workspace roots, we may not choose the right one
      if (files.length > 0) {
        const document = await workspace.openTextDocument(files[0]);
        await window.showTextDocument(document);
      }
    }
  }
}

@RegisterAction
class OpenFile extends BaseCommand {
  modes = [Mode.Normal, Mode.Visual];
  keys = ['g', 'f'];
  override isJump = true;

  public override async exec(vimState: VimState): Promise<void> {
    let fullFilePath: string;
    if (vimState.currentMode === Mode.Visual) {
      fullFilePath = vimState.document.getText(vimState.editor.selection);
    } else {
      const range = new Range(
        vimState.cursor.stop.prevWordStart(vimState.document, {
          wordType: WordType.FileName,
          inclusive: true,
        }),
        vimState.cursor.stop.nextWordStart(vimState.document, {
          wordType: WordType.FileName,
        }),
      );

      fullFilePath = vimState.document.getText(range).trim();
    }

    const fileInfo = fullFilePath.match(/(.*?(?=:[0-9]+)|.*):?([0-9]*)$/);
    if (fileInfo) {
      const filePath = await this.getExistingFilePath(fileInfo, vimState);

      const line = parseInt(fileInfo[2], 10);
      const fileCommand = new FileCommand({
        name: 'edit',
        bang: false,
        opt: [],
        file: filePath,
        cmd: isNaN(line) ? undefined : { type: 'line_number', line: line - 1 },
        createFileIfNotExists: false,
      });
      void fileCommand.execute(vimState);
    }
  }

  async getExistingFilePath(fileInfo: string[], vimState: VimState): Promise<string> {
    const pathStr = fileInfo[1];
    if (path.isAbsolute(pathStr)) {
      return Uri.file(pathStr).fsPath;
    }
    let uri = Uri.file(path.resolve(path.dirname(vimState.document.uri.fsPath), pathStr));
    if (await doesFileExist(uri)) {
      return uri.fsPath;
    }
    const workspaceRoot = workspace.getWorkspaceFolder(vimState.document.uri)?.uri;
    if (!workspaceRoot) {
      throw VimError.CantFindFileInPath(pathStr);
    }
    uri = Uri.file(path.join(workspaceRoot.fsPath, pathStr));
    if (await doesFileExist(uri)) {
      return uri.fsPath;
    }
    const pathStrSegments = pathStr.split(/[\\/]/).filter(Boolean);
    uri = Uri.joinPath(workspaceRoot, ...pathStrSegments);
    if (await doesFileExist(uri)) {
      // fixes https://github.com/VSCodeVim/Vim/issues/9902
      return uri.path;
    }
    throw VimError.CantFindFileInPath(pathStr);
  }
}
