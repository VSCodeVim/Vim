import { configuration } from '../configuration/configuration';
import { Notation } from '../configuration/notation';

const isSingleNumber = /^[0-9]$/;
const isSingleAlpha = /^[a-zA-Z]$/;
const isMacroRegister = /^[0-9a-zA-Z]$/;

const wildcardTokens: ReadonlySet<string> = new Set([
  '<any>',
  '<leader>',
  '<number>',
  '<alpha>',
  '<macro>',
  '<character>',
  '<register>',
]);

/**
 * Does `key`, a key the user pressed, match `token`, one element of an action's `keys`?
 *
 * A key equal to the leader only matches `<leader>`, never itself, so that the leader
 * doesn't also trigger an action bound to the same key.
 */
export function keyMatchesToken(token: string, key: string): boolean {
  if (token === key && key !== configuration.leader) {
    return true;
  }
  switch (token) {
    case '<any>':
      return true;
    case '<leader>':
      return key === configuration.leader;
    case '<number>':
      return isSingleNumber.test(key);
    case '<alpha>':
      return isSingleAlpha.test(key);
    case '<macro>':
      return isMacroRegister.test(key);
    case '<character>':
    case '<register>':
      return !Notation.IsControlKey(key);
    default:
      return false;
  }
}

/**
 * An action's `keys` as a list of key sequences, even when it has only one.
 */
export function keySequences(
  keys: readonly string[] | readonly string[][],
): ReadonlyArray<readonly string[]> {
  return isListOfSequences(keys) ? keys : [keys];
}

function isListOfSequences(
  keys: readonly string[] | readonly string[][],
): keys is readonly string[][] {
  return Array.isArray(keys[0]);
}

interface KeyTrieEntry {
  /** Ties between entries matching the same keys go to the lowest `order` */
  readonly order: number;
}

class KeyTrieNode<T extends KeyTrieEntry> {
  /** Children reached by a key equal to the token */
  public readonly literals = new Map<string, KeyTrieNode<T>>();
  /** Children reached by a key that matches a wildcard token such as `<character>` */
  public readonly wildcards = new Map<string, KeyTrieNode<T>>();
  /** Entries with a key sequence that ends at this node */
  public readonly complete: T[] = [];
  /** Entries with a key sequence that ends at or passes through this node */
  public readonly prefixed: T[] = [];
}

export interface KeyTrieMatches<T> {
  /** Entries with a key sequence the keys match in full, ordered by `order` */
  readonly complete: readonly T[];
  /** Entries with a key sequence the keys match the start of (or all of), ordered by `order` */
  readonly prefixed: readonly T[];
}

/**
 * Indexes key sequences, which may contain wildcard tokens, for lookup by the keys pressed.
 */
export class KeyTrie<T extends KeyTrieEntry> {
  private readonly root = new KeyTrieNode<T>();
  private lastInserted: T | undefined;

  /**
   * Entries must be inserted in increasing `order`, and all of an entry's sequences
   * one after another, so that each node's lists stay sorted without duplicates.
   */
  public insert(sequence: readonly string[], entry: T): void {
    if (
      this.lastInserted !== undefined &&
      entry !== this.lastInserted &&
      entry.order <= this.lastInserted.order
    ) {
      throw new Error(
        `KeyTrie entry with order ${entry.order} inserted after order ${this.lastInserted.order}`,
      );
    }
    this.lastInserted = entry;

    let node = this.root;
    for (const token of sequence) {
      const children = wildcardTokens.has(token) ? node.wildcards : node.literals;
      let child = children.get(token);
      if (child === undefined) {
        child = new KeyTrieNode<T>();
        children.set(token, child);
      }
      node = child;
      pushOnce(node.prefixed, entry);
    }
    pushOnce(node.complete, entry);
  }

  public lookup(keys: readonly string[]): KeyTrieMatches<T> {
    // Because of wildcards, the keys can lead to several nodes at once
    let nodes = [this.root];
    for (const key of keys) {
      const next: Array<KeyTrieNode<T>> = [];
      for (const node of nodes) {
        // `keyMatchesToken` gives the rule for when a literal matches the leader
        const literal = node.literals.get(key);
        if (literal !== undefined && keyMatchesToken(key, key)) {
          next.push(literal);
        }
        for (const [token, child] of node.wildcards) {
          if (keyMatchesToken(token, key)) {
            next.push(child);
          }
        }
      }
      nodes = next;
      if (nodes.length === 0) {
        break;
      }
    }

    return {
      complete: mergeEntries(nodes.map((node) => node.complete)),
      prefixed: mergeEntries(nodes.map((node) => node.prefixed)),
    };
  }
}

/** Sequences of the same entry can share a node, e.g. `gt` and `gT` share `g` */
function pushOnce<T>(list: T[], entry: T): void {
  if (list.at(-1) !== entry) {
    list.push(entry);
  }
}

function mergeEntries<T extends KeyTrieEntry>(lists: ReadonlyArray<readonly T[]>): T[] {
  if (lists.length === 1) {
    return [...lists[0]];
  }
  const unique = new Map<number, T>();
  for (const list of lists) {
    for (const entry of list) {
      unique.set(entry.order, entry);
    }
  }
  return [...unique.values()].sort((a, b) => a.order - b.order);
}
