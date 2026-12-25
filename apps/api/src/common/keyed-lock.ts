/**
 * Runs the tasks given for one key one after another; tasks for different
 * keys run side by side. It holds within one process only.
 */
export class KeyedLock {
    /** The end of the last task of each key that still has any. */
    private readonly tails = new Map<string, Promise<void>>();

    public async run<T>(key: string, task: () => Promise<T>): Promise<T> {
        const previous = this.tails.get(key) ?? Promise.resolve();
        const result = previous.then(task);
        // A failed task fails for its own caller, not for the next one.
        const tail = result.then(
            () => undefined,
            () => undefined,
        );

        this.tails.set(key, tail);

        try {
            return await result;
        } finally {
            if (this.tails.get(key) === tail) {
                this.tails.delete(key);
            }
        }
    }
}
