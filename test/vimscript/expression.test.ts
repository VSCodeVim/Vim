import * as assert from 'assert';
import { VimError } from '../../src/error';
import {
  add,
  blob,
  bool,
  dictionary,
  float,
  funcCall,
  int,
  lambda,
  list,
  listExpr,
  multiply,
  negative,
  positive,
  str,
  variable,
} from '../../src/vimscript/expression/build';
import { displayValue } from '../../src/vimscript/expression/displayValue';
import { EvaluationContext } from '../../src/vimscript/expression/evaluate';
import { expressionParser } from '../../src/vimscript/expression/parser';
import { Expression, Value } from '../../src/vimscript/expression/types';
import { newTest } from '../testSimplifier';
import { setupWorkspace } from '../testUtils';

function removeIds(value: Value): unknown {
  // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
  const { id, ...rest } = value as any;
  // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
  const _value: any = { ...rest };

  if (value.type === 'list') {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    _value.items = value.items.map(removeIds);
  } else if (value.type === 'dictionary') {
    const items = new Map<string, unknown>();
    for (const [key, val] of value.items) {
      items.set(key, removeIds(val));
    }
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    _value.items = items;
  }
  return _value;
}

function exprTest(
  input: string,
  asserts: { expr?: Expression } & ({ value?: Value; display?: string } | { error: VimError }),
) {
  test(input, () => {
    if ('error' in asserts) {
      // The error may come from parsing (e.g. a malformed literal) or from evaluating
      assert.throws(
        () => {
          const expression = expressionParser.tryParse(input);
          if (asserts.expr) {
            assert.deepStrictEqual(expression, asserts.expr);
          }
          new EvaluationContext(undefined).evaluate(expression);
        },
        (e: unknown) => {
          assert.deepStrictEqual(e, asserts.error);
          return true;
        },
      );
    } else {
      const expression = expressionParser.tryParse(input);
      if (asserts.expr) {
        assert.deepStrictEqual(expression, asserts.expr);
      }
      if (asserts.value !== undefined) {
        const ctx = new EvaluationContext(undefined);
        assert.deepStrictEqual(removeIds(ctx.evaluate(expression)), removeIds(asserts.value));
      }
      if (asserts.display !== undefined) {
        const ctx = new EvaluationContext(undefined);
        assert.deepStrictEqual(displayValue(ctx.evaluate(expression)), asserts.display);
      }
    }
  });
}

suite('Vimscript expressions', () => {
  suite('Parse & evaluate expression', () => {
    suite('Numbers', () => {
      exprTest('0', { expr: int(0) });
      exprTest('123', { expr: int(123) });

      // Hexadecimal
      exprTest('0xff', { expr: int(255) });
      exprTest('0Xff', { expr: int(255) });

      // Binary
      exprTest('0b01111', { expr: int(15) });
      exprTest('0B01111', { expr: int(15) });

      // Octal
      exprTest('012345', { expr: int(5349) });

      // Looks like octal, but is not (has 8 or 9 as digit)
      exprTest('012345678', { expr: int(12345678) });

      exprTest('-47', { expr: negative(int(47)), value: int(-47) });
      exprTest('--47', { expr: negative(negative(int(47))), value: int(47) });
      exprTest('+47', { expr: positive(int(47)), value: int(47) });
    });

    suite('Floats', () => {
      exprTest('1.2', { expr: float(1.2) });
      exprTest('0.583', { expr: float(0.583) });
      exprTest('-5.3', { expr: negative(float(5.3)), value: float(-5.3) });
      exprTest('-5.3', { expr: negative(float(5.3)), value: float(-5.3) });

      exprTest('1.23e5', { expr: float(123000) });
      exprTest('-4.56E-3', { expr: negative(float(0.00456)) });
      exprTest('0.424e0', { expr: float(0.424) });
      exprTest('1.1e1', { expr: float(11) });
      exprTest('4.940656e-324', { expr: float(5e-324) });

      // By default, 6 decimal places when displayed (:help floating-point-precision)
      exprTest('0.123456789', { expr: float(0.123456789), display: '0.123457' });
    });

    suite('Strings', () => {
      exprTest('""', { expr: str('') });
      exprTest('"\\""', { expr: str('"') });
      exprTest('"one\\ntwo\\tthree"', { expr: str('one\ntwo\tthree') });
      exprTest('"\\\\"', { expr: str('\\') }); // "\\" -> single backslash
      exprTest('"\\n"', { expr: str('\n') });
      exprTest('"\\t"', { expr: str('\t') });
      exprTest('"hello world"', { expr: str('hello world') });
      exprTest('"abc', { error: VimError.MissingDoubleQuote('"abc') });
      exprTest('"\\', { error: VimError.MissingDoubleQuote('"\\') });
      exprTest('"a\\"', { error: VimError.MissingDoubleQuote('"a\\"') });
      exprTest('[1, "a', { error: VimError.MissingDoubleQuote('"a') });
    });

    suite('Literal strings', () => {
      exprTest("''", { expr: str('') });
      exprTest("''''", { expr: str("'") });
      exprTest("'one two three'", { expr: str('one two three') });
      exprTest("'one ''two'' three'", { expr: str("one 'two' three") });
      exprTest("'one\\ntwo\\tthree'", { expr: str('one\\ntwo\\tthree') });
      exprTest("'abc", { error: VimError.MissingSingleQuote("'abc") });
      exprTest("'it''s", { error: VimError.MissingSingleQuote("'it''s") });
    });

    suite('Blobs', () => {
      exprTest('0z', {
        value: blob(new Uint8Array([])),
      });
      exprTest('0zabcd', {
        value: blob(new Uint8Array([171, 205])),
      });
      exprTest('0ZABCD', {
        value: blob(new Uint8Array([171, 205])),
      });
      exprTest('0zAB.CD', {
        value: blob(new Uint8Array([171, 205])),
      });
      exprTest('0z0123456789', {
        value: blob(new Uint8Array([0x01, 0x23, 0x45, 0x67, 0x89])),
      });
      exprTest('0zabc', {
        error: VimError.BlobLiteralShouldHaveAnEvenNumberOfHexCharacters(),
      });
    });

    suite('Option', () => {
      exprTest('&wrapscan', {
        expr: {
          type: 'option',
          scope: undefined,
          name: 'wrapscan',
        },
      });
      exprTest('&g:wrapscan', {
        expr: {
          type: 'option',
          scope: 'g',
          name: 'wrapscan',
        },
      });
      exprTest('&l:wrapscan', {
        expr: {
          type: 'option',
          scope: 'l',
          name: 'wrapscan',
        },
      });
    });

    suite('List', () => {
      exprTest('[1,2,3]', { expr: listExpr([int(1), int(2), int(3)]) });
      exprTest('[1,2,3,]', { expr: listExpr([int(1), int(2), int(3)]) });
      exprTest('[   1   ,   2   ,   3   ]', { expr: listExpr([int(1), int(2), int(3)]) });
      exprTest('[-1,7*8,3]', {
        expr: listExpr([negative(int(1)), multiply(int(7), int(8)), int(3)]),
      });
      exprTest('[[1,2],[3,4]]', {
        expr: listExpr([listExpr([int(1), int(2)]), listExpr([int(3), int(4)])]),
      });
    });

    suite('Index', () => {
      exprTest("'xyz'[0]", {
        expr: {
          type: 'index',
          expression: str('xyz'),
          index: int(0),
        },
        value: str('x'),
      });

      exprTest("'xyz'[1]", {
        value: str('y'),
      });

      exprTest("'xyz'[0][1]", {
        expr: {
          type: 'index',
          expression: {
            type: 'index',
            expression: str('xyz'),
            index: int(0),
          },
          index: int(1),
        },
      });

      exprTest("['a','b','c'][1]", { value: str('b') });
      exprTest("['a','b','c'][-1]", { value: str('c') });
      exprTest("['a','b','c'][-3]", { value: str('a') });
      exprTest("['a','b','c'][3]", { error: VimError.ListIndexOutOfRange(3) });
      exprTest("['a','b','c'][-4]", { error: VimError.ListIndexOutOfRange(-4) });

      exprTest("#{one: 1, two: 2, three: 3}['one']", { value: int(1) });
      exprTest("#{one: 1, two: 2, three: 3}['two']", { value: int(2) });
      exprTest("#{one: 1, two: 2, three: 3}['three']", { value: int(3) });
      exprTest("#{one: 1, two: 2, three: 3}['four']", {
        error: VimError.KeyNotPresentInDictionary('four'),
      });

      exprTest('0zABCD[0]', { value: int(171) });
      exprTest('0zABCD[1]', { value: int(205) });
      exprTest('0zABCD[-1]', { value: int(205) });
      exprTest('0zABCD[2]', { error: VimError.BlobIndexOutOfRange(2) });
      // Like Vim, report the index after counting from the end
      exprTest('0zABCD[-3]', { error: VimError.BlobIndexOutOfRange(-1) });
    });

    suite('Entry', () => {
      exprTest('#{one: 1, two: 2, three: 3}.one', { value: int(1) });
      exprTest('#{one: 1, two: 2, three: 3}.two', { value: int(2) });
      exprTest('#{one: 1, two: 2, three: 3}.three', { value: int(3) });
      exprTest('#{one: 1, two: 2, three: 3}.four', {
        error: VimError.KeyNotPresentInDictionary('four'),
      });
    });

    suite('Slice', () => {
      suite('String', () => {
        exprTest("'abcde'[2:3]", {
          expr: {
            type: 'slice',
            expression: str('abcde'),
            start: int(2),
            end: int(3),
          },
          value: str('cd'),
        });

        exprTest("'abcde'[2:]", {
          expr: {
            type: 'slice',
            expression: str('abcde'),
            start: int(2),
            end: undefined,
          },
          value: str('cde'),
        });

        exprTest("'abcde'[:3]", {
          expr: {
            type: 'slice',
            expression: str('abcde'),
            start: undefined,
            end: int(3),
          },
          value: str('abcd'),
        });

        exprTest("'abcde'[-4:-2]", {
          expr: {
            type: 'slice',
            expression: str('abcde'),
            start: negative(int(4)),
            end: negative(int(2)),
          },
          value: str('bcd'),
        });

        exprTest("'abcde'[-2:-4]", {
          expr: {
            type: 'slice',
            expression: str('abcde'),
            start: negative(int(2)),
            end: negative(int(4)),
          },
          value: str(''),
        });

        exprTest("'abcde'[:]", {
          expr: {
            type: 'slice',
            expression: str('abcde'),
            start: undefined,
            end: undefined,
          },
          value: str('abcde'),
        });

        exprTest("'abcde'[1:10]", { value: str('bcde') });
        exprTest("'abcde'[-10:]", { value: str('abcde') });
        exprTest("'abcde'[0:-10]", { value: str('') });
        exprTest("'abcde'[-7:-6]", { value: str('') });
      });

      suite('List', () => {
        exprTest('[1,2,3,4,5][2:3]', {
          expr: {
            type: 'slice',
            expression: listExpr([int(1), int(2), int(3), int(4), int(5)]),
            start: int(2),
            end: int(3),
          },
          value: list([int(3), int(4)]),
        });

        exprTest('[1,2,3,4,5][2:]', {
          expr: {
            type: 'slice',
            expression: listExpr([int(1), int(2), int(3), int(4), int(5)]),
            start: int(2),
            end: undefined,
          },
          value: list([int(3), int(4), int(5)]),
        });

        exprTest('[1,2,3,4,5][:3]', {
          expr: {
            type: 'slice',
            expression: listExpr([int(1), int(2), int(3), int(4), int(5)]),
            start: undefined,
            end: int(3),
          },
          value: list([int(1), int(2), int(3), int(4)]),
        });

        exprTest('[1,2,3,4,5][-4:-2]', {
          expr: {
            type: 'slice',
            expression: listExpr([int(1), int(2), int(3), int(4), int(5)]),
            start: negative(int(4)),
            end: negative(int(2)),
          },
          value: list([int(2), int(3), int(4)]),
        });

        exprTest('[1,2,3,4,5][-2:-4]', {
          expr: {
            type: 'slice',
            expression: listExpr([int(1), int(2), int(3), int(4), int(5)]),
            start: negative(int(2)),
            end: negative(int(4)),
          },
          value: list([]),
        });

        exprTest('[1,2,3,4,5][:]', {
          expr: {
            type: 'slice',
            expression: listExpr([int(1), int(2), int(3), int(4), int(5)]),
            start: undefined,
            end: undefined,
          },
          value: list([int(1), int(2), int(3), int(4), int(5)]),
        });

        exprTest('[1,2,3][1:10]', { value: list([int(2), int(3)]) });
        exprTest('[1,2,3][5:]', { value: list([]) });
        // Unlike a String or Blob, a List is empty when the start is before the first item
        exprTest('[1,2,3][-10:]', { value: list([]) });
        exprTest('[1,2,3][0:-10]', { value: list([]) });
      });

      suite('Blob', () => {
        exprTest('0zDEADBEEF[1:2]', {
          display: '0zADBE',
        });
        exprTest('0zABCD[1:]', { display: '0zCD' });
        exprTest('0zABCD[:]', { display: '0zABCD' });
        exprTest('0zABCD[-1:]', { display: '0zCD' });
        exprTest('0zABCDEF[0:-2]', { display: '0zABCD' });
        exprTest('0zABCD[0:10]', { display: '0zABCD' });
        exprTest('0zABCD[-10:]', { display: '0zABCD' });
        exprTest('0zABCD[5:]', { display: '0z' });
        exprTest('0zABCD[1:0]', { display: '0z' });
      });
    });

    suite('Entry', () => {
      exprTest('dict.one', {
        expr: {
          type: 'entry',
          expression: variable('dict'),
          entryName: 'one',
        },
      });

      exprTest('dict.1', {
        expr: {
          type: 'entry',
          expression: variable('dict'),
          entryName: '1',
        },
      });

      exprTest('dict.1two', {
        expr: {
          type: 'entry',
          expression: variable('dict'),
          entryName: '1two',
        },
      });
    });

    suite('Arithmetic', () => {
      exprTest('5*6', { expr: multiply(int(5), int(6)), value: int(30) });
      exprTest('5*-6', { expr: multiply(int(5), negative(int(6))), value: int(-30) });
      exprTest('12*34*56', {
        expr: multiply(multiply(int(12), int(34)), int(56)),
        value: int(22848),
      });

      exprTest('5/0', { value: int(Infinity) }); // TODO: Neovim returns `v:numbermax`
      exprTest('-5/0', { value: int(-Infinity) }); // TODO: Neovim returns `v:numbermin`
      exprTest('0/0', { value: int(NaN) }); // TODO: Neovim returns `v:numbermax`

      // TODO: Grok what Neovim does with 5/0.0

      exprTest('4/5', { value: int(0) });
      exprTest('4/5.0', { display: '0.8' });
      exprTest('4.0/5', { display: '0.8' });

      exprTest('10 - 3', { value: int(7) });
      exprTest('3 - 10', { value: int(-7) });
      exprTest('10 - 3.0', { display: '7.0' });
      exprTest('1 + 2 + 3', { value: int(6) });
      exprTest('1 + 2 - 3', { value: int(0) });
    });

    suite('Precedence', () => {
      exprTest('23+3*9', { expr: add(int(23), multiply(int(3), int(9))), value: int(50) });
      exprTest('(23+3)*9', { expr: multiply(add(int(23), int(3)), int(9)), value: int(234) });
    });

    suite('Function calls', () => {
      exprTest('getcmdpos()', { expr: funcCall('getcmdpos', []) });
      exprTest('sqrt(9)', { expr: funcCall('sqrt', [int(9)]), value: float(3.0) });
      exprTest('fmod(21,2)', { expr: funcCall('fmod', [int(21), int(2)]) });
      exprTest('fmod(2*10,2)', { expr: funcCall('fmod', [multiply(int(2), int(10)), int(2)]) });
      exprTest('add([1,2,3],4)', {
        expr: funcCall('add', [listExpr([int(1), int(2), int(3)]), int(4)]),
      });
      exprTest('reverse([1,2,3])', {
        expr: funcCall('reverse', [listExpr([int(1), int(2), int(3)])]),
        value: list([int(3), int(2), int(1)]),
      });
    });

    suite('Method calls', () => {
      exprTest('[1,2,3]->reverse()', {
        value: list([int(3), int(2), int(1)]),
      });
      // exprTest('[1,2,3,4,5,6]->filter({x->x%2==0})->map({x->x*10})', {
      //   value: list([int(20), int(40), int(60)]),
      // });
      exprTest('[1,2,3]->map({k,v->v*10})->join("|")', {
        value: str('10|20|30'),
      });
    });

    suite('Lambda', () => {
      exprTest('{x->x}', { expr: lambda(['x'], variable('x')) });
      exprTest('{x,y->x+y}', { expr: lambda(['x', 'y'], add(variable('x'), variable('y'))) });
    });
  });

  suite('Comparisons', () => {
    suite('String equality', () => {
      // 'ignorecase' is on in the test configuration
      exprTest("'abc' == 'Abc'", { value: bool(true) });
      exprTest("'abc' ==# 'Abc'", { value: bool(false) });
      exprTest("'abc' ==? 'Abc'", { value: bool(true) });
      exprTest("{s -> [s ==? 'x', s][1]}('ABC')", { value: str('ABC') });
    });

    suite('Pattern matching', () => {
      exprTest("'apple' =~ '^a.*e$'", { value: bool(true) });
      exprTest("'apple' =~# '^a.*e$'", { value: bool(true) });
      exprTest("'apple' =~# '^A.*E$'", { value: bool(false) });
      exprTest("'apple' =~? '^A.*E$'", { value: bool(true) });
      exprTest("'Apple' =~# 'apple'", { value: bool(false) });
      exprTest("'   ' =~? '\\S'", { value: bool(false) });
      // TODO
    });

    suite('Pattern not-matching', () => {
      exprTest("'apple' !~ '^a.*e$'", { value: bool(false) });
      exprTest("'apple' !~ '^b'", { value: bool(true) });
      exprTest("'foo' !~# '^F'", { value: bool(true) });
      exprTest("'foo' !~? '^F'", { value: bool(false) });
    });

    suite('Numeric comparisons', () => {
      exprTest('1 < 2', { value: bool(true) });
      exprTest('2 < 1', { value: bool(false) });
      exprTest('1 < 1', { value: bool(false) });
      exprTest('1 <= 1', { value: bool(true) });
      exprTest('2 <= 1', { value: bool(false) });
      exprTest('1 <= 2', { value: bool(true) });
      exprTest('2 > 1', { value: bool(true) });
      exprTest('1 > 2', { value: bool(false) });
      exprTest('1 > 1', { value: bool(false) });
      exprTest('2 >= 2', { value: bool(true) });
      exprTest('1 >= 2', { value: bool(false) });
      exprTest('2 >= 1', { value: bool(true) });
      exprTest('1 != 2', { value: bool(true) });
      exprTest('1 != 1', { value: bool(false) });
      exprTest('1.5 < 2.5', { value: bool(true) });
      exprTest('2.5 < 1.5', { value: bool(false) });
      exprTest('1.0 <= 1.0', { value: bool(true) });
      exprTest('1.0 != 2.0', { value: bool(true) });
    });

    suite('Different types', () => {
      exprTest("4 == '4'", { value: bool(true) });
      exprTest("4 is '4'", { value: bool(false) });
      exprTest('0 is []', { value: bool(false) });
      exprTest('0 is {}', { value: bool(false) });
      exprTest('0 isnot 0', { value: bool(false) });
      exprTest('[4] == ["4"]', { value: bool(false) });
      exprTest('3.2 > 3', { value: bool(true) });
      exprTest('5 == [5]', { error: VimError.CanOnlyCompareListWithList() });
      exprTest('[] == {}', { error: VimError.CanOnlyCompareListWithList() });
      exprTest('{} == []', { error: VimError.CanOnlyCompareListWithList() });
      exprTest('{} == 10', { error: VimError.CanOnlyCompareDictionaryWithDictionary() });
      exprTest('0 == 0z00', { error: VimError.CanOnlyCompareBlobWithBlob() });
      exprTest('2 == function("abs")', { value: bool(false) });
      exprTest('function("abs") == 1', { value: bool(false) });
      exprTest('1 is 1.0', { value: bool(false) });
      exprTest('1 == 1.0', { value: bool(true) });
      exprTest("1.0 > 'x'", { error: VimError.UsingAStringAsAFloat() });
      exprTest("'1.0' == 1.0", { error: VimError.UsingAStringAsAFloat() });

      // Like Vim, check for a Blob, then a List, Dictionary, or Funcref
      exprTest('[] == 0z00', { error: VimError.CanOnlyCompareBlobWithBlob() });
      exprTest('0z00 == []', { error: VimError.CanOnlyCompareBlobWithBlob() });
      exprTest('{} == 0z00', { error: VimError.CanOnlyCompareBlobWithBlob() });
      exprTest('0z00 == {}', { error: VimError.CanOnlyCompareBlobWithBlob() });
      exprTest('function("abs") == 0z00', { error: VimError.CanOnlyCompareBlobWithBlob() });
      exprTest('0z00 == function("abs")', { error: VimError.CanOnlyCompareBlobWithBlob() });
      exprTest('function("abs") == []', { error: VimError.CanOnlyCompareListWithList() });
      exprTest('[] == function("abs")', { error: VimError.CanOnlyCompareListWithList() });
      exprTest('function("abs") == {}', {
        error: VimError.CanOnlyCompareDictionaryWithDictionary(),
      });

      exprTest('[] is {}', { value: bool(false) });
      exprTest('[] isnot {}', { value: bool(true) });
      exprTest('{} is 0z00', { value: bool(false) });
      exprTest('function("abs") is 1', { value: bool(false) });

      // Within a List or Dictionary, items of different types are never equal
      exprTest('[1] == [1.0]', { value: bool(false) });
      exprTest('[1.0] == [1]', { value: bool(false) });
      exprTest('[1.0] == [1.0]', { value: bool(true) });
      exprTest("{'a': 1} == {'a': '1'}", { value: bool(false) });
      exprTest("[[1]] == [['1']]", { value: bool(false) });
    });

    suite('Strings', () => {
      // 'ignorecase' is on in the test configuration
      exprTest("'B' > 'a'", { value: bool(true) });
      exprTest("'B' ># 'a'", { value: bool(false) });
      exprTest("'abc' is 'ABC'", { value: bool(true) });
      exprTest("'abc' is# 'ABC'", { value: bool(false) });
      exprTest("'10' < '9'", { value: bool(true) });
      exprTest("10 < '9'", { value: bool(false) });
    });

    suite('Pattern matching non-Strings', () => {
      exprTest('1 =~ 1', { value: bool(true) });
      exprTest("12 =~ '2'", { value: bool(true) });
      // Like Vim, match against the Float as a String
      exprTest("1.5 =~ '1'", { value: bool(true) });
      exprTest('2.0 =~ 1', { value: bool(false) });
      exprTest("1.0 =~ 'x'", { value: bool(false) });
    });

    suite('Lists, Dictionaries, and Blobs', () => {
      exprTest('[1] < [2]', { error: VimError.InvalidOperationForList() });
      exprTest('[1] =~ [1]', { error: VimError.InvalidOperationForList() });
      exprTest('{} > {}', { error: VimError.InvalidOperationForDictionary() });
      exprTest('0z00 > 0z00', { error: VimError.InvalidOperationForBlob() });

      exprTest('[1] != [1]', { value: bool(false) });
      exprTest('[1] is [1]', { value: bool(false) });
      exprTest('[1, 2] == [1]', { value: bool(false) });
      exprTest("['a'] == ['A']", { value: bool(true) });
      exprTest("['a'] ==# ['A']", { value: bool(false) });
      exprTest("{'a': 1} == {'b': 1}", { value: bool(false) });
      exprTest("{'k': 'x'} == {'k': 'X'}", { value: bool(true) });
      exprTest('0z01 == 0z01', { value: bool(true) });
      exprTest('0z01 is 0z01', { value: bool(false) });
      exprTest('0z0102 == 0z01', { value: bool(false) });
    });

    suite('Funcrefs', () => {
      exprTest('function("abs") > function("abs")', {
        error: VimError.InvalidOperationForFuncrefs(),
      });
      exprTest('function("abs") =~ function("abs")', {
        error: VimError.InvalidOperationForFuncrefs(),
      });

      exprTest('function("abs") == function("abs")', { value: bool(true) });
      exprTest('function("abs") == function("acos")', { value: bool(false) });
      exprTest('function("abs") is function("abs")', { value: bool(true) });
      exprTest('function("abs") is function("acos")', { value: bool(false) });

      // A partial (with arguments or a Dictionary) is only identical to itself
      exprTest('function("abs", [1]) == function("abs", [1])', { value: bool(true) });
      exprTest('function("abs", [1]) == function("abs", [2])', { value: bool(false) });
      exprTest('function("abs", [1]) == function("abs")', { value: bool(false) });
      exprTest('function("abs", [1]) is function("abs", [1])', { value: bool(false) });
      exprTest('{f -> f is f}(function("abs", [1]))', { value: bool(true) });
      exprTest('function("abs", {}) == function("abs", {})', { value: bool(true) });
      exprTest('function("abs", {}) == function("abs")', { value: bool(false) });
      exprTest('function("abs", {}) is function("abs", {})', { value: bool(false) });

      exprTest('{-> 1} == {-> 1}', { value: bool(false) });
      exprTest('{f -> f is f}({-> 1})', { value: bool(true) });
    });
  });

  suite('Conversions', () => {
    suite('A stringified number can have only 1 sign in front of it', () => {
      exprTest("+'123'", { value: int(123) });

      exprTest("+'-123'", { value: int(-123) });
      exprTest("+'+123'", { value: int(123) });

      exprTest("+'--123'", { value: int(0) });
      exprTest("+'++123'", { value: int(0) });
      exprTest("+'-+123'", { value: int(0) });
      exprTest("+'+-123'", { value: int(0) });
    });
  });

  suite('Operators', () => {
    suite('Unary', () => {
      suite('!', () => {
        exprTest('!0', { value: int(1) });
        exprTest('!1', { value: int(0) });
        exprTest('!123', { value: int(0) });

        exprTest('!0.0', { value: float(1.0) });
        exprTest('!1.0', { value: float(0.0) });
        exprTest('!123.0', { value: float(0.0) });

        exprTest("!'0'", { value: int(1) });
        exprTest("!'1'", { value: int(0) });
        exprTest("!'xyz'", { value: int(1) });
        exprTest('![]', { error: VimError.UsingAListAsANumber() });
        exprTest('!{}', { error: VimError.UsingADictionaryAsANumber() });
      });

      suite('+', () => {
        exprTest('+5', { value: int(5) });
        exprTest('+-5', { value: int(-5) });

        exprTest('+5.0', { value: float(5) });
        exprTest('+-5.0', { value: float(-5) });

        exprTest("+'5'", { value: int(5) });
        exprTest("+'-5'", { value: int(-5) });
        exprTest("+'xyz'", { value: int(0) });
        exprTest('+[]', { error: VimError.UsingAListAsANumber() });
        exprTest('+{}', { error: VimError.UsingADictionaryAsANumber() });
      });

      suite('-', () => {
        exprTest('-5', { value: int(-5) });
        exprTest('--5', { value: int(5) });

        exprTest('-5.0', { value: float(-5) });
        exprTest('--5.0', { value: float(5) });

        exprTest("-'5'", { value: int(-5) });
        exprTest("-'-5'", { value: int(5) });
        exprTest("-'xyz'", { value: int(-0) });
        exprTest('-[]', { error: VimError.UsingAListAsANumber() });
        exprTest('-{}', { error: VimError.UsingADictionaryAsANumber() });
      });
    });

    suite('Binary', () => {
      exprTest("'123' + '456'", { value: int(579) });
      exprTest("'123' . '456'", { value: str('123456') });
      exprTest("'123' .. '456'", { value: str('123456') });
      exprTest('123 . 456', { value: str('123456') });
      exprTest('123 .. 456', { value: str('123456') });

      suite('%', () => {
        exprTest('75 % 22', { value: int(9) });
        exprTest('75 % -22', { value: int(9) });
        exprTest('-75 % 22', { value: int(-9) });
        exprTest('-75 % -22', { value: int(-9) });

        exprTest('5 % 0', { value: int(0) });
        exprTest('-5 % 0', { value: int(0) });

        exprTest('5.2 % 2.1', { error: VimError.CannotUseModuloWithFloat() });
        exprTest('5.2 % 2', { error: VimError.CannotUseModuloWithFloat() });
        exprTest('5 % 2.1', { error: VimError.CannotUseModuloWithFloat() });
      });
    });
  });

  suite('Builtin functions', () => {
    suite('assert_*', () => {
      const PASS = { value: int(0) };
      const FAIL = { value: int(1) };

      exprTest('assert_equal(1, 1)', PASS);
      exprTest('assert_equal(1, 2)', FAIL);
      exprTest('assert_equal(4, "4")', FAIL);

      exprTest('assert_true(-123)', PASS);
      exprTest('assert_true(0)', FAIL);

      exprTest('assert_false(-123)', FAIL);
      exprTest('assert_false(0)', PASS);

      exprTest('assert_inrange(-123, 123, 4)', PASS);
      exprTest('assert_inrange(-123, 123, -123)', PASS);
      exprTest('assert_inrange(-123, 123, 123)', PASS);
      exprTest('assert_inrange(-123, 123, 123.001)', FAIL);
      exprTest('assert_inrange(-123, 123, -123.001)', FAIL);

      exprTest("assert_match('^f.*o$', 'foo')", PASS);
      exprTest("assert_match('^f.*o$', 'foobar')", FAIL);

      exprTest('assert_report("whatever")', FAIL);

      exprTest('assert_notequal(1, 2)', PASS);
      exprTest('assert_notequal(1, 1)', FAIL);
      exprTest('assert_notequal("abc", "def")', PASS);
      exprTest('assert_notequal("abc", "abc")', FAIL);

      exprTest("assert_notmatch('^f.*o$', 'bar')", PASS);
      exprTest("assert_notmatch('^f.*o$', 'foo')", FAIL);
    });

    suite('add', () => {
      exprTest('add([1,2,3], 4)', { display: '[1, 2, 3, 4]' });
      exprTest('add(add(add([], 1), 2), 3)', { display: '[1, 2, 3]' });

      exprTest('add(0zABCD, 0xEF)', { display: '0zABCDEF' });
    });

    // TODO: byte2line()/line2byte()

    suite('call', () => {
      exprTest('call("abs", [-1])', { value: float(1) });
      exprTest('call(function("abs"), [-1])', { value: float(1) });
      exprTest('call("abs", 1)', { error: VimError.ListRequiredForArgument(2) });
    });

    suite('count', () => {
      exprTest('count([1,2,3,2,3,2,1], 2)', { value: int(3) });
      exprTest('count(["apple", "banana", "Apple", "carrot", "APPLE"], "Apple")', {
        value: int(1),
      });
      exprTest('count(["apple", "banana", "Apple", "carrot", "APPLE"], "Apple", v:true)', {
        value: int(3),
      });
      exprTest('count(["apple", "banana", "Apple", "carrot", "APPLE"], "Apple", v:true, 2)', {
        value: int(2),
      });
      exprTest('count(["apple", "banana", "Apple", "carrot", "APPLE"], "Apple", v:true, -1)', {
        value: int(1),
      });
      exprTest('count([1,2,3,1], 1, 0, -4)', { value: int(2) });
      exprTest('count([1,2,3,1], 1, 0, -5)', { error: VimError.ListIndexOutOfRange(-5) });
      exprTest('count([1,2,3,1], 1, 0, 4)', { error: VimError.ListIndexOutOfRange(4) });
      exprTest('count([], 1, 0, 0)', { value: int(0) });
      exprTest('count(1, 1)', {
        error: VimError.ArgumentOfFuncMustBeAListStringOrDictionary('count'),
      });

      exprTest('count(#{a:3,b:2,c:3}, 3)', { value: int(2) });
      exprTest('count(#{apple:"apple",b:"banana",c:"APPLE"}, "apple")', { value: int(1) });
      exprTest('count(#{apple:"apple",b:"banana",c:"APPLE"}, "apple", v:true)', { value: int(2) });

      exprTest('count("abcababaB", "ab")', { value: int(3) });
      exprTest('count("abcababaB", "ab", v:true)', { value: int(4) });
      exprTest('count("aaaaaaaaa", "aa")', { value: int(4) });
      exprTest('count("abc", "")', { value: int(0) });
    });

    suite('empty', () => {
      exprTest('empty(0)', { value: bool(true) });
      exprTest('empty(0.0)', { value: bool(true) });
      exprTest("empty('')", { value: bool(true) });
      exprTest('empty([])', { value: bool(true) });
      exprTest('empty({})', { value: bool(true) });
      exprTest('empty(0z)', { value: bool(true) });

      exprTest('empty(1)', { value: bool(false) });
      exprTest('empty(1.0)', { value: bool(false) });
      exprTest("empty('xyz')", { value: bool(false) });
      exprTest('empty([0])', { value: bool(false) });
      exprTest("empty({'k': 'v'})", { value: bool(false) });
      exprTest('empty(0z00)', { value: bool(false) });
    });

    suite('escape', () => {
      exprTest("escape('abc', '')", {
        value: str('abc'),
      });
      exprTest("escape('c:\\program files\\vim', ' \\')", {
        value: str('c:\\\\program\\ files\\\\vim'),
      });
    });

    suite('function', () => {
      exprTest("function('abs')", { display: 'abs' });
      exprTest("function('abs', [])", { display: 'abs' });
      exprTest("function('abs', [-5])", { display: "function('abs', [-5])" });
      exprTest("function('abs', -5)", { error: VimError.SecondArgumentOfFunction() });
      exprTest("function('abs', '-5')", { error: VimError.SecondArgumentOfFunction() });
      exprTest("function('abs', [], [])", { error: VimError.ExpectedADict() });
      exprTest("function('abs', {}, {})", { error: VimError.SecondArgumentOfFunction() });
      exprTest("function('abs', [], {})", { display: "function('abs', {})" });
      exprTest("function('abs', [], #{x:5})", { display: "function('abs', {'x': 5})" });

      // Immediately invoke the funcref
      exprTest("function('abs')(-5)", { value: float(5) });
      exprTest("function('abs', [-5])()", { value: float(5) });
      exprTest("function('or', [1])(64)", { value: int(65) });
    });

    suite('flatten', () => {
      exprTest('flatten([1, [2, [3, 4]], 5])', { display: '[1, 2, 3, 4, 5]' });
      exprTest('flatten([1, [2, [3, 4]], 5], 1)', { display: '[1, 2, [3, 4], 5]' });
      exprTest('flatten([1, [2, [3, 4]], 5], 0)', { display: '[1, [2, [3, 4]], 5]' });

      exprTest('flatten({})', { error: VimError.ArgumentMustBeAList('flatten') });
      exprTest('flatten({}, -1)', { error: VimError.ArgumentMustBeAList('flatten') });
      exprTest('flatten([], -2)', { error: VimError.MaxDepthMustBeANonNegativeNumber() });
    });

    suite('float2nr', () => {
      exprTest('float2nr(123)', { value: int(123) });
      exprTest('float2nr(40.0)', { value: int(40) });
      exprTest('float2nr(65.7)', { value: int(65) });
      exprTest('float2nr(-20.7)', { value: int(-20) });

      // TODO: Infinity, -Infinity, NaN
    });

    suite('fmod', () => {
      exprTest('fmod(11, 3)', { value: float(2.0) });
      exprTest('fmod(4.2, 1.0)', { display: '0.2' });
      exprTest('fmod(4.2, -1.0)', { display: '0.2' });
      exprTest('fmod(-4.2, 1.0)', { display: '-0.2' });
      exprTest('fmod(-4.2, -1.0)', { display: '-0.2' });
    });

    suite('fullcommand', () => {
      for (const cmd of ['s', 'sub', ':%substitute', ': 1,3 s', 's/a/b/g']) {
        exprTest(`fullcommand('${cmd}')`, { value: str('substitute') });
      }
      // Arguments aren't parsed, so a command that requires them still works
      exprTest(`fullcommand('norm')`, { value: str('normal') });
      exprTest(`fullcommand('notarealthing')`, { value: str('') });
    });

    suite('get', () => {
      exprTest('get([2,4,6], 1)', { value: int(4) });
      exprTest('get([2,4,6], -1)', { value: int(6) });
      exprTest('get([2,4,6], 3)', { value: int(0) });
      exprTest('get([2,4,6], 3, 999)', { value: int(999) });
      exprTest('get([2,4,6], -4)', { value: int(0) });
      exprTest('get([2,4,6], -4, 999)', { value: int(999) });

      exprTest('get(0zABCDEF, 1)', { value: int(205) });
      exprTest('get(0zABCDEF, -1)', { value: int(239) });
      exprTest('get(0zABCDEF, 3)', { value: int(-1) });
      exprTest('get(0zABCDEF, 3, 999)', { value: int(999) });
      exprTest('get(0zABCDEF, -4)', { value: int(-1) });

      exprTest('get(#{a: 1, b: 2, c: 3}, "b")', { value: int(2) });
      exprTest('get(#{a: 1, b: 2, c: 3}, "x")', { value: int(0) });
      exprTest('get(#{a: 1, b: 2, c: 3}, "x", 999)', { value: int(999) });
    });

    suite('has_key', () => {
      exprTest('has_key(#{a:1, b:2, c:3}, "b")', { value: bool(true) });
      exprTest('has_key(#{a:1, b:2, c:3}, "d")', { value: bool(false) });
    });

    suite('id', () => {
      exprTest('id(2+2) == id(4)', { value: bool(true) });
      exprTest('id(2+2) == id(5)', { value: bool(false) });
      // TODO: Everything else
    });

    suite('index', () => {
      exprTest('index(["a","b","c"], "c")', { value: int(2) });
      exprTest('index(["a","b","c"], "k")', { value: int(-1) });
      exprTest('index(["A","C","D","C"], "C", 1)', { value: int(1) });
      exprTest('index(["A","C","D","C"], "C", 2)', { value: int(3) });
      exprTest('index(["A","C","D","C"], "C", -2)', { value: int(3) });
      exprTest('index(["A","C","D","C"], "C", 5)', { value: int(-1) });
      exprTest('index(["A","C","D","C"], "C", -10)', { value: int(-1) });
    });

    suite('insert', () => {
      exprTest('insert([1,2,3], 4)', { display: '[4, 1, 2, 3]' });
      exprTest('insert([1,2,3], 4, 2)', { display: '[1, 2, 4, 3]' });
      exprTest('insert([1,2,3], 4, 3)', { display: '[1, 2, 3, 4]' });
      exprTest('insert([1,2,3], 4, -1)', { display: '[1, 2, 4, 3]' });
      exprTest('insert([1,2,3], 4, -3)', { display: '[4, 1, 2, 3]' });
      exprTest('insert([1,2,3], 4, 4)', { error: VimError.ListIndexOutOfRange(4) });
      exprTest('insert([1,2,3], 4, -4)', { error: VimError.ListIndexOutOfRange(-4) });
      exprTest('insert(insert(insert([], 1), 2), 3)', { display: '[3, 2, 1]' });

      exprTest('insert(0zABCD, 0xEF)', { display: '0zEFABCD' });
      exprTest('insert(0zABCD, 0xEF, 1)', { display: '0zABEFCD' });
      exprTest('insert(0zABCD, 0xEF, 2)', { display: '0zABCDEF' });
      // Unlike a List, a Blob doesn't take a negative index
      exprTest('insert(0zABCD, 0xEF, -1)', { error: VimError.InvalidArgument475('-1') });
    });

    suite('invert', () => {
      exprTest('invert(0)', { value: int(-1) });
      exprTest('invert(-1)', { value: int(0) });
      exprTest('invert(123)', { value: int(-124) });
      exprTest('invert(-124)', { value: int(123) });
    });

    suite('isnan/isinf', () => {
      exprTest('isnan(2.0 / 3.0)', { value: bool(false) });
      exprTest('isnan(0.0 / 0.0)', { value: bool(true) });

      exprTest('isinf(2.0 / 3.0)', { value: int(0) });
      exprTest('isinf(1.0 / 0.0)', { value: int(1) });
      exprTest('isinf(-1.0 / 0.0)', { value: int(-1) });
    });

    suite('join', () => {
      exprTest('join([1,2,3])', { value: str('123') });
      exprTest('join([1,2,3], ",")', { value: str('1,2,3') });
    });

    suite('json_decode', () => {
      exprTest(`json_decode('[1, 2.3, {"a": "apple", "b": [{}]}]')`, {
        value: list([
          int(1),
          float(2.3),
          dictionary(
            new Map<string, Value>([
              ['a', str('apple')],
              ['b', list([dictionary(new Map())])],
            ]),
          ),
        ]),
      });
    });

    suite('json_encode', () => {
      exprTest('json_encode([1, 2.3, #{a: 1, b: 2}])', { value: str('[1,2.3,{"a":1,"b":2}]') }); // TODO: Fix whitespace
    });

    suite('len', () => {
      exprTest('len(12345)', { value: int(5) });
      exprTest('len(012345)', { value: int(4) });
      exprTest('len(-8)', { value: int(2) });
      exprTest('len("hello world!")', { value: int(12) });
      exprTest('len([5, 2, 3, 7])', { value: int(4) });
      exprTest('len(#{a:1, b:2, c:3})', { value: int(3) });
      exprTest('len(function("abs"))', { error: VimError.InvalidTypeForLen() });
    });

    suite('map', () => {
      exprTest("map([10, 20, 30], 'v:key')", {
        value: list([int(0), int(1), int(2)]),
      });
      exprTest("map([10, 20, 30], 'v:val')", {
        value: list([int(10), int(20), int(30)]),
      });
      exprTest("map([10, 20, 30], 'v:key + v:val')", {
        value: list([int(10), int(21), int(32)]),
      });

      exprTest('map([10, 20, 30], {k -> 2 * k})', {
        value: list([int(0), int(2), int(4)]),
      });
      exprTest('map([10, 20, 30], {k, v -> k + v})', {
        value: list([int(10), int(21), int(32)]),
      });

      // TODO: map() with builtin Funcref
    });

    suite('max', () => {
      exprTest('max([])', { value: int(0) });
      exprTest('max({})', { value: int(0) });
      exprTest('max([4, 3, 1, 5, 2])', { value: int(5) });
      exprTest('max(#{ten:10,twenty:20,thirty:30})', { value: int(30) });
      exprTest('max([1.2, 1.5])', { error: VimError.UsingAFloatAsANumber() });
      exprTest("max('1,2,3')", { error: VimError.ArgumentOfFuncMustBeAListOrDictionary('max') });
    });
    suite('min', () => {
      exprTest('min([])', { value: int(0) });
      exprTest('min({})', { value: int(0) });
      exprTest('min([4, 3, 1, 5, 2])', { value: int(1) });
      exprTest('min(#{ten:10,twenty:20,thirty:30})', { value: int(10) });
      exprTest('min([1.2, 1.5])', { error: VimError.UsingAFloatAsANumber() });
      exprTest("min('1,2,3')", { error: VimError.ArgumentOfFuncMustBeAListOrDictionary('min') });
    });

    suite('tolower', () => {
      exprTest("tolower('Hello, World!')", { display: 'hello, world!' });
      exprTest('tolower(123)', { display: '123' });
      exprTest('tolower(1.23)', { error: VimError.UsingFloatAsAString() });
    });
    suite('toupper', () => {
      exprTest("toupper('Hello, World!')", { display: 'HELLO, WORLD!' });
      exprTest('toupper(123)', { display: '123' });
      exprTest('toupper(1.23)', { error: VimError.UsingFloatAsAString() });
    });

    suite('range', () => {
      exprTest('range(4)', { display: '[0, 1, 2, 3]' });
      exprTest('range(2, 4)', { display: '[2, 3, 4]' });
      exprTest('range(2, 9, 3)', { display: '[2, 5, 8]' });
      exprTest('range(2, -2, -1)', { display: '[2, 1, 0, -1, -2]' });
      exprTest('range(2, -2, -2)', { display: '[2, 0, -2]' });
      exprTest('range(0)', { display: '[]' });
      exprTest('range(1, 10, 0)', { error: VimError.StrideIsZero() });
      exprTest('range(2, 0)', { error: VimError.StartPastEnd() });
      exprTest('range(0, 2, -1)', { error: VimError.StartPastEnd() });
    });

    suite('remove', () => {
      exprTest('remove([1, 2, 3], 0)', { value: int(1) });
      exprTest('remove([1, 2, 3], 1)', { value: int(2) });
      exprTest('remove([1, 2, 3], -1)', { value: int(3) });
      exprTest('remove([1, 2, 3], 3)', { error: VimError.ListIndexOutOfRange(3) });
      exprTest('remove([1, 2, 3], -4)', { error: VimError.ListIndexOutOfRange(-4) });
      exprTest('remove(#{a:1, b:2}, "a")', { value: int(1) });
    });

    suite('repeat', () => {
      exprTest('repeat(3, 5)', { display: '33333' });
      exprTest('repeat("abc", 3)', { display: 'abcabcabc' });
      exprTest('repeat("", 8)', { display: '' });
      exprTest('repeat([], 3)', { display: '[]' });
      exprTest('repeat([1,2], 3)', { display: '[1, 2, 1, 2, 1, 2]' });
      exprTest('repeat(range(2,6,2), 3)', { display: '[2, 4, 6, 2, 4, 6, 2, 4, 6]' });
      exprTest('repeat(1.0, 3)', { error: VimError.UsingFloatAsAString() });
    });

    suite('reverse', () => {
      exprTest('reverse([1, 2, 3])', { display: '[3, 2, 1]' });
      exprTest('reverse(0zABCDEF)', { display: '0zEFCDAB' });
    });

    suite('str2float', () => {
      exprTest('str2float("5IGNORED")', { value: float(5.0) });
      exprTest('str2float("2.34IGNORED")', { value: float(2.34) });
      exprTest('str2float("infIGNORED")', { value: float(Infinity) });
      exprTest('str2float("-infIGNORED")', { value: float(-Infinity) });
      exprTest('str2float("nanIGNORED")', { value: float(NaN) });
      exprTest('str2float("12,345.67")', { value: float(12.0) });
      exprTest('str2float("1.2e4")', { value: float(12000) });
    });

    suite('str2list', () => {
      exprTest('str2list("ABC")', { value: list([int(65), int(66), int(67)]) });
      exprTest('str2list("á")', { value: list([int(97), int(769)]) });
    });

    suite('str2nr', () => {
      exprTest('str2nr("123")', { value: int(123) });
      exprTest('str2nr("1001010110", 2)', { value: int(598) });
      exprTest('str2nr("123", 8)', { value: int(83) });
      exprTest('str2nr("123", 10)', { value: int(123) });
      exprTest('str2nr("DEADBEEF", 16)', { value: int(3735928559) });
      exprTest('str2nr("DEADBEEF", 10)', { value: int(0) });
      exprTest('str2nr("DEADBEEF", 9)', { error: VimError.InvalidArgument474() });

      exprTest('str2nr("0xDEADBEEF", 16)', { value: int(3735928559) });
      exprTest('str2nr("0XDEADBEEF", 16)', { value: int(3735928559) });
      exprTest('str2nr("0o123", 8)', { value: int(83) });
      exprTest('str2nr("0O123", 8)', { value: int(83) });
      exprTest('str2nr("0b1001010110", 2)', { value: int(598) });
      exprTest('str2nr("0B1001010110", 2)', { value: int(598) });
    });

    suite('stridx', () => {
      exprTest('stridx("0123456789", "6")', { value: int(6) });
      exprTest('stridx("0123456789", "456")', { value: int(4) });
      exprTest('stridx("0123456789", "X")', { value: int(-1) });
      exprTest('stridx("0123456789", "6", 5)', { value: int(6) });
      exprTest('stridx("0123456789", "6", 7)', { value: int(-1) });
      exprTest('stridx("abcabc", "b")', { value: int(1) });
      exprTest('stridx("abcabc", "b", 2)', { value: int(4) });
    });

    suite('string', () => {
      exprTest('string("")', { value: str("''") });
      exprTest('string("it\'s")', { value: str("'it''s'") });
      exprTest('string(123)', { value: str('123') });
      exprTest('string(123.0)', { value: str('123.0') });
      exprTest('string(1.0 / 3)', { value: str('0.333333') });
      exprTest('string(-0.0)', { value: str('-0.0') });
      exprTest('string(1234567.0)', { value: str('1234567.0') });
      exprTest('string(123456789.0)', { value: str('1.234568e8') });
      exprTest('string(0.0001)', { value: str('1.0e-4') });
      exprTest('string(0.00001234)', { value: str('1.234e-5') });
      exprTest('string(1.0e300)', { value: str('1.0e300') });
      exprTest('string(1.0 / 0)', { value: str('inf') });
      exprTest('string(-1.0 / 0)', { value: str('-inf') });
      exprTest('string(0.0 / 0)', { value: str('nan') });
      exprTest('string([1,2,3])', { value: str('[1, 2, 3]') });
      exprTest('string(#{a:1,b:2})', { value: str("{'a': 1, 'b': 2}") });
      exprTest('string(["\'a\'"])', { value: str("['\'\'a\'\'']") });
      exprTest('string({"\'a\'": 1})', { value: str("{'\'\'a\'\'': 1}") });
    });

    suite('strlen', () => {
      exprTest('strlen("")', { value: int(0) });
      exprTest('strlen("654321")', { value: int(6) });
      exprTest('strlen(654321)', { value: int(6) });
      exprTest('strlen([1,2,3])', { error: VimError.UsingListAsAString() });
    });

    suite('strpart', () => {
      exprTest('strpart("abcdefg", 3, 2)', { value: str('de') });
      exprTest('strpart("abcdefg", -2, 4)', { value: str('ab') });
      exprTest('strpart("abcdefg", 5, 4)', { value: str('fg') });
      exprTest('strpart("abcdefg", 3)', { value: str('defg') });
    });

    suite('split', () => {
      exprTest('split("  a\t\tb    c  ")', { value: list([str('a'), str('b'), str('c')]) });
      exprTest('split("  a\t\tb    c  ", "", 1)', {
        value: list([str(''), str('a'), str('b'), str('c'), str('')]),
      });
      exprTest('split("a,b,c,", ",")', { value: list([str('a'), str('b'), str('c')]) });
      exprTest('split("a,b,c,", ",", v:true)', {
        value: list([str('a'), str('b'), str('c'), str('')]),
      });
    });

    suite('tr', () => {
      exprTest("tr('whatever', 'short', 'longer')", {
        error: VimError.InvalidArgument475('short'),
      });
      exprTest("tr('hello there', 'ht', 'HT')", { value: str('Hello THere') });
      exprTest("tr('hello there', 'ht')", { error: VimError.NotEnoughArgs('tr') });
    });

    suite('trim', () => {
      exprTest("trim('  me  ')", { value: str('me') });
      exprTest("trim('  me  ', ' ', 0)", { value: str('me') });
      exprTest("trim('  me  ', ' ', 1)", { value: str('me  ') });
      exprTest("trim('  me  ', ' ', 2)", { value: str('  me') });
      // TODO: Test mask
    });

    suite('uniq', () => {
      exprTest('uniq([1, 2, 3])', { display: '[1, 2, 3]' });
      exprTest('uniq({})', { error: VimError.ArgumentMustBeAList('uniq') });
      exprTest('uniq([1, 1, 2, 2, 3, 3])', { display: '[1, 2, 3]' });
      exprTest('uniq([1, 2, 1, 3, 2, 3])', { display: '[1, 2, 1, 3, 2, 3]' });
      exprTest("uniq([1, '1'])", { display: "[1, '1']" });
      exprTest("uniq(['1', 1])", { display: "['1', 1]" });
      exprTest("uniq([1, 2, 1, 1, 1, '1', 3, 2, 2, 3])", { display: "[1, 2, 1, '1', 3, 2, 3]" });
    });

    suite('floor/ceil/round/trunc', () => {
      exprTest('floor(3.5)', { value: float(3) });
      exprTest('floor(-3.5)', { value: float(-4) });

      exprTest('ceil(3.5)', { value: float(4) });
      exprTest('ceil(-3.5)', { value: float(-3) });

      exprTest('round(3.5)', { value: float(4) });
      exprTest('round(-3.5)', { value: float(-4) });

      exprTest('trunc(3.5)', { value: float(3) });
      exprTest('trunc(-3.5)', { value: float(-3) });
    });

    suite('keys/values/items', () => {
      exprTest('keys({})', { value: list([]) });
      exprTest('sort(keys({"a": 1, "b": 2}))', {
        value: list([str('a'), str('b')]),
      });

      exprTest('values({})', { value: list([]) });
      exprTest('sort(values({"a": 1, "b": 2}))', {
        value: list([int(1), int(2)]),
      });

      exprTest('items({})', { value: list([]) });
      exprTest('sort(items({"a": 1, "b": 2}))', {
        value: list([list([str('a'), int(1)]), list([str('b'), int(2)])]),
      });
    });

    suite('sort', () => {
      exprTest('sort([])', { value: list([]) });
      exprTest('sort({})', { error: VimError.ArgumentMustBeAList('sort') });

      exprTest("sort(['A', 'c', 'B', 'a', 'C', 'b'])", {
        display: "['A', 'B', 'C', 'a', 'b', 'c']",
      });

      for (const func of ["'i'", "'1'", '1']) {
        exprTest(`sort(['A', 'c', 'B', 'a', 'C', 'b'], ${func})`, {
          display: "['A', 'a', 'B', 'b', 'c', 'C']",
        });
      }

      exprTest('sort([4,2,1,3,5])', { display: '[1, 2, 3, 4, 5]' });
      exprTest('sort([4,2,1,3,5], {x,y->x-y})', { display: '[1, 2, 3, 4, 5]' });
      exprTest('sort([4,2,1,3,5], {x,y->y-x})', { display: '[5, 4, 3, 2, 1]' });
      // TODO
    });

    suite('abs', () => {
      exprTest('abs(-5)', { value: float(5) });
      exprTest('abs(5)', { value: float(5) });
      exprTest('abs(-3.5)', { value: float(3.5) });
      exprTest('abs(0)', { value: float(0) });
    });

    suite('and/or/xor', () => {
      exprTest('and(0xff, 0x0f)', { value: int(15) });
      exprTest('and(0b1010, 0b1100)', { value: int(8) });
      exprTest('and(0, 0xff)', { value: int(0) });
      exprTest('or(0xf0, 0x0f)', { value: int(255) });
      exprTest('or(0b1010, 0b0101)', { value: int(15) });
      exprTest('or(0, 0)', { value: int(0) });
      exprTest('xor(0xff, 0x0f)', { value: int(240) });
      exprTest('xor(0b1010, 0b1010)', { value: int(0) });
      exprTest('xor(0b1010, 0b0101)', { value: int(15) });
    });

    suite('copy/deepcopy', () => {
      exprTest('copy([1, 2, 3])', { value: list([int(1), int(2), int(3)]) });
      exprTest('deepcopy([1, 2, 3])', { value: list([int(1), int(2), int(3)]) });
      exprTest("copy('hello')", { value: str('hello') });
      exprTest("deepcopy('hello')", { value: str('hello') });
      exprTest('copy(42)', { value: int(42) });
    });

    suite('eval', () => {
      exprTest("eval('1 + 2')", { value: int(3) });
      exprTest('eval(\'"hello"\')', { value: str('hello') });
      exprTest("eval('[1, 2, 3]')", { value: list([int(1), int(2), int(3)]) });
      exprTest("eval('#{a: 1}')", { display: "{'a': 1}" });
      exprTest("eval(' 1 + 2 ')", { value: int(3) });
      exprTest("eval('')", { error: VimError.InvalidExpression('') });
      exprTest("eval('1 +')", { error: VimError.InvalidExpression('1 +') });
      exprTest('eval("@\'")', { value: str('') }); // Not a register
    });

    suite('exp/log/log10/pow', () => {
      exprTest('exp(0)', { value: float(1) });
      exprTest('log(1)', { value: float(0) });
      exprTest('log10(1)', { value: float(0) });
      exprTest('log10(100)', { value: float(2) });
      exprTest('pow(2, 10)', { value: float(1024) });
      exprTest('pow(9, 0.5)', { value: float(3) });
      exprTest('pow(2, 0)', { value: float(1) });
    });

    suite('Trigonometric', () => {
      exprTest('sin(0)', { value: float(0) });
      exprTest('cos(0)', { value: float(1) });
      exprTest('tan(0)', { value: float(0) });
      exprTest('asin(0)', { value: float(0) });
      exprTest('acos(1)', { value: float(0) });
      exprTest('atan2(0, 1)', { value: float(0) });
      exprTest('sinh(0)', { value: float(0) });
      exprTest('cosh(0)', { value: float(1) });
      exprTest('tanh(0)', { value: float(0) });
    });

    suite('has', () => {
      exprTest("has('vscode')", { value: bool(true) });
      exprTest("has('nvim')", { value: bool(false) });
      exprTest("has('gui')", { value: bool(false) });
    });

    suite('type', () => {
      exprTest('type(0)', { value: int(0) });
      exprTest("type('str')", { value: int(1) });
      exprTest("type(function('abs'))", { value: int(2) });
      exprTest('type([])', { value: int(3) });
      exprTest('type({})', { value: int(4) });
      exprTest('type(0.0)', { value: int(5) });
      exprTest('type(0z)', { value: int(8) });
    });

    suite('flattennew', () => {
      exprTest('flattennew([1, [2, [3, 4]], 5])', { display: '[1, 2, 3, 4, 5]' });
      exprTest('flattennew([1, [2, [3, 4]], 5], 1)', { display: '[1, 2, [3, 4], 5]' });
      exprTest('flattennew([1, [2, [3, 4]], 5], 0)', { display: '[1, [2, [3, 4]], 5]' });
      exprTest('flattennew({})', { error: VimError.ArgumentMustBeAList('flatten') });
    });

    suite('mapnew', () => {
      exprTest('mapnew([10, 20, 30], {k, v -> v * 2})', { display: '[20, 40, 60]' });
      exprTest("mapnew([10, 20, 30], 'v:val + 1')", { display: '[11, 21, 31]' });
      exprTest("mapnew([10, 20, 30], 'v:key')", { value: list([int(0), int(1), int(2)]) });
    });
  });

  suite('Builtin functions that need an editor', () => {
    suiteSetup(async () => {
      await setupWorkspace();
    });

    suite('mode', () => {
      newTest({
        title: 'mode() on the command line',
        start: ['|'],
        keysPressed: ':echo mode()\n',
        end: ['|'],
        statusBar: 'c',
      });
      newTest({
        title: 'mode() with an argument',
        start: ['|'],
        keysPressed: ':echo mode(1)\n',
        end: ['|'],
        statusBar: 'c',
      });
      newTest({
        title: 'mode() with too many arguments',
        start: ['|'],
        keysPressed: ':echo mode(1, 2)\n',
        end: ['|'],
        statusBar: VimError.TooManyArgs('mode').toString(),
      });
    });

    suite('Error messages', () => {
      newTest({
        title: 'Name the function with parentheses',
        start: ['|'],
        keysPressed: ':echo sort({})\n',
        end: ['|'],
        statusBar: 'E686: Argument of sort() must be a List',
      });
    });

    suite('visualmode', () => {
      newTest({
        title: 'visualmode() after Visual Line mode',
        start: ['|abc'],
        keysPressed: 'V<Esc>:echo visualmode()\n',
        end: ['|abc'],
        statusBar: 'V',
      });
    });
  });
});
