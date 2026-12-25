import * as assert from 'assert';
import * as fc from 'fast-check';

import { ErrorCode, VimError } from '../../src/error';
import {
  blob,
  dictionary,
  float,
  funcCall,
  int,
  list,
  str,
  toExpr,
} from '../../src/vimscript/expression/build';
import { EvaluationContext } from '../../src/vimscript/expression/evaluate';
import { expressionParser } from '../../src/vimscript/expression/parser';
import { Expression, Value } from '../../src/vimscript/expression/types';

/** Strips the `id` fields that make otherwise-equal lists, dictionaries, and blobs unequal */
function normalize(value: Value): unknown {
  switch (value.type) {
    case 'list':
      return { type: 'list', items: value.items.map(normalize) };
    case 'dictionary':
      return {
        type: 'dictionary',
        items: new Map([...value.items].map(([k, v]) => [k, normalize(v)])),
      };
    case 'blob':
      return { type: 'blob', data: [...value.data] };
    case 'funcref':
      return { type: 'funcref', name: value.name };
    default:
      return value;
  }
}

function evaluate(expr: Expression): Value {
  return new EvaluationContext(undefined).evaluate(expr);
}

function evalString(input: string): Value {
  return evaluate(expressionParser.tryParse(input));
}

// Vim strings can't contain NUL
const vimString = fc.string({ unit: 'binary', maxLength: 20 }).filter((s) => !s.includes('\0'));
// Vim Numbers are 64-bit, but this implementation uses JS numbers; stay in the exact range
const vimInt = fc.integer({ min: -(2 ** 31), max: 2 ** 31 - 1 });

const { value: valueArb } = fc.letrec<{ value: Value }>((tie) => ({
  value: fc.oneof(
    { depthSize: 'small', withCrossShrink: true },
    vimInt.map(int),
    vimString.map(str),
    fc.uint8Array({ maxLength: 8 }).map((data) => blob(new Uint8Array(data))),
    fc.array(tie('value'), { maxLength: 4 }).map(list),
    fc
      .array(fc.tuple(vimString, tie('value')), { maxLength: 4 })
      .map((entries) => dictionary(new Map(entries))),
  ),
}));

/** Values that JSON can represent: no blobs */
const { value: jsonValueArb } = fc.letrec<{ value: Value }>((tie) => ({
  value: fc.oneof(
    { depthSize: 'small', withCrossShrink: true },
    vimInt.map(int),
    vimString.map(str),
    fc.array(tie('value'), { maxLength: 4 }).map(list),
    fc
      .array(fc.tuple(vimString, tie('value')), { maxLength: 4 })
      .map((entries) => dictionary(new Map(entries))),
  ),
}));

/** Strings made mostly of characters that mean something in an expression */
const exprString = fc.string({
  unit: fc.constantFrom(...'0123456789abcexyz+-*/%.!=<>?:()[]{},\'"#&$@ \t_lgv'.split('')),
  maxLength: 20,
});

function throwsOnlyVimErrors(f: () => unknown): void {
  try {
    f();
  } catch (e) {
    if (!(e instanceof VimError)) {
      throw e;
    }
  }
}

suite('Vimscript expression properties', () => {
  test('parser throws only the errors Vim gives while parsing', async () => {
    const parseErrors = [
      ErrorCode.MissingDoubleQuote,
      ErrorCode.MissingSingleQuote,
      ErrorCode.BlobLiteralShouldHaveAnEvenNumberOfHexCharacters,
    ];
    await fc.assert(
      fc.property(fc.string({ maxLength: 30 }), (input) => {
        try {
          expressionParser.parse(input);
        } catch (e) {
          if (!(e instanceof VimError && parseErrors.includes(e.code))) {
            throw e;
          }
        }
      }),
      { examples: [['"\\'], ["'a"], ['0z1']] },
    );
  });

  test('an unclosed string throws E114 or E115 with the rest of the input', async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom('"', "'"),
        fc.constantFrom('', '1 + ', '[1, ', '#{a: '),
        fc.string({ maxLength: 20 }),
        (quote, prefix, body) => {
          fc.pre(!body.includes(quote));
          const text = quote + body;
          const expected =
            quote === '"' ? VimError.MissingDoubleQuote(text) : VimError.MissingSingleQuote(text);
          assert.throws(
            () => expressionParser.parse(prefix + text),
            (e: unknown) => {
              assert.deepStrictEqual(e, expected);
              return true;
            },
          );
        },
      ),
      { examples: [['"', '', '\\']] },
    );
  });

  test('parse then evaluate throws only VimErrors', async () => {
    await fc.assert(
      fc.property(exprString, (input) => {
        throwsOnlyVimErrors(() => {
          const result = expressionParser.parse(input);
          if (result.status) {
            evaluate(result.value);
          }
        });
      }),
    );
  });

  test('eval() throws only VimErrors', async () => {
    await fc.assert(
      fc.property(exprString, (input) => {
        throwsOnlyVimErrors(() => evaluate(funcCall('eval', [str(input)])));
      }),
    );
  });

  test('eval(string(v)) == v', async () => {
    await fc.assert(
      fc.property(valueArb, (v) => {
        const result = evaluate(funcCall('eval', [funcCall('string', [toExpr(v)])]));
        assert.deepStrictEqual(normalize(result), normalize(v));
      }),
    );
  });

  test('eval(string(f)) keeps the sign and at least 4 significant digits of f', async () => {
    // string() keeps 6 decimals, so it isn't exact: Vim gives 0.001235 for 0.0012345678
    await fc.assert(
      fc.property(fc.double({ noNaN: true, noDefaultInfinity: true }), (f) => {
        const result = evaluate(funcCall('eval', [funcCall('string', [float(f)])]));
        assert.strictEqual(result.type, 'float');
        assert.ok(
          Math.sign(1 / result.value) === Math.sign(1 / f),
          `sign of ${result.value} differs from ${f}`,
        );
        assert.ok(
          Math.abs(result.value - f) <= Math.abs(f) * 5e-4,
          `${result.value} is too far from ${f}`,
        );
      }),
    );
  });

  test('json_decode(json_encode(v)) == v', async () => {
    await fc.assert(
      fc.property(jsonValueArb, (v) => {
        const result = evaluate(funcCall('json_decode', [funcCall('json_encode', [toExpr(v)])]));
        assert.deepStrictEqual(normalize(result), normalize(v));
      }),
    );
  });

  test('str2nr(string(n)) == n', async () => {
    await fc.assert(
      fc.property(vimInt, (n) => {
        assert.deepStrictEqual(
          evaluate(funcCall('str2nr', [funcCall('string', [int(n)])])),
          int(n),
        );
      }),
    );
  });

  test('integer literals parse to their value', async () => {
    await fc.assert(
      fc.property(vimInt, (n) => {
        assert.deepStrictEqual(evalString(`${n}`), int(n));
      }),
    );
  });

  test('(a / b) * b + a % b == a', async () => {
    await fc.assert(
      fc.property(
        vimInt,
        vimInt.filter((b) => b !== 0),
        (a, b) => {
          assert.deepStrictEqual(evalString(`(${a}) / (${b}) * (${b}) + (${a}) % (${b})`), int(a));
        },
      ),
    );
  });

  test('exactly one of a < b, a == b, a > b', async () => {
    await fc.assert(
      fc.property(
        fc.oneof(vimInt.map(int), vimString.map(str)),
        fc.oneof(vimInt.map(int), vimString.map(str)),
        (a, b) => {
          const results = ['<', '==', '>'].map((op) => {
            const v = evalString(`${toLiteral(a)} ${op}# ${toLiteral(b)}`);
            return v.type === 'number' && v.value === 1;
          });
          assert.strictEqual(results.filter(Boolean).length, 1, `results: ${results}`);
        },
      ),
    );
  });

  test('reverse(reverse(l)) == l', async () => {
    await fc.assert(
      fc.property(fc.array(valueArb, { maxLength: 6 }), (items) => {
        const l = list(items);
        const result = evaluate(funcCall('reverse', [funcCall('reverse', [toExpr(l)])]));
        assert.deepStrictEqual(normalize(result), normalize(l));
      }),
    );
  });

  test('sort is idempotent and preserves length', async () => {
    await fc.assert(
      fc.property(
        fc.array(fc.oneof(vimInt.map(int), vimString.map(str)), { maxLength: 8 }),
        (items) => {
          const once = evaluate(funcCall('sort', [toExpr(list(items))]));
          const twice = evaluate(funcCall('sort', [toExpr(once as ReturnType<typeof list>)]));
          assert.deepStrictEqual(normalize(twice), normalize(once));
          assert.strictEqual((once as ReturnType<typeof list>).items.length, items.length);
        },
      ),
    );
  });

  test('join(split(s, sep, 1), sep) == s', async () => {
    await fc.assert(
      fc.property(vimString, fc.constantFrom(',', ':', 'ab', ' '), (s, sep) => {
        const result = evaluate(
          funcCall('join', [funcCall('split', [str(s), str(sep), int(1)]), str(sep)]),
        );
        assert.deepStrictEqual(result, str(s));
      }),
    );
  });

  test('len(a + b) == len(a) + len(b)', async () => {
    await fc.assert(
      fc.property(
        fc.array(valueArb, { maxLength: 4 }),
        fc.array(valueArb, { maxLength: 4 }),
        (a, b) => {
          const result = evaluate(
            funcCall('len', [
              { type: 'binary', operator: '+', lhs: toExpr(list(a)), rhs: toExpr(list(b)) },
            ]),
          );
          assert.deepStrictEqual(result, int(a.length + b.length));
        },
      ),
    );
  });
});

function toLiteral(v: Value): string {
  if (v.type === 'number') {
    return `(${v.value})`;
  }
  if (v.type === 'string') {
    return `'${v.value.replaceAll("'", "''")}'`;
  }
  throw new Error('unsupported');
}
