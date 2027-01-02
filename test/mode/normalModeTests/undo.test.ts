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

    newTest({
      title: '<C-o> in Insert mode creates undo point',
      start: ['|'],
      keysPressed: 'i' + 'abc' + '<C-o>0' + 'def' + '<Esc>' + 'u',
      end: ['|abc'],
    });

    newTest({
      title: "'u' with nothing to undo",
      start: ['a|bc'],
      keysPressed: 'u',
      end: ['a|bc'],
      statusBar: 'Already at oldest change',
    });

    newTest({
      title: "'u' with a count larger than the history undoes everything",
      start: ['|'],
      keysPressed: 'iabc<Esc>adef<Esc>' + '5u',
      end: ['|'],
    });

    newTest({
      title: 'A change after undo discards what could be redone',
      start: ['|'],
      keysPressed: 'iabc<Esc>adef<Esc>' + 'u' + 'x' + '<C-r>',
      end: ['a|b'],
      statusBar: 'Already at newest change',
    });

    newTest({
      title: "'.' after 'u' repeats the undone change",
      start: ['one |two three'],
      keysPressed: 'dw' + 'u' + '.',
      end: ['one |three'],
    });

    newTest({
      title: 'Undo restores marks',
      start: ['a', 'b', '|c'],
      keysPressed: 'ma' + 'gg' + 'dd' + 'u' + "'a",
      end: ['a', 'b', '|c'],
    });

    newTest({
      title: 'Undo with multiple cursors',
      start: ['a|bc', 'a|bc'],
      keysPressed: 'x' + 'u',
      end: ['a|bc', 'a|bc'],
    });

    newTest({
      title: 'Undo VisualBlock insert',
      start: ['a|bc', 'abc', 'abc'],
      keysPressed: '<C-v>jj' + 'Ifoo<Esc>' + 'u',
      end: ['a|bc', 'abc', 'abc'],
    });

    suite('Cursor position', () => {
      newTest({
        title: "Undo 'o'",
        start: ['a|bc', 'def'],
        keysPressed: 'oxyz<Esc>' + 'u',
        end: ['a|bc', 'def'],
      });

      newTest({
        title: "Undo 'O'",
        start: ['a|bc', 'def'],
        keysPressed: 'Oxyz<Esc>' + 'u',
        end: ['a|bc', 'def'],
      });

      newTest({
        title: "Undo linewise 'p'",
        start: ['a|bc', 'def'],
        keysPressed: 'yyj' + 'p' + 'u',
        end: ['abc', 'd|ef'],
      });

      newTest({
        title: "Undo linewise 'P'",
        start: ['a|bc', 'def'],
        keysPressed: 'yyj' + 'P' + 'u',
        end: ['abc', 'd|ef'],
      });

      newTest({
        title: "Undo characterwise 'p'",
        start: ['a|bc def'],
        keysPressed: 'yiw$' + 'p' + 'u',
        end: ['abc de|f'],
      });

      newTest({
        title: "Undo 'J' with a count",
        start: ['a|b', 'c', 'd', 'e'],
        keysPressed: '3J' + 'u',
        end: ['a|b', 'c', 'd', 'e'],
      });

      // Vim's cursor after undoing a linewise change follows from how its undo saves lines rather
      // than one rule: `cc`, `S` and `guu` go to the first non-blank, `Vc` to column 0, `cj` and
      // `cip` to the second line, and Vim and Neovim disagree on `dd`
      newTestSkip({
        title: "Undo 'cc'",
        start: ['  ab|cd'],
        keysPressed: 'ccx<Esc>' + 'u',
        end: ['  |abcd'],
      });

      newTest({
        title: "Undo 'dd' on the last line",
        start: ['a', 'b', '|c'],
        keysPressed: 'dd' + 'u',
        end: ['a', 'b', '|c'],
      });

      newTest({
        title: "Undo '.' on another line",
        start: ['a|bc', 'abc'],
        keysPressed: 'x' + 'j' + '.' + 'u',
        end: ['ac', 'a|bc'],
      });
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
      end: ['ab|c'],
    });

    newTest({
      title: "Can handle 'U' to undo 'U'",
      start: ['|'],
      keysPressed: 'iabc<Esc>UU',
      end: ['|abc'],
    });

    newTest({
      title: "'U' ignores a count",
      start: ['|'],
      keysPressed: 'iabc<Esc>adef<Esc>2U',
      end: ['|'],
    });

    newTest({
      title: "'U' acts on the last changed line after moving away",
      start: ['|abc', 'def'],
      keysPressed: 'Axyz<Esc>' + 'j' + 'U',
      end: ['ab|c', 'def'],
    });

    newTest({
      title: "'U' after 'u'",
      start: ['|'],
      keysPressed: 'iabc<Esc>adef<Esc>' + 'u' + 'U',
      end: ['|'],
    });

    newTest({
      title: "'u' undoes 'U' after 'u'",
      start: ['|'],
      keysPressed: 'iabc<Esc>adef<Esc>' + 'u' + 'U' + 'u',
      end: ['ab|c'],
    });

    newTest({
      title: "'U' after 'u' discards what could be redone",
      start: ['|'],
      keysPressed: 'iabc<Esc>adef<Esc>' + 'u' + 'U' + '<C-r>',
      end: ['|'],
      statusBar: 'Already at newest change',
    });
  });

  suite(':undo and :redo', () => {
    newTest({
      title: ':u',
      start: ['|'],
      keysPressed: 'iabc<Esc>adef<Esc>' + ':u\n',
      end: ['ab|c'],
    });

    newTest({
      title: ':undo',
      start: ['|'],
      keysPressed: 'iabc<Esc>adef<Esc>' + ':undo\n',
      end: ['ab|c'],
    });

    newTest({
      title: ':red',
      start: ['|'],
      keysPressed: 'iabc<Esc>adef<Esc>' + ':u\n' + ':red\n',
      end: ['abc|def'],
    });

    newTest({
      title: ':redo',
      start: ['|'],
      keysPressed: 'iabc<Esc>adef<Esc>' + ':u\n:u\n' + ':redo\n',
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

    newTest({
      title: '<C-r> with a count',
      start: ['|'],
      keysPressed: 'iabc<Esc>adef<Esc>uu' + '2<C-r>',
      end: ['abc|def'],
    });

    newTest({
      title: '<C-r> with nothing to redo',
      start: ['a|bc'],
      keysPressed: '<C-r>',
      end: ['a|bc'],
      statusBar: 'Already at newest change',
    });

    newTest({
      title: "<C-r> puts the cursor where the change was, not where 'u' left it",
      start: ['abc|def'],
      keysPressed: 'x' + 'u' + '0' + '<C-r>',
      end: ['abc|ef'],
    });

    newTest({
      title: "<C-r> of 'dd' after moving away",
      start: ['a', 'b', '|c', 'd'],
      keysPressed: 'dd' + 'u' + 'gg' + '<C-r>',
      end: ['a', 'b', '|d'],
    });
  });
});
