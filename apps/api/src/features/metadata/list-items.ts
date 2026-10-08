/**
 * List items compare ignoring case: "Tolkien" and "tolkien" are one author.
 * The first spelling wins.
 */
export function uniqueItems(items: readonly string[]): string[] {
    const seen = new Set<string>();
    const unique: string[] = [];

    for (const item of items) {
        const key = item.toLowerCase();

        if (!seen.has(key)) {
            seen.add(key);
            unique.push(item);
        }
    }

    return unique;
}

export function addItems(
    items: readonly string[],
    added: readonly string[],
): string[] {
    return uniqueItems([...items, ...added]);
}

export function removeItems(
    items: readonly string[],
    removed: readonly string[],
): string[] {
    const removedKeys = new Set(removed.map((item) => item.toLowerCase()));

    return items.filter((item) => !removedKeys.has(item.toLowerCase()));
}
