import * as assert from 'assert';
import * as vscode from 'vscode';
import { Mode } from '../src/mode/mode';
import { ModeHandlerMap } from '../src/mode/modeHandlerMap';
import { taskQueue } from '../src/taskQueue';
import { newTest, newTestSkip } from './testSimplifier';
import { assertEqualLines, setupWorkspace } from './testUtils';

suite('Multicursor', () => {
  setup(setupWorkspace);

  suite('Motions', () => {
    for (const foldfix of [true, false]) {
      suite(`j and k ${foldfix ? '(foldfix)' : ''}`, () => {
        newTest({
          title: 'j',
          config: { foldfix },
          start: ['l|ine 1', 'lin|e 2', 'line 3'],
          keysPressed: 'j',
          end: ['line 1', 'l|ine 2', 'lin|e 3'],
        });

        newTest({
          title: 'j (at bottom)',
          config: { foldfix },
          start: ['line 1', 'l|ine 2', 'lin|e 3'],
          keysPressed: 'j',
          end: ['line 1', 'line 2', 'l|in|e 3'],
        });

        newTest({
          title: 'k',
          config: { foldfix },
          start: ['line 1', 'l|ine 2', 'lin|e 3'],
          keysPressed: 'k',
          end: ['l|ine 1', 'lin|e 2', 'line 3'],
        });

        // TODO: Fix for foldfix
        (foldfix ? newTestSkip : newTest)({
          title: 'k (at top)',
          config: { foldfix },
          start: ['l|ine 1', 'lin|e 2', 'line 3'],
          keysPressed: 'k',
          end: ['l|in|e 1', 'line 2', 'line 3'],
        });
      });
    }

    newTest({
      title: 'jj keeps each cursor in its own column through a shorter line',
      start: ['abcdef|gh', 'x', 'abcdefgh', 'abc|defgh', 'x', 'abcdefgh'],
      keysPressed: 'jj',
      end: ['abcdefgh', 'x', 'abcdef|gh', 'abcdefgh', 'x', 'abc|defgh'],
    });

    newTest({
      title: 'kk keeps each cursor in its own column through a shorter line',
      start: ['abcdefgh', 'x', 'abcdef|gh', 'abcdefgh', 'x', 'abc|defgh'],
      keysPressed: 'kk',
      end: ['abcdef|gh', 'x', 'abcdefgh', 'abc|defgh', 'x', 'abcdefgh'],
    });

    test('A cursor added outside of VSCodeVim leaves the desired column of the others', async () => {
      const editor = vscode.window.activeTextEditor!;
      await editor.edit((builder) =>
        builder.insert(new vscode.Position(0, 0), 'abc\nabcd\nabcdefgh\nabcdefghij'),
      );
      editor.selections = [new vscode.Selection(0, 0, 0, 0)];
      ModeHandlerMap.clear();
      const [modeHandler] = await ModeHandlerMap.getOrCreate(editor);
      await modeHandler.handleMultipleKeyEvents(['$']);

      // Like VS Code's own Ctrl+Alt+Down, which doesn't go through VSCodeVim
      editor.selections = [new vscode.Selection(0, 2, 0, 2), new vscode.Selection(1, 2, 1, 2)];
      await modeHandler.handleSelectionChange({
        textEditor: editor,
        selections: editor.selections,
        kind: vscode.TextEditorSelectionChangeKind.Keyboard,
      });
      // Let any selection change VSCodeVim queued for itself run first
      await new Promise<void>((resolve) => taskQueue.enqueueTask(async () => resolve()));

      await modeHandler.handleMultipleKeyEvents(['j', 'j']);
      assert.deepStrictEqual(
        modeHandler.vimState.cursors.all.map(({ stop }) => [stop.line, stop.character]),
        [
          [2, 7],
          [3, 2],
        ],
      );
    });

    newTest({
      title: '$ then j keeps every cursor at the end of the line',
      start: ['a|b', 'abcd', '|abc', 'ab'],
      keysPressed: '$j',
      end: ['ab', 'abc|d', 'abc', 'a|b'],
    });
  });

  suite('Macros', () => {
    newTest({
      title: 'Can record and play macros with multiple cursors',
      start: ['|one', '|two', '|three'],
      keysPressed: 'qx' + 'A!' + '<Esc>' + 'q' + '2@x',
      end: ['one!!|!', 'two!!|!', 'three!!|!'],
    });
  });

  suite('Undo/redo', () => {
    newTest({
      title: 'Can undo with multiple cursors',
      start: ['|one', '|two', '|three'],
      keysPressed: 'l' + 'iXXX<Esc>' + '$' + 'u',
      end: ['o|ne', 't|wo', 't|hree'],
    });
  });

  suite('Delete', () => {
    newTest({
      title: 'x (Normal mode)',
      start: ['|cat', 'c|at', 'ca|t'],
      keysPressed: 'x',
      end: ['|at', 'c|t', 'c|a'],
    });

    // TODO: `D`

    newTest({
      title: 'd (Visual mode)',
      start: ['|cat', 'c|at', 'ca|t'],
      keysPressed: 'vl' + 'd',
      end: ['|t', '|c', 'c|a'],
    });

    // TODO: VisualBlock mode

    newTest({
      title: 'dit on empty tag blocks moves each cursor inside its own tag',
      start: ['<bli|nk></blink>', '<a|></a>'],
      keysPressed: 'dit',
      end: ['<blink>|</blink>', '<a>|</a>'],
    });
  });

  suite('Insert', () => {
    newTest({
      title: 'Typing inserts the text once at each cursor',
      start: ['|one', '|two', '|three'],
      keysPressed: 'iab<Esc>',
      end: ['a|bone', 'a|btwo', 'a|bthree'],
    });

    newTest({
      title: 'Typing ( auto-closes the bracket at each cursor',
      start: ['on|e', 'tw|o'],
      keysPressed: 'A(',
      end: ['one(|)', 'two(|)'],
      endMode: Mode.Insert,
    });

    test('Typing a surrogate pair sent as two keys inserts it once at each cursor', async () => {
      // `newTest` splits keys by code point, so it can't send the two halves separately
      const editor = vscode.window.activeTextEditor!;
      await editor.edit((builder) => builder.insert(new vscode.Position(0, 0), 'one\none'));
      editor.selections = [new vscode.Selection(0, 0, 0, 0), new vscode.Selection(1, 0, 1, 0)];
      ModeHandlerMap.clear();
      const [modeHandler] = await ModeHandlerMap.getOrCreate(editor);

      await modeHandler.handleMultipleKeyEvents(['i', '\ud83d', '\ude04', '<Esc>']);
      assertEqualLines(['😄one', '😄one']);
    });
  });

  suite('Operators', () => {
    newTest({
      title: 'y moves each cursor to the start of its own yanked text',
      start: ['foo b|ar', 'foo ba|r'],
      keysPressed: 'yb',
      end: ['foo |bar', 'foo |bar'],
    });

    newTest({
      title: 'gr with an empty register keeps every cursor',
      config: { replaceWithRegister: true },
      start: ['f|oo', 'b|ar'],
      keysPressed: 'grr',
      end: ['f|oo', 'b|ar'],
    });

    newTest({
      title: 'V> indents each line once',
      start: ['|a', '|b'],
      keysPressed: 'V>',
      end: ['  |a', '  |b'],
    });

    newTest({
      title: 'v> indents each line once',
      start: ['|ab', '|cd'],
      keysPressed: 'vl>',
      end: ['  |ab', '  |cd'],
    });

    newTest({
      title: 'V< outdents each line once',
      start: ['    |a', '    |b'],
      keysPressed: 'V<',
      end: ['  |a', '  |b'],
    });
  });

  suite('Replace', () => {
    newTest({
      title: 'r (Normal mode)',
      start: ['|cat', 'c|at', 'ca|t'],
      keysPressed: 'rX',
      end: ['|Xat', 'c|Xt', 'ca|X'],
    });

    newTest({
      title: 'r<CR> (Normal mode) inserts one line break at each cursor',
      start: ['a|bc', 'd|ef'],
      keysPressed: 'r\n',
      end: ['a', '|c', 'd', '|f'],
    });

    newTest({
      title: 'r<Tab> (Normal mode) inserts one tab at each cursor',
      editorOptions: { insertSpaces: false },
      start: ['a|bc', 'd|ef'],
      keysPressed: 'r<tab>',
      end: ['a|\tc', 'd|\tf'],
    });

    newTest({
      title: 'R<Tab> inserts one tab at each cursor',
      editorOptions: { insertSpaces: false },
      start: ['a|bc', 'd|ef'],
      keysPressed: 'R<tab><Esc>',
      end: ['a|\tc', 'd|\tf'],
    });

    newTest({
      title: 'r (Visual mode)',
      start: ['|cat', 'c|at', 'ca|t'],
      keysPressed: 've' + 'rX',
      end: ['|XXX', 'c|XX', 'ca|X'],
    });

    newTest({
      title: 'r (VisualBlock mode)',
      start: ['|ca|t', 'cat', 'cat'],
      keysPressed: '<C-v>jj' + 'rX',
      end: ['|Xa|X', 'XaX', 'XaX'],
    });
  });

  newTest({
    title: 'can add multiple cursors below',
    start: ['|11', '22'],
    steps: [
      {
        keysPressed: process.platform === 'darwin' ? '<D-alt+down>' : '<C-alt+down>',
        end: ['|11', '|22'],
      },
      { keysPressed: 'cw33<Esc>', end: ['3|3', '3|3'] },
    ],
  });

  newTest({
    title: 'can add multiple cursors above',
    start: ['11', '22', '|33'],
    steps: [
      {
        keysPressed: (process.platform === 'darwin' ? '<D-alt+up>' : '<C-alt+up>').repeat(2),
        end: ['|11', '|22', '|33'],
      },
      { keysPressed: 'cw44<Esc>', end: ['4|4', '4|4', '4|4'] },
    ],
  });

  newTest({
    title: 'viwd with multicursors deletes the words and keeps the cursors',
    start: ['|foo dont delete', 'bar', 'dont foo'],
    steps: [
      { keysPressed: 'gbgb<Esc>b', end: ['|foo dont delete', 'bar', 'dont |foo'] },
      { keysPressed: 'viwd', end: ['| dont delete', 'bar', 'dont| '] },
    ],
  });

  newTest({
    title: 'vibd with multicursors deletes the content between brackets and keeps the cursors',
    start: ['[(|foo) asd ]', '[(bar) asd ]', '[(foo) asd ]'],
    steps: [
      { keysPressed: 'gbgb<Esc>b', end: ['[(|foo) asd ]', '[(bar) asd ]', '[(|foo) asd ]'] },
      { keysPressed: 'vibd', end: ['[(|) asd ]', '[(bar) asd ]', '[(|) asd ]'] },
    ],
  });

  newTest({
    title: 'vi[d with multicursors deletes the content between brackets and keeps the cursors',
    start: ['[(|foo) asd ]', '[(bar) asd ]', '[(foo) asd ]'],
    steps: [
      { keysPressed: 'gbgb<Esc>b', end: ['[(|foo) asd ]', '[(bar) asd ]', '[(|foo) asd ]'] },
      { keysPressed: 'vi[d', end: ['[|]', '[(bar) asd ]', '[|]'] },
    ],
  });

  newTest({
    title: 'vitd with multicursors deletes the content between tags and keeps the cursors',
    start: ['<div> |foo bar</div> asd', '<div>foo asd</div>'],
    steps: [
      { keysPressed: 'gbgb<Esc>b', end: ['<div> |foo bar</div> asd', '<div>|foo asd</div>'] },
      { keysPressed: 'vitd', end: ['<div>|</div> asd', '<div>|</div>'] },
    ],
  });

  newTest({
    title: 'Can use "/" search with multicursors',
    start: ['|line 1', 'line 2', 'line 3', 'line 4', 'line 5'],
    keysPressed: '3<C-alt+down>v/ne \nd<Esc>',
    end: ['|e 1', 'e 2', 'e 3', 'e 4', 'line 5'],
  });

  newTest({
    title: 'Can use "?" search with multicursors',
    start: ['line 1', 'line 2', 'line 3', 'line 4', 'line |5'],
    keysPressed: '3<C-alt+up>v?ine\nd<Esc>',
    end: ['line 1', '|l', 'l', 'l', 'l'],
  });
});

suite('Multicursor with remaps', () => {
  setup(async () => {
    await setupWorkspace({
      config: {
        insertModeKeyBindings: [
          {
            before: ['j', 'j', 'k'],
            after: ['<esc>'],
          },
        ],
      },
    });
  });

  newTest({
    title: "Using 'jjk' mapped to '<Esc>' doesn't leave trailing characters",
    start: ['o|ne', 'two'],
    keysPressed: '<C-v>jAfoojjk<Esc>',
    end: ['onfo|oe', 'twfooo'],
  });
});

suite('Multicursor selections', () => {
  setup(async () => {
    await setupWorkspace({
      config: {
        normalModeKeyBindings: [
          {
            before: ['<leader>', 'a', 'f'],
            commands: ['editor.action.smartSelect.grow'],
          },
        ],
        leader: ' ',
      },
    });
  });

  newTest({
    title:
      'Can handle combined multicursor selections without leaving ghost selection changes behind',
    start: ['|this is a test', '1', '2', 'this is another test', '1', '2', '3', '4', '5'],
    keysPressed: 'gbgb<Esc>Vjjj<Esc><Esc>gg afd',
    end: ['| is a test', '1', '2', 'this is another test', '1', '2', '3', '4', '5'],
  });
});
