import { describe, expect, it } from 'vitest';

import { KeyedLock } from '../src/common/keyed-lock';

describe('KeyedLock', () => {
    it('runs the tasks of one key in turn, past a failed one', async () => {
        const lock = new KeyedLock();
        const events: string[] = [];
        const task = (name: string, fails: boolean) => async () => {
            events.push(`${name} starts`);
            await new Promise((resolve) => setTimeout(resolve, 5));
            events.push(`${name} ends`);

            if (fails) {
                throw new Error(name);
            }
        };

        const results = await Promise.allSettled([
            lock.run('key', task('first', true)),
            lock.run('key', task('second', false)),
        ]);

        expect(results.map((result) => result.status)).toEqual([
            'rejected',
            'fulfilled',
        ]);
        expect(events).toEqual([
            'first starts',
            'first ends',
            'second starts',
            'second ends',
        ]);
    });

    it('does not hold up the tasks of another key', async () => {
        const lock = new KeyedLock();
        let release = (): void => undefined;
        const held = lock.run(
            'a',
            () =>
                new Promise<void>((resolve) => {
                    release = resolve;
                }),
        );

        expect(await lock.run('b', () => Promise.resolve('done'))).toBe('done');

        release();
        await held;
    });
});
