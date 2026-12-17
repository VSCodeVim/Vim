import { Value } from './types';

export function displayValue(value: Value): string {
  return _displayValue(value, true);
}

/**
 * Returns the String Vim's `string()` gives for a value: unlike `displayValue`, a String is quoted
 */
export function stringify(value: Value): string {
  return _displayValue(value, false);
}

/**
 * Formats a Float as Vim does: fixed-point with up to 6 decimals when 0.001 <= |x| < 1e7, otherwise
 * an exponent with up to 6 decimals, always keeping one digit after the point
 */
function displayFloat(x: number): string {
  if (Number.isNaN(x)) {
    return 'nan';
  }
  if (!Number.isFinite(x)) {
    return x > 0 ? 'inf' : '-inf';
  }
  const abs = Math.abs(x);
  const formatted =
    (abs >= 0.001 && abs < 1e7) || abs === 0 ? abs.toFixed(6) : abs.toExponential(6);
  const [mantissa, exponent] = formatted.split('e');
  const sign = x < 0 || Object.is(x, -0) ? '-' : '';
  const digits = mantissa.replace(/0+$/, '').replace(/\.$/, '.0');
  return sign + digits + (exponent === undefined ? '' : `e${Number(exponent)}`);
}

function quote(str: string): string {
  return `'${str.replaceAll("'", "''")}'`;
}

function _displayValue(value: Value, topLevel = false): string {
  switch (value.type) {
    case 'number':
      return value.value.toString();
    case 'float':
      return displayFloat(value.value);
    case 'string':
      return topLevel ? value.value : quote(value.value);
    case 'list':
      return `[${value.items.map((v) => _displayValue(v, false)).join(', ')}]`;
    case 'dictionary':
      return `{${[...value.items]
        .map(([k, v]) => `${quote(k)}: ${_displayValue(v, false)}`)
        .join(', ')}}`;
    case 'funcref':
      if (!value.arglist?.items.length) {
        if (value.dict) {
          return `function('${value.name}', ${_displayValue(value.dict)})`;
        }
        return value.name;
      } else {
        if (value.dict) {
          return `function('${value.name}', ${_displayValue(value.arglist)}, ${_displayValue(
            value.dict,
          )})`;
        }
        return `function('${value.name}', ${_displayValue(value.arglist)})`;
      }
    case 'blob':
      return (
        '0z' +
        [...new Uint8Array(value.data)]
          .map((byte) => byte.toString(16).padStart(2, '0'))
          .join('')
          .toUpperCase()
      );
  }
}
