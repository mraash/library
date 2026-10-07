import type { Readable } from 'node:stream';

/** Where uploaded e-book files live, behind a swappable storage backend. */
export interface FileStorage {
    save(key: string, data: Buffer): Promise<void>;
    read(key: string): Promise<Readable>;
    delete(key: string): Promise<void>;
}

export const FILE_STORAGE = Symbol('FILE_STORAGE');
