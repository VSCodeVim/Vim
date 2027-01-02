import * as assert from 'assert';
import * as fs from 'fs';
import * as vscode from 'vscode';

import { getAndUpdateModeHandler } from '../../extension';
import { VimError } from '../../src/error';
import { ModeHandler } from '../../src/mode/modeHandler';
import * as t from '../testUtils';

suite(':e[dit] without a file name', () => {
  let modeHandler: ModeHandler;
  let document: vscode.TextDocument;

  setup(async () => {
    await t.cleanUpWorkspace();
    ({ document } = await t.openNewFile({ content: ['one', 'two', '  three', 'four'] }));
    await t.setConfig();
    modeHandler = (await getAndUpdateModeHandler())!;
  });

  suiteTeardown(t.cleanUpWorkspace);

  async function type(keys: string): Promise<void> {
    await modeHandler.handleMultipleKeyEvents(keys.split(''));
  }

  /** Changes the file on disk; `:e` runs right after this, before VS Code notices by itself */
  function writeToDisk(lines: string[]): void {
    fs.writeFileSync(document.uri.fsPath, lines.join(t.testEol));
  }

  function assertCursor(line: number, character: number): void {
    const { active } = vscode.window.activeTextEditor!.selection;
    assert.deepStrictEqual([active.line, active.character], [line, character]);
  }

  function assertSameTab(): void {
    assert.strictEqual(vscode.window.activeTextEditor?.document, document);
    assert.strictEqual(vscode.window.tabGroups.activeTabGroup.tabs.length, 1);
  }

  for (const cmd of [':e', ':edit', ':e!']) {
    test(`${cmd} reads the file from disk again and stays on the same line`, async () => {
      await type('jll');
      writeToDisk(['1', ' 222', '3', '4']);
      await type(`${cmd}\n`);

      t.assertEqualLines(['1', ' 222', '3', '4']);
      assertCursor(1, 1);
      assertSameTab();
      assert.strictEqual(document.isDirty, false);
    });
  }

  test(":e keeps the cursor's column with nostartofline", async () => {
    await t.setConfig({ startofline: false });
    await type('jll');
    writeToDisk(['1', ' 222', '3', '4']);
    await type(':e\n');

    assertCursor(1, 2);
  });

  test(':e keeps the cursor inside a file that got shorter', async () => {
    await type('G$');
    writeToDisk(['1', '2']);
    await type(':e\n');

    t.assertEqualLines(['1', '2']);
    assertCursor(1, 0);
  });

  for (const cmd of [':e', ':e +3']) {
    test(`${cmd} fails if there are unsaved changes`, async () => {
      await type('x');
      writeToDisk(['1']);
      await type(`${cmd}\n`);

      t.assertStatusBarEqual(VimError.NoWriteSinceLastChange().toString());
      t.assertEqualLines(['ne', 'two', '  three', 'four']);
      assertCursor(0, 0);
      assertSameTab();
    });
  }

  test(':e! discards unsaved changes', async () => {
    await type('x:e!\n');

    t.assertEqualLines(['one', 'two', '  three', 'four']);
    assertSameTab();
    assert.strictEqual(document.isDirty, false);
  });

  for (const [cmd, line, character] of [
    [':e +3', 2, 2],
    [':e! +3', 2, 2],
    [':e +0', 0, 0],
    [':e +5', 4, 0],
    [':e +99', 5, 0],
    [':e +', 5, 0],
  ] as const) {
    test(`${cmd} reads the file from disk again and moves the cursor`, async () => {
      const lines = ['1', '2', '  3', '4', '5', '6'];
      await type('jl');
      writeToDisk(lines);
      await type(`${cmd}\n`);

      t.assertEqualLines(lines);
      assertCursor(line, character);
      assertSameTab();
    });
  }

  test(':e fails in an untitled file', async () => {
    await vscode.commands.executeCommand('workbench.action.files.newUntitledFile');
    modeHandler = (await getAndUpdateModeHandler())!;
    await type(':e\n');

    t.assertStatusBarEqual(VimError.NoFileName().toString());
    assert.strictEqual(vscode.window.tabGroups.activeTabGroup.tabs.length, 2);
  });

  test(':e fails if another cell of the notebook has unsaved changes', async () => {
    await t.cleanUpWorkspace();
    const cell = (source: string) => ({
      cell_type: 'code',
      execution_count: null,
      metadata: {},
      outputs: [],
      source,
    });
    const contents = JSON.stringify({
      cells: [cell('one'), cell('two')],
      metadata: {},
      nbformat: 4,
      nbformat_minor: 2,
    });
    const file = await t.createFile({ fileExtension: '.ipynb', contents });
    const notebook = await vscode.workspace.openNotebookDocument(vscode.Uri.file(file));
    await vscode.window.showNotebookDocument(notebook);
    await vscode.commands.executeCommand('notebook.cell.edit');
    const edit = new vscode.WorkspaceEdit();
    edit.insert(notebook.cellAt(1).document.uri, new vscode.Position(0, 0), 'x');
    await vscode.workspace.applyEdit(edit);
    assert.strictEqual(vscode.window.activeTextEditor?.document, notebook.cellAt(0).document);

    modeHandler = (await getAndUpdateModeHandler())!;
    await type(':e\n');

    t.assertStatusBarEqual(VimError.NoWriteSinceLastChange().toString());
    assert.strictEqual(notebook.cellAt(1).document.getText(), 'xtwo');
  });
});
