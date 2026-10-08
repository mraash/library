import { buffer as readStream } from 'node:stream/consumers';

import { ZipArchive } from 'archiver';
import { type Entry, fromBufferPromise, type ZipFile } from 'yauzl';

/** Guards against an archive that inflates far beyond any real e-book. */
const MAX_UNCOMPRESSED_BYTES = 1024 * 1024 * 1024;

/** An opened archive whose entries are read on demand. */
export class ZipReader {
    private constructor(
        private readonly file: ZipFile,
        private readonly entries: readonly Entry[],
    ) {}

    public static async open(data: Buffer): Promise<ZipReader> {
        const file = await fromBufferPromise(data, {
            lazyEntries: true,
            validateEntrySizes: true,
        });
        const entries: Entry[] = [];
        let total = 0;

        for await (const entry of file.eachEntry()) {
            total += entry.uncompressedSize;

            if (total > MAX_UNCOMPRESSED_BYTES) {
                throw new Error('The archive inflates beyond the size limit');
            }

            entries.push(entry);
        }

        return new ZipReader(file, entries);
    }

    public get names(): string[] {
        return this.entries.map((entry) => entry.fileName);
    }

    /** An entry's content, or null when the archive has no such entry. */
    public async read(name: string): Promise<Buffer | null> {
        const entry = this.entries.find(
            (candidate) => candidate.fileName === name,
        );

        if (entry === undefined) {
            return null;
        }

        return readStream(await this.file.openReadStreamPromise(entry));
    }
}

export interface ZipEntry {
    readonly name: string;
    readonly data: Buffer;
}

/**
 * Writes an archive in the given entry order. An EPUB needs its `mimetype`
 * entry first and uncompressed, so that entry is always stored.
 */
export async function writeZip(entries: readonly ZipEntry[]): Promise<Buffer> {
    const archive = new ZipArchive({ zlib: { level: 9 } });
    const output = readStream(archive);

    for (const entry of entries) {
        archive.append(entry.data, {
            name: entry.name,
            store: entry.name === 'mimetype',
        });
    }

    await archive.finalize();

    return output;
}
