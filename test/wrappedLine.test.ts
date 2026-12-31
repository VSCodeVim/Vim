import * as vscode from 'vscode';

import { Mode } from '../src/mode/mode';
import { newTest } from './testSimplifier';
import { setupWorkspace } from './testUtils';

/** The lines starting with `one` wrap into `one two six `, `ten old cat ` and `dog  ` */
suite('Motions on a wrapped line', () => {
  async function setWordWrap(wordWrap?: string, wordWrapColumn?: number) {
    const config = vscode.workspace.getConfiguration('editor');
    await config.update('wordWrap', wordWrap, vscode.ConfigurationTarget.Global);
    await config.update('wordWrapColumn', wordWrapColumn, vscode.ConfigurationTarget.Global);
  }

  suiteSetup(async () => {
    await setWordWrap('wordWrapColumn', 12);
    await setupWorkspace();
  });

  suiteTeardown(async () => {
    await setWordWrap();
  });

  suite('g$', () => {
    newTest({
      title: 'g$ goes to the last character of the screen line',
      start: ['on|e two six ten old cat dog  ', 'next line'],
      keysPressed: 'g$',
      end: ['one two six| ten old cat dog  ', 'next line'],
    });

    newTest({
      title: 'g$ stays on the last character of the screen line',
      start: ['one two six| ten old cat dog  ', 'next line'],
      keysPressed: 'g$g$',
      end: ['one two six| ten old cat dog  ', 'next line'],
    });

    newTest({
      title: 'g$ from the first character of a screen line',
      start: ['one two six |ten old cat dog  ', 'next line'],
      keysPressed: 'g$',
      end: ['one two six ten old cat| dog  ', 'next line'],
    });

    newTest({
      title: 'g$ on the last screen line goes to the last character of the line',
      start: ['one two six ten old cat d|og  ', 'next line'],
      keysPressed: 'g$',
      end: ['one two six ten old cat dog | ', 'next line'],
    });

    newTest({
      title: 'g$ on a line that does not wrap',
      start: ['|one', 'two'],
      keysPressed: 'g$',
      end: ['on|e', 'two'],
    });

    newTest({
      title: 'g$ on an empty line',
      start: ['one', '|', 'two'],
      keysPressed: 'g$',
      end: ['one', '|', 'two'],
    });

    newTest({
      title: 'g$ with several cursors',
      start: ['|one two six ten old cat dog  ', 'on|e two six ten'],
      keysPressed: 'g$',
      end: ['one two six| ten old cat dog  ', 'one two six| ten'],
    });

    newTest({
      title: '<C-o>g$ stays on the screen line',
      start: ['on|e two six ten old cat dog  ', 'next line'],
      keysPressed: 'i<C-o>g$',
      end: ['one two six| ten old cat dog  ', 'next line'],
      endMode: Mode.Insert,
    });

    newTest({
      title: '<C-o>g$ on the last screen line goes after the last character',
      start: ['one two six ten old cat |dog', 'next line'],
      keysPressed: 'i<C-o>g$',
      end: ['one two six ten old cat dog|', 'next line'],
      endMode: Mode.Insert,
    });

    newTest({
      title: 'dg$ deletes through the last character of the screen line',
      start: ['on|e two six ten old cat dog  ', 'next line'],
      keysPressed: 'dg$',
      end: ['on|ten old cat dog  ', 'next line'],
    });

    newTest({
      title: 'dg$ on the last character of the screen line',
      start: ['one two six| ten old cat dog  ', 'next line'],
      keysPressed: 'dg$',
      end: ['one two six|ten old cat dog  ', 'next line'],
    });

    newTest({
      title: 'dg$ on the last screen line',
      start: ['one two six ten old cat d|og  ', 'next line'],
      keysPressed: 'dg$',
      end: ['one two six ten old cat |d', 'next line'],
    });

    newTest({
      title: 'vg$ selects through the last character of the screen line',
      start: ['on|e two six ten old cat dog  ', 'next line'],
      keysPressed: 'vg$',
      end: ['on[e two six| ]ten old cat dog  ', 'next line'],
      endMode: Mode.Visual,
    });

    newTest({
      title: 'vg$ twice stays on the same screen line',
      start: ['on|e two six ten old cat dog  ', 'next line'],
      keysPressed: 'vg$g$',
      end: ['on[e two six| ]ten old cat dog  ', 'next line'],
      endMode: Mode.Visual,
    });

    newTest({
      title: 'vg$ on the last screen line includes the line break, like v$',
      start: ['one two six ten old cat d|og  ', 'next line'],
      keysPressed: 'vg$d',
      end: ['one two six ten old cat d|next line'],
    });

    newTest({
      title: 'g$ with the anchor on a later screen line',
      start: ['one two six ten ol|d cat dog  ', 'next line'],
      keysPressed: 'vbbbbg$',
      end: ['one two six[| ten old] cat dog  ', 'next line'],
      endMode: Mode.Visual,
    });

    newTest({
      title: 'g$ with the anchor on the first character of the next screen line',
      start: ['one two six |ten old cat dog  ', 'next line'],
      keysPressed: 'vbg$',
      end: ['one two six[| t]en old cat dog  ', 'next line'],
      endMode: Mode.Visual,
    });

    newTest({
      title: 'g$ with the anchor earlier on the same screen line',
      start: ['one two six ten| old cat dog  ', 'next line'],
      keysPressed: 'vhhg$d',
      end: ['one two six ten|dog  ', 'next line'],
    });

    newTest({
      title: '<C-v>g$ selects through the last character of the screen line',
      start: ['on|e two six ten old cat dog  ', 'next line'],
      keysPressed: '<C-v>g$d',
      end: ['on|ten old cat dog  ', 'next line'],
    });
  });

  suite('g_', () => {
    newTest({
      title: 'g_ goes to the last non-blank character of the whole line',
      start: ['on|e two six ten old cat dog  ', 'next line'],
      keysPressed: 'g_',
      end: ['one two six ten old cat do|g  ', 'next line'],
    });

    newTest({
      title: '<C-o>g_ goes before the last non-blank character',
      start: ['on|e two six ten old cat dog  ', 'next line'],
      keysPressed: 'i<C-o>g_',
      end: ['one two six ten old cat do|g  ', 'next line'],
      endMode: Mode.Insert,
    });

    newTest({
      title: 'g_ with several cursors',
      start: ['|one two six ten old cat dog  ', 'on|e two six ten'],
      keysPressed: 'g_',
      end: ['one two six ten old cat do|g  ', 'one two six te|n'],
    });

    newTest({
      title: 'dg_ deletes through the last non-blank character',
      start: ['on|e two six ten old cat dog  ', 'next line'],
      keysPressed: 'dg_',
      end: ['on|  ', 'next line'],
    });

    newTest({
      title: 'vg_ selects through the last non-blank character',
      start: ['on|e two six ten old cat dog  ', 'next line'],
      keysPressed: 'vg_',
      end: ['on[e two six ten old cat do|g]  ', 'next line'],
      endMode: Mode.Visual,
    });

    newTest({
      title: '[count]g_ counts lines, not screen lines',
      start: ['on|e two six ten old cat dog  ', 'next line  '],
      keysPressed: '2g_',
      end: ['one two six ten old cat dog  ', 'next lin|e  '],
    });
  });
});
