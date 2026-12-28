type SortKey = string | number | bigint;

/** Sorts `items` in place, ascending by the key `getKey` returns, and returns the same array. */
export function sortBy<Item, Key extends SortKey>(
  items: Item[],
  getKey: (item: Item) => Key,
): Item[] {
  return items.sort((left, right) => {
    const leftKey = getKey(left);
    const rightKey = getKey(right);
    if (leftKey < rightKey) {
      return -1;
    }
    return leftKey > rightKey ? 1 : 0;
  });
}

/** Returns a sorted copy of `items`, ascending by the key `getKey` returns. */
export function toSortedBy<Item, Key extends SortKey>(
  items: readonly Item[],
  getKey: (item: Item) => Key,
): Item[] {
  return sortBy([...items], getKey);
}
