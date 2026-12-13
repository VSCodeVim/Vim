import { newTest, newTestSkip } from '../../testSimplifier';
import { setupWorkspace } from '../../testUtils';

suite('Undo', () => {
  suiteSetup(setupWorkspace);

  suite('u', () => {
    newTest({
      title: 'Undo cursor',
      start: ['|'],
      steps: [
        { keysPressed: 'Iabc<Esc>Idef<Esc>Ighi<Esc>', end: ['gh|idefabc'] },
        { keysPressed: 'u', end: ['|defabc'] },
        { keysPressed: 'u', end: ['|abc'] },
        { keysPressed: 'u', end: ['|'] },
      ],
    });

    newTest({
      title: 'Undo with movement first',
      start: ['|'],
      keysPressed: 'iabc<Esc>adef<Esc>hlhlu',
      end: ['ab|c'],
    });

    newTest({
      title: "Can handle 'u' after :s/abc/def",
      start: ['Xa|bcX'],
      keysPressed: ':s/abc/def/\nu',
      end: ['|XabcX'],
    });

    newTest({
      title: "'u' after :s goes to column 0, not the first non-blank",
      start: ['  xx|abc'],
      keysPressed: ':s/abc/def/\nu',
      end: ['|  xxabc'],
    });

    newTest({
      title: "'u' after :%s goes to the last changed line",
      start: ['abc', 'xx', 'xx|xxx', 'xx', 'zzabc'],
      keysPressed: ':%s/abc/def/\nu',
      end: ['abc', 'xx', 'xxxxx', 'xx', '|zzabc'],
    });

    newTest({
      title: "'u' after :s over a range goes to the last changed line, not the range end",
      start: ['xxxx', 'yyabc', 'qq|qqqq', 'zzzz'],
      keysPressed: ':1,4s/abc/def/\nu',
      end: ['xxxx', '|yyabc', 'qqqqqq', 'zzzz'],
    });

    newTest({
      title: "'u' after :%s that adds lines goes to the last changed line as it was before",
      start: ['a|bc', 'xx', 'abc', 'yy'],
      keysPressed: ':%s/abc/1\\r2/\nu',
      end: ['abc', 'xx', '|abc', 'yy'],
    });

    newTest({
      title: "Can handle 'u' after :s/abc/def twice",
      start: ['Xa|bcX', 'YabcY', 'ZabcZ'],
      keysPressed: ':s/abc/def/\n' + 'j' + ':s/abc/def/\n' + 'u',
      end: ['XdefX', '|YabcY', 'ZabcZ'],
    });

    newTest({
      title: 'Can handle undo delete',
      start: ['one |two three four five'],
      keysPressed: 'dwdwu',
      end: ['one |three four five'],
    });

    newTest({
      title: 'Can handle undo delete twice',
      start: ['one |two three four five'],
      keysPressed: 'dwdwuu',
      end: ['one |two three four five'],
    });

    newTest({
      title: 'Can handle undo delete with count',
      start: ['one |two three four five'],
      keysPressed: 'dwdw2u',
      end: ['one |two three four five'],
    });

    newTest({
      title: 'Undo Visual delete',
      start: ['one |two three four five'],
      keysPressed: 'vww' + 'd' + 'u',
      end: ['one |two three four five'],
    });

    newTest({
      title: 'Undo VisualBlock delete',
      start: ['one two', 'th|ree four', 'five six', 'seven eight'],
      keysPressed: '<C-v>jll' + 'd' + 'u',
      end: ['one two', 'th|ree four', 'five six', 'seven eight'],
    });

    newTest({
      title: 'Undo macro (`Jx`)',
      start: ['ap|ple', 'banana', 'carrot'],
      keysPressed: 'qq' + 'Jx' + 'q' + '@q' + 'u',
      end: ['apple|banana', 'carrot'],
    });

    newTest({
      title: '<Left> in Insert mode creates undo point',
      start: ['Say a |word for '],
      keysPressed:
        'A' + 'Jimmy Brown' + '<left>'.repeat(6) + '<BS>'.repeat(5) + 'Ginger' + '<Esc>' + 'u',
      end: ['Say a word for Jimmy| Brown'],
    });

    newTest({
      title: '<Down> in Insert mode creates undo point',
      start: ['|', '', ''],
      keysPressed: 'i' + 'one' + '<down>' + 'two' + '<down>' + 'three' + '<Esc>' + 'u',
      end: ['one', 'two', '|'],
    });

    newTest({
      title: '<C-g>u in Insert mode creates undo point',
      start: ['|'],
      keysPressed: 'i' + 'one' + '<C-g>u' + ' two' + '<Esc>' + 'u',
      end: ['on|e'],
    });

    newTest({
      title: '<Left> in Replace mode creates undo point',
      start: ['|one_two_three'],
      keysPressed: 'R' + 'ONE' + '<left>' + 'TWO' + '<Esc>' + 'u',
      end: ['ON|E_two_three'],
    });

    newTest({
      title: '<Down> in Replace mode creates undo point',
      start: ['|one', 'two', 'three'],
      keysPressed: 'R' + 'ONE' + '<down>' + 'TWO' + '<Esc>' + 'u',
      end: ['ONE', 'tw|o', 'three'],
    });

    newTest({
      title: '<C-g>u in Replace mode creates undo point',
      start: ['|ABCDEF'],
      keysPressed: 'R' + '123' + '<C-g>u' + '456' + '<Esc>' + 'u',
      end: ['123|DEF'],
    });

    // TODO: Make change X, git revert, make change Y, undo
    // TODO: Test interaction with VS Code's native undo
  });

  suite('U', () => {
    newTest({
      title: "Can handle 'U'",
      start: ['|'],
      keysPressed: 'iabc<Esc>U',
      end: ['|'],
    });

    newTest({
      title: "Can handle 'U' for multiple changes",
      start: ['|'],
      keysPressed: 'idef<Esc>aghi<Esc>U',
      end: ['|'],
    });

    newTest({
      title: "Can handle 'U' for new line below",
      start: ['|'],
      keysPressed: 'iabc<Esc>odef<Esc>U',
      end: ['abc', '|'],
    });

    newTestSkip({
      title: "Can handle 'U' for new line above",
      start: ['|'],
      keysPressed: 'iabc<Esc>Odef<Esc>U',
      end: ['|', 'abc'],
    });

    newTest({
      title: "Can handle 'U' for consecutive changes only",
      start: ['|'],
      keysPressed: 'iabc<Esc>odef<Esc>kAghi<Esc>U',
      end: ['ab|c', 'def'],
    });

    newTest({
      title: "Can handle 'u' to undo 'U'",
      start: ['|'],
      keysPressed: 'iabc<Esc>Uu',
      end: ['|abc'],
    });

    newTest({
      title: "Can handle 'U' to undo 'U'",
      start: ['|'],
      keysPressed: 'iabc<Esc>UU',
      end: ['|abc'],
    });
  });

  suite('Redo', () => {
    newTest({
      title: 'Can handle undo delete with count and redo',
      start: ['one |two three four five'],
      keysPressed: 'dwdw2u<C-r>',
      end: ['one |three four five'],
    });

    newTest({
      title: 'Undo and redo insertions',
      start: ['|'],
      steps: [
        { keysPressed: 'iabc<Esc>adef<Esc>', end: ['abcde|f'] },
        { title: 'undo', keysPressed: 'u', end: ['ab|c'] },
        { title: 'undo', keysPressed: 'u', end: ['|'] },
        { title: 'redo', keysPressed: '<C-r>', end: ['|abc'] },
        { title: 'redo', keysPressed: '<C-r>', end: ['abc|def'] },
      ],
    });

    newTest({
      title: 'Redo',
      start: ['|'],
      keysPressed: 'iabc<Esc>adef<Esc>uuhlhl<C-r><C-r>',
      end: ['abc|def'],
    });
  });
});
