import * as assert from 'assert';
import * as vscode from 'vscode';

import { getAndUpdateModeHandler } from '../../extension';
import { ExCommandLine } from '../../src/cmd_line/commandLine';
import { VimError } from '../../src/error';
import { ModeHandler } from '../../src/mode/modeHandler';
import * as t from '../testUtils';

suite('Buffer delete', () => {
  let modeHandler: ModeHandler;

  setup(async () => {
    await t.cleanUpWorkspace();
    await t.openNewFile();
    modeHandler = (await getAndUpdateModeHandler())!;
  });

  for (const cmd of ['bdelete', 'bdel', 'bd']) {
    test(`${cmd} deletes the current buffer`, async () => {
      await new ExCommandLine(cmd, modeHandler.vimState.currentMode).run(modeHandler.vimState);
      await t.waitForEditorsToClose();

      assert.strictEqual(vscode.window.visibleTextEditors.length, 0);
    });
  }

  test('bd does not delete buffer when there are unsaved changes', async () => {
    await modeHandler.handleMultipleKeyEvents(['i', 'a', 'b', 'a', '<Esc>']);
    await new ExCommandLine('bd', modeHandler.vimState.currentMode).run(modeHandler.vimState);

    t.assertStatusBarEqual(VimError.NoWriteSinceLastChange().toString());
    assert.strictEqual(vscode.window.tabGroups.activeTabGroup.tabs.length, 1);
  });

  test('bd! deletes the current buffer regardless of unsaved changes', async () => {
    await modeHandler.handleMultipleKeyEvents(['i', 'a', 'b', 'a', '<Esc>']);

    await new ExCommandLine('bd!', modeHandler.vimState.currentMode).run(modeHandler.vimState);
    await t.waitForEditorsToClose();

    assert.strictEqual(vscode.window.visibleTextEditors.length, 0);
  });

  /**
   * Opens files 0..`fileCount`-1 as tabs, runs `command`, and checks which files' tabs are left
   * and, if `error` is given, that the command failed with it.
   */
  async function testDeleteByNumber(args: {
    command: string;
    fileCount: number;
    remaining: number[];
    error?: VimError;
  }) {
    await t.cleanUpWorkspace();
    const paths: string[] = [];
    for (let i = 0; i < args.fileCount; i++) {
      const uri = vscode.Uri.file(await t.createFile());
      paths.push(uri.fsPath);
      await vscode.window.showTextDocument(uri, { preview: false });
    }
    modeHandler = (await getAndUpdateModeHandler())!;

    await new ExCommandLine(args.command, modeHandler.vimState.currentMode).run(
      modeHandler.vimState,
    );
    if (args.error) {
      t.assertStatusBarEqual(args.error.toString());
    }

    const tabPaths = vscode.window.tabGroups.activeTabGroup.tabs.map((tab) =>
      tab.input instanceof vscode.TabInputText ? tab.input.uri.fsPath : tab.label,
    );
    assert.deepStrictEqual(
      tabPaths,
      args.remaining.map((i) => paths[i]),
    );
  }

  test('bd N deletes the Nth buffer', async () => {
    await testDeleteByNumber({ command: 'bd 2', fileCount: 3, remaining: [0, 2] });
  });

  test('bd N M deletes the Nth and Mth buffers', async () => {
    await testDeleteByNumber({ command: 'bd 1 3', fileCount: 4, remaining: [1, 3] });
  });

  test('bd with numbers out of order deletes each buffer', async () => {
    await testDeleteByNumber({ command: 'bd 4 2 1', fileCount: 4, remaining: [2] });
  });

  test('bd with a repeated number deletes the buffer once', async () => {
    await testDeleteByNumber({ command: 'bd 2 2', fileCount: 4, remaining: [0, 2, 3] });
  });

  test('bd with every number deletes every buffer', async () => {
    await testDeleteByNumber({ command: 'bd 1 2 3', fileCount: 3, remaining: [] });
  });

  test('bd skips a number with no buffer', async () => {
    await testDeleteByNumber({ command: 'bd 9 2', fileCount: 3, remaining: [0, 2] });
  });

  test('bd with only numbers with no buffer deletes nothing', async () => {
    await testDeleteByNumber({
      command: 'bd 9',
      fileCount: 3,
      remaining: [0, 1, 2],
      error: VimError.NoBuffersDeleted(),
    });
  });

  test('bd 0 deletes nothing', async () => {
    await testDeleteByNumber({
      command: 'bd 0 2',
      fileCount: 3,
      remaining: [0, 1, 2],
      error: VimError.PositiveCountRequired(),
    });
  });
});
