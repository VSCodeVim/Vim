import * as assert from 'assert';
import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';

import { getAndUpdateModeHandler } from '../../extension';
import { EasyMotion } from '../../src/actions/plugins/easymotion/easymotion';
import { Globals } from '../../src/globals';
import { ModeHandler } from '../../src/mode/modeHandler';
import { Register, RegisterMode } from '../../src/register/register';
import { RecordedState } from '../../src/state/recordedState';
import { VimState } from '../../src/state/vimState';
import { Clipboard } from '../../src/util/clipboard';
import { newTest } from '../testSimplifier';
import {
  assertEqualLines,
  getTestTempDir,
  reloadRegisters,
  setConfig,
  setupWorkspace,
} from '../testUtils';

suite('register', () => {
  let modeHandler: ModeHandler;

  setup(async () => {
    await setupWorkspace();
    modeHandler = (await getAndUpdateModeHandler())!;
  });

  suite('clipboard', () => {
    setup(async () => {
      await Clipboard.Copy('12345');
    });

    newTest({
      title: "Can access '*' (clipboard) register",
      start: ['|one'],
      keysPressed: '"*P',
      end: ['1234|5one'],
    });

    newTest({
      title: "Can access '+' (clipboard) register",
      start: ['|one'],
      keysPressed: '"+P',
      end: ['1234|5one'],
    });
  });

  newTest({
    title: 'Can copy to a register',
    start: ['|one', 'two'],
    keysPressed: '"add"ap',
    end: ['two', '|one'],
  });

  newTest({
    title: 'Can use two registers together',
    start: ['|one', 'two'],
    keysPressed: '"ayyj"byy"ap"bp',
    end: ['one', 'two', 'one', '|two'],
  });

  newTest({
    title: 'Can use black hole register',
    start: ['|asdf', 'qwer'],
    keysPressed: 'yyj"_ddkp',
    end: ['asdf', '|asdf'],
  });

  test('System clipboard works with chinese characters', async () => {
    const testString = '你好';
    await Clipboard.Copy(testString);
    assert.strictEqual(testString, await Clipboard.Paste());

    modeHandler.vimState.editor = vscode.window.activeTextEditor!;

    // Paste from our paste handler
    await modeHandler.handleMultipleKeyEvents(['<Esc>', '"', '*', 'P', 'a']);
    assertEqualLines([testString]);

    // Now try the built in vscode paste
    await vscode.commands.executeCommand('editor.action.clipboardPasteAction');

    // TODO: Not sure why this sleep should be necessary
    await new Promise((resolve) => {
      setTimeout(resolve, 100);
    });

    assertEqualLines([testString + testString]);
  });

  newTest({
    title: "Yank stores text in Register '0'",
    start: ['|test1', 'test2', 'test3'],
    keysPressed: 'yy' + 'j' + 'yy' + 'gg' + 'dd' + '"0P',
    end: ['|test2', 'test2', 'test3'],
  });

  newTest({
    title: "Multiline yank (`[count]yy`) stores text in Register '0'",
    start: ['|test1', 'test2', 'test3'],
    keysPressed: '2yy' + 'dd' + '"0P',
    end: ['|test1', 'test2', 'test2', 'test3'],
  });

  newTest({
    title: "Multiline yank (`[count]Y`) stores text in Register '0'",
    start: ['|test1', 'test2', 'test3'],
    keysPressed: '2Y' + 'dd' + '"0P',
    end: ['|test1', 'test2', 'test2', 'test3'],
  });

  newTest({
    title: "Register '1'-'9' stores delete content",
    start: ['|test1', 'test2', 'test3', ''],
    keysPressed: 'dd' + 'dd' + 'dd' + '"1p' + '"2p' + '"3p',
    end: ['', 'test3', 'test2', '|test1'],
  });

  newTest({
    title: '"A appends linewise text to "a',
    start: ['|test1', 'test2', 'test3'],
    keysPressed: 'vll' + '"ay' + 'jV' + '"Ay' + 'j"ap',
    end: ['test1', 'test2', 'test3', '|tes', 'test2'],
  });

  newTest({
    title: '"A appends character wise text to "a',
    start: ['|test1', 'test2', ''],
    keysPressed: 've' + '"ay' + 'jve' + '"Ay' + 'j"ap',
    end: ['test1', 'test2', 'test1test|2'],
  });

  test('Can put and get to register', async () => {
    const expected = 'text-to-put-on-register';
    const vimState = new VimState(vscode.window.activeTextEditor!, new EasyMotion());
    await vimState.load();
    vimState.recordedState.registerName = '0';

    try {
      Register.put(vimState, expected);
      const actual = await Register.get(vimState.recordedState.registerName);
      assert.strictEqual(actual?.text, expected);
    } catch (err) {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
      assert.fail(err);
    }
  });

  suite('Small delete register (-)', () => {
    newTest({
      title: '`x` sets small delete register',
      start: ['|test1', 'test2', 'test3'],
      keysPressed: '2x' + 'j' + '"-p',
      end: ['st1', 'tt|eest2', 'test3'],
    });

    newTest({
      title: '`Del` sets small delete register',
      start: ['|test1', 'test2', 'test3'],
      keysPressed: '<Del>' + 'j' + '"-p',
      end: ['est1', 't|test2', 'test3'],
    });

    newTest({
      title: '`X` sets small delete register',
      start: ['te|st1', 'test2', 'test3'],
      keysPressed: '2X' + 'j' + '"-p',
      end: ['st1', 'tt|eest2', 'test3'],
    });

    newTest({
      title: '`d$` sets small delete register',
      start: ['te|st1', 'test2', 'test3'],
      keysPressed: 'd$',
      end: ['t|e', 'test2', 'test3'],
      registers: {
        '-': 'st1',
      },
    });

    newTest({
      title: '`dd` does not set small delete register',
      start: ['te|st1', 'test2', 'test3'],
      keysPressed: 'dd',
      end: ['|test2', 'test3'],
      registers: {
        '-': undefined,
      },
    });

    newTest({
      title: 'Small delete register is not set when another register is specified',
      start: ['|test1', 'test2', 'test3'],
      keysPressed: '"xD',
      end: ['|', 'test2', 'test3'],
      registers: {
        '-': undefined,
      },
    });
  });

  newTest({
    title: 'Search register (/) is set by forward search',
    start: ['|Wake up early in Karakatu, Alaska'],
    steps: [
      {
        title: 'changed by forward search',
        keysPressed: '/katu\n',
        end: ['Wake up early in Kara|katu, Alaska'],
        registers: { '/': 'katu' },
      },
      {
        title: "changed even if search doesn't exist",
        keysPressed: '0/notthere\n',
        end: ['|Wake up early in Karakatu, Alaska'],
        registers: { '/': 'notthere' },
      },
      {
        title: 'not changed if search is canceled',
        keysPressed: '0/Alaska<Esc>',
        registers: { '/': 'notthere' },
      },
    ],
  });

  newTest({
    title: 'Search register (/) is set by backward search',
    start: ['Wake up early in Karakatu, Alask|a'],
    steps: [
      {
        title: 'changed by backward search',
        keysPressed: '?katu\n',
        end: ['Wake up early in Kara|katu, Alaska'],
        registers: { '/': 'katu' },
      },
      {
        title: "changed even if search doesn't exist",
        keysPressed: '$?notthere\n',
        end: ['Wake up early in Karakatu, Alask|a'],
        registers: { '/': 'notthere' },
      },
      {
        title: 'not changed if search is canceled',
        keysPressed: '$?Alaska<Esc>',
        registers: { '/': 'notthere' },
      },
    ],
  });

  newTest({
    title: 'Search register (/) is set by star search',
    start: ['|Wake up early in Karakatu, Alaska'],
    steps: [
      { keysPressed: '*', registers: { '/': '\\<Wake\\>' } },
      { keysPressed: 'g*', registers: { '/': 'Wake' } },
      { keysPressed: '#', registers: { '/': '\\<Wake\\>' } },
      { keysPressed: 'g#', registers: { '/': 'Wake' } },
    ],
  });

  test('Command register (:) is set by command line', async () => {
    const command = '%s/old/new/g';
    await modeHandler.handleMultipleKeyEvents((':' + command + '\n').split(''));

    // :reg should not update the command register
    await modeHandler.handleMultipleKeyEvents(':reg\n'.split(''));
    // Close the list of registers that :reg shows, which would otherwise keep the focus
    await vscode.commands.executeCommand('workbench.action.closeQuickOpen');

    const regStr = ((await Register.get(':'))?.text as RecordedState).commandString;
    assert.strictEqual(regStr, command);
  });

  test("'.' register is set only by insertions", async () => {
    const lastInsertion = async () =>
      ((await Register.get('.'))?.text as RecordedState).commandString;

    await modeHandler.handleMultipleKeyEvents(['i', 'f', 'o', 'o', '<Esc>', 'x']);
    assert.strictEqual(await lastInsertion(), 'ifoo<Esc>');

    await modeHandler.handleMultipleKeyEvents(['w', 'c', 'w', 'b', 'a', 'r', '<Esc>']);
    assert.strictEqual(await lastInsertion(), 'cwbar<Esc>');
  });

  test('Read-only registers cannot be written to', async () => {
    await modeHandler.handleMultipleKeyEvents('iShould not be copied'.split('').concat(['<Esc>']));

    Register.setReadonlyRegister('/', 'Expected for /');
    Register.setReadonlyRegister('.', 'Expected for .');
    Register.setReadonlyRegister('%', 'Expected for %');
    Register.setReadonlyRegister(':', 'Expected for :');

    await modeHandler.handleMultipleKeyEvents('"/yy'.split(''));
    await modeHandler.handleMultipleKeyEvents('".yy'.split(''));
    await modeHandler.handleMultipleKeyEvents('"%yy'.split(''));
    await modeHandler.handleMultipleKeyEvents('":yy'.split(''));

    assert.strictEqual((await Register.get('/'))?.text, 'Expected for /');
    assert.strictEqual((await Register.get('.'))?.text, 'Expected for .');
    assert.strictEqual((await Register.get('%'))?.text, 'Expected for %');
    assert.strictEqual((await Register.get(':'))?.text, 'Expected for :');
  });

  suite('Saved registers', () => {
    newTest({
      title: 'Text is still there after a restart',
      start: ['|one', 'two'],
      steps: [
        { keysPressed: '"ayy' + 'jx', end: ['one', '|wo'] },
        { reloadRegisters: true, keysPressed: '"ap' + '"-p', end: ['one', 'wo', 'o|tne'] },
      ],
    });

    test('The last command and insertion are not saved', async () => {
      await modeHandler.handleMultipleKeyEvents(['i', 'f', 'o', 'o', '<Esc>', '"', 'a', 'y', 'y']);
      await modeHandler.handleMultipleKeyEvents(':s/foo/bar\n'.split(''));
      assert.ok(Register.has('.') && Register.has(':'));

      await reloadRegisters();
      assert.deepStrictEqual(
        ['.', ':', 'a'].map((name) => Register.has(name)),
        [false, false, true],
      );
    });

    test('Text saved by version 1.0 is loaded, but not its broken macros', async () => {
      Globals.extensionStoragePath = getTestTempDir();
      await fs.promises.writeFile(
        path.join(getTestTempDir(), '.registers'),
        JSON.stringify({
          version: '1.0',
          registers: [
            ['a', [{ text: 'some text', registerMode: RegisterMode.LineWise }]],
            ['b', [{ text: { actionsRun: [{ keysPressed: ['x'] }] }, registerMode: 0 }]],
            // Only the second cursor has content
            ['c', [null, { text: 'text', registerMode: 0 }]],
          ],
        }),
      );
      await Register.loadFromDisk(true);

      assert.deepStrictEqual(await Register.get('a'), {
        text: 'some text',
        registerMode: RegisterMode.LineWise,
      });
      assert.strictEqual(Register.has('b'), false);

      await reloadRegisters();
      assert.strictEqual((await Register.get('a'))?.text, 'some text');
      assert.strictEqual((await Register.get('c', 1))?.text, 'text');
    });

    test('A macro stops at keys that no longer have an action', async () => {
      await setConfig({ replaceWithRegister: true });
      await modeHandler.handleMultipleKeyEvents('ione two three'.split('').concat('<Esc>', '0'));
      await modeHandler.handleMultipleKeyEvents('yiwwqagriwxqw'.split(''));
      assertEqualLines(['one on three']);

      await reloadRegisters();
      await setConfig({ replaceWithRegister: false });
      await modeHandler.handleMultipleKeyEvents('@a'.split(''));
      assertEqualLines(['one on three']);

      // Keys pressed after that work as usual
      await modeHandler.handleMultipleKeyEvents('x'.split(''));
      assertEqualLines(['one on hree']);
    });
  });
});
