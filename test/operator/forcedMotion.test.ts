import { Mode } from '../../src/mode/mode';
import { newTest } from '../testSimplifier';
import { setupWorkspace } from '../testUtils';

suite('Forcing a motion to be characterwise or linewise', () => {
  suiteSetup(setupWorkspace);

  suite('v makes an exclusive motion inclusive', () => {
    newTest({
      title: 'dvb',
      start: ['one two th|ree'],
      keysPressed: 'dvb',
      end: ['one two |ee'],
    });

    newTest({
      title: 'dvw',
      start: ['one t|wo three'],
      keysPressed: 'dvw',
      end: ['one t|hree'],
    });

    newTest({
      title: 'dvh',
      start: ['one t|wo three'],
      keysPressed: 'dvh',
      end: ['one |o three'],
    });

    newTest({
      title: 'dvF',
      start: ['one two th|ree'],
      keysPressed: 'dvFo',
      end: ['one tw|ee'],
    });

    newTest({
      title: 'dv0',
      start: ['one two th|ree'],
      keysPressed: 'dv0',
      end: ['|ee'],
    });

    newTest({
      title: 'dv/',
      start: ['one t|wo foo'],
      keysPressed: 'dv/foo\n',
      end: ['one t|oo'],
    });

    newTest({
      title: 'dv}',
      start: ['a|a', 'b', '', 'c'],
      keysPressed: 'dv}',
      end: ['|a', 'c'],
    });

    newTest({
      title: 'dv{',
      start: ['x', '', 'a', 'b|b', 'c'],
      keysPressed: 'dv{',
      end: ['x', '|', 'c'],
    });

    newTest({
      title: 'dvi" also deletes the closing quote',
      start: ['x "a|b" y'],
      keysPressed: 'dvi"',
      end: ['x "| y'],
    });

    newTest({
      title: 'dv[(',
      start: ['a (b c| d) e'],
      keysPressed: 'dv[(',
      end: ['a |d) e'],
    });

    newTest({
      title: 'dv]} to a bracket in the first column',
      start: ['{', '  a|bc', '}'],
      keysPressed: 'dv]}',
      end: ['{', '  |a'],
    });
  });

  suite('v makes an inclusive motion exclusive', () => {
    newTest({
      title: 'dve',
      start: ['one t|wo three'],
      keysPressed: 'dve',
      end: ['one t|o three'],
    });

    newTest({
      title: 'dv$',
      start: ['one t|wo three'],
      keysPressed: 'dv$',
      end: ['one t|e'],
    });

    newTest({
      title: 'dvw on the last word of a line',
      start: ['one two t|hree', 'four'],
      keysPressed: 'dvw',
      end: ['one two t|e', 'four'],
    });

    newTest({
      title: 'dvW on the last word of a line',
      start: ['one t|wo', 'three'],
      keysPressed: 'dvW',
      end: ['one t|o', 'three'],
    });

    newTest({
      title: 'dvW on an empty line',
      start: ['a', '|', 'b c'],
      keysPressed: 'dvW',
      end: ['a', '| c'],
    });

    newTest({
      title: 'dv2$ to an empty line keeps the line break',
      start: ['a|b', '', 'c'],
      keysPressed: 'dv2$',
      end: ['|a', '', 'c'],
    });

    newTest({
      title: 'dvt',
      start: ['one t|wo three'],
      keysPressed: 'dvtr',
      end: ['one t|hree'],
    });

    newTest({
      title: 'dv; after f',
      start: ['a t|b xb xb'],
      keysPressed: 'fbdv;',
      end: ['a tb x|b'],
    });

    newTest({
      title: 'dv; after F',
      start: ['a tb xb x|b'],
      keysPressed: 'Fbdv;',
      end: ['a t| xb'],
    });

    newTest({
      title: 'dv%',
      start: ['one t|wo (a b) c'],
      keysPressed: 'dv%',
      end: ['one t|) c'],
    });

    newTest({
      title: 'dv% to a bracket in the first column stops at the end of the line above',
      start: ['x |{', 'bb', '} y'],
      keysPressed: 'dv%',
      end: ['x| ', '} y'],
    });

    newTest({
      title: 'dvge',
      start: ['one two thr|ee'],
      keysPressed: 'dvge',
      end: ['one tw|ee'],
    });

    newTest({
      title: 'dvi(',
      start: ['one (a| b) c'],
      keysPressed: 'dvi(',
      end: ['one (|b) c'],
    });

    newTest({
      title: 'cvw, which acts like cve',
      start: ['one t|wo three'],
      keysPressed: 'cvwX',
      end: ['one tX|o three'],
      endMode: Mode.Insert,
    });

    newTest({
      title: 'cvw on whitespace, where w stays exclusive',
      start: ['one two| three'],
      keysPressed: 'cvwX',
      end: ['one twoX|hree'],
      endMode: Mode.Insert,
    });
  });

  suite('v makes a linewise motion exclusive', () => {
    newTest({
      title: 'dvj',
      start: ['one two', 'thr|ee four', 'five six'],
      keysPressed: 'dvj',
      end: ['one two', 'thr|e six'],
    });

    newTest({
      title: 'dvj onto a shorter line',
      start: ['three| four', 'five'],
      keysPressed: 'dvj',
      end: ['three|e'],
    });

    newTest({
      title: 'dvj goes to the column the cursor would move to',
      start: ['abc|def', 'a', 'abcdef'],
      keysPressed: 'jdvj',
      end: ['abcdef', '|def'],
    });

    newTest({
      title: 'dvj after $',
      start: ['a|bc', 'abcdef'],
      keysPressed: '$dvj',
      end: ['ab|f'],
    });

    newTest({
      title: 'dvk after $',
      start: ['abcdef', 'a|bc'],
      keysPressed: '$dvk',
      end: ['abcde|c'],
    });

    newTest({
      title: 'dvk',
      start: ['one two', 'thr|ee four', 'five'],
      keysPressed: 'dvk',
      end: ['one|ee four', 'five'],
    });

    newTest({
      title: 'dvG',
      start: ['on|e two', 'three', '  five'],
      keysPressed: 'dvG',
      end: ['on|five'],
    });

    newTest({
      title: 'dvj from the first column deletes the whole line',
      start: ['one two', '|three', 'five'],
      keysPressed: 'dvj',
      end: ['one two', '|five'],
    });

    newTest({
      title: 'dvj to an empty line keeps the line break',
      start: ['one| two', '', 'three'],
      keysPressed: 'dvj',
      end: ['on|e', '', 'three'],
    });

    newTest({
      title: 'dvip',
      start: ['|aaa', 'bbb', 'ccc'],
      keysPressed: 'dvip',
      end: ['|ccc'],
    });
  });

  suite('v leaving nothing to operate on', () => {
    newTest({
      title: 'dvl on the last character of a line does nothing',
      start: ['one', '|a', 'two'],
      keysPressed: 'dvl',
      end: ['one', '|a', 'two'],
    });

    newTest({
      title: 'dviw on a word of one character does nothing',
      start: ['one |a two'],
      keysPressed: 'dviw',
      end: ['one |a two'],
    });

    newTest({
      title: 'dvi( on empty brackets does nothing',
      start: ['foo(|)'],
      keysPressed: 'dvi(',
      end: ['foo(|)'],
    });

    newTest({
      title: 'cvl on the last character of a line only enters Insert mode',
      start: ['one', '|a', 'two'],
      keysPressed: 'cvlX',
      end: ['one', 'X|a', 'two'],
      endMode: Mode.Insert,
    });

    newTest({
      title: 'cvi( on one character with the cursor before the brackets',
      start: ['|foo (a)'],
      keysPressed: 'cvi(XY',
      end: ['foo (XY|a)'],
      endMode: Mode.Insert,
    });
  });

  suite('V makes a motion linewise', () => {
    newTest({
      title: 'dVw',
      start: ['one two', 'th|ree four', 'five'],
      keysPressed: 'dVw',
      end: ['one two', '|five'],
    });

    newTest({
      title: 'dVb',
      start: ['one two', 'th|ree four', 'five'],
      keysPressed: 'dVb',
      end: ['one two', '|five'],
    });

    newTest({
      title: 'dVj, which already is linewise',
      start: ['one two', 'th|ree four', 'five'],
      keysPressed: 'dVj',
      end: ['|one two'],
    });

    newTest({
      title: 'dVi( over several lines',
      start: ['a', 'b (c| d', 'e) f', 'g'],
      keysPressed: 'dVi(',
      end: ['a', '|g'],
    });

    newTest({
      title: 'dVi( with the cursor before the brackets',
      start: ['|foo (bar)', 'hello world'],
      keysPressed: 'dVi(',
      end: ['|hello world'],
    });

    newTest({
      title: 'dV]}',
      start: ['x', '{', '  a|bc', '}', 'y'],
      keysPressed: 'dV]}',
      end: ['x', '{', '|y'],
    });

    newTest({
      title: 'dV} includes the blank line',
      start: ['a|a', 'b', '', 'c'],
      keysPressed: 'dV}',
      end: ['|c'],
    });

    newTest({
      title: 'dVap includes the blank line',
      start: ['a', '|b', '', 'c'],
      keysPressed: 'dVap',
      end: ['|c'],
    });

    newTest({
      title: 'dVi( with the brackets on their own lines',
      start: ['x', '(', '  f|oo', ')', 'y'],
      keysPressed: 'dVi(',
      end: ['x', '(', '|y'],
    });

    newTest({
      title: 'dVii',
      start: ['if x:', '  |a', '  b', 'done'],
      keysPressed: 'dVii',
      end: ['if x:', '|done'],
    });

    newTest({
      title: 'yVw yanks a line',
      start: ['one t|wo three'],
      keysPressed: 'yVwp',
      end: ['one two three', '|one two three'],
    });
  });

  newTest({
    title: 'Works with other operators',
    start: ['one two th|ree'],
    keysPressed: 'gUvb',
    end: ['one two |THRee'],
  });

  for (const keysPressed of ['2dvb', 'd2vb', 'dv2b']) {
    newTest({
      title: `${keysPressed} deletes two words back`,
      start: ['one two three four| five'],
      keysPressed,
      end: ['one two |five'],
    });
  }

  newTest({
    title: 'Counts before and after v are multiplied',
    start: ['a b c d e f g| h'],
    keysPressed: 'd2v3b',
    end: ['a |h'],
  });

  newTest({
    title: 'The last of several v and V wins',
    start: ['one t|wo three', 'four'],
    steps: [
      { keysPressed: 'dVve', end: ['one t|o three', 'four'] },
      { keysPressed: 'dvVe', end: ['|four'] },
    ],
  });

  newTest({
    title: 'Can be repeated with .',
    start: ['one two th|ree foo'],
    keysPressed: 'dvb.',
    end: ['one |e foo'],
  });

  newTest({
    title: 'Works with multiple cursors',
    start: ['one tw|o', 'one tw|o'],
    keysPressed: 'dvb',
    end: ['one| ', 'one| '],
  });

  newTest({
    title: 'dvb after <C-o> at the end of a line',
    start: ['foo ba|r'],
    keysPressed: 'A<C-o>dvb',
    end: ['foo |'],
    endMode: Mode.Insert,
  });

  newTest({
    title: 'cvw with one cursor on a word and one on whitespace',
    start: ['|two three', 'one| two'],
    keysPressed: 'cvwX',
    end: ['X|o three', 'oneX|wo'],
    endMode: Mode.Insert,
  });

  newTest({
    title: 'dvh deletes a whole surrogate pair before the cursor',
    start: ['a😀|b c'],
    keysPressed: 'dvh',
    end: ['a| c'],
  });

  newTest({
    title: 'dv$ keeps a whole surrogate pair at the end of the line',
    start: ['a |b😀'],
    keysPressed: 'dv$',
    end: ['a |😀'],
  });

  newTest({
    title: '<Esc> after v cancels the operator',
    start: ['one t|wo three'],
    keysPressed: 'dv<Esc>x',
    end: ['one t|o three'],
  });
});
