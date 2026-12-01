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
    try {
      await new ExCommandLine('bd', modeHandler.vimState.currentMode).run(modeHandler.vimState);
    } catch (e) {
      assert.strictEqual(e, VimError.NoWriteSinceLastChange());
    }
  });

  test('bd! deletes the current buffer regardless of unsaved changes', async () => {
    await modeHandler.handleMultipleKeyEvents(['i', 'a', 'b', 'a', '<Esc>']);

    await new ExCommandLine('bd!', modeHandler.vimState.currentMode).run(modeHandler.vimState);
    await t.waitForEditorsToClose();

    assert.strictEqual(vscode.window.visibleTextEditors.length, 0);
  });

  /** Opens files 0..N-1 as tabs, runs `command`, and checks which files' tabs are left. */
  async function testDeleteByNumber(command: string, fileCount: number, remaining: number[]) {
    await t.cleanUpWorkspace();
    const paths: string[] = [];
    for (let i = 0; i < fileCount; i++) {
      const uri = vscode.Uri.file(await t.createFile());
      paths.push(uri.fsPath);
      await vscode.window.showTextDocument(uri, { preview: false });
    }
    modeHandler = (await getAndUpdateModeHandler())!;

    await new ExCommandLine(command, modeHandler.vimState.currentMode).run(modeHandler.vimState);

    const tabPaths = vscode.window.tabGroups.activeTabGroup.tabs.map((tab) =>
      tab.input instanceof vscode.TabInputText ? tab.input.uri.fsPath : tab.label,
    );
    assert.deepStrictEqual(
      tabPaths,
      remaining.map((i) => paths[i]),
    );
  }

  test('bd N deletes the Nth buffer', async () => {
    await testDeleteByNumber('bd 2', 3, [0, 2]);
  });

  test('bd N M deletes the Nth and Mth buffers', async () => {
    await testDeleteByNumber('bd 1 3', 4, [1, 3]);
  });
});
