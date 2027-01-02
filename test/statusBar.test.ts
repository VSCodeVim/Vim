import * as assert from 'assert';
import * as vscode from 'vscode';

import { ModeHandler } from '../src/mode/modeHandler';
import { ModeHandlerMap } from '../src/mode/modeHandlerMap';
import { StatusBar } from '../src/statusBar';
import { taskQueue } from '../src/taskQueue';
import { TextEditor } from '../src/textEditor';
import { cleanUpWorkspace, setupWorkspace } from './testUtils';

suite('Status bar when the viewport scrolls', () => {
  let modeHandler: ModeHandler;

  setup(async () => {
    await setupWorkspace();

    const editor = vscode.window.activeTextEditor!;
    assert.ok(
      await editor.edit((builder) => {
        builder.replace(
          TextEditor.getDocumentRange(editor.document),
          ['foo', ...Array<string>(500).fill('bar'), 'foo'].join('\n'),
        );
      }),
    );
    editor.selection = new vscode.Selection(0, 0, 0, 0);
    // A new ModeHandler starts from the editor's selection, as `newTest` does
    ModeHandlerMap.clear();
    [modeHandler] = await ModeHandlerMap.getOrCreate(editor);
  });

  teardown(cleanUpWorkspace);

  /**
   * Presses the keys, waits for the viewport to scroll, then for the extension to handle that.
   */
  async function pressKeysAndWaitForScroll(keys: string[]): Promise<void> {
    const scrolled = new Promise<void>((resolve) => {
      const listener = vscode.window.onDidChangeTextEditorVisibleRanges(() => {
        listener.dispose();
        resolve();
      });
    });
    await modeHandler.handleMultipleKeyEvents(keys, false);
    await scrolled;
    // The extension's listener ran first, and queued any work it does
    await new Promise<void>((resolve) => {
      taskQueue.enqueueTask(async () => resolve());
    });
  }

  test('Scrolling keeps the message of the command that scrolled, but not of an earlier one', async () => {
    await pressKeysAndWaitForScroll(['*']);
    assert.strictEqual(modeHandler.vimState.cursorStopPosition.line, 501);
    assert.strictEqual(StatusBar.getText(), 'match 2 of 2');

    await pressKeysAndWaitForScroll(['g', 'g']);
    assert.strictEqual(modeHandler.vimState.cursorStopPosition.line, 0);
    assert.strictEqual(StatusBar.getText(), '-- NORMAL --');
  });
});
