import {
    STORAGE_FULL_MESSAGE,
    type StorageUsageResponse,
} from '@coorpus/rest-contract';
import { Injectable, PayloadTooLargeException } from '@nestjs/common';

import { PrismaService } from '../../prisma/prisma.service';

const BYTES_PER_GIGABYTE = 1024 ** 3;

/** How much the files of one user may take up together. */
export const STORAGE_LIMIT_BYTES = 15 * BYTES_PER_GIGABYTE;

/** The storage a user's e-book files take up. Cover images are not counted. */
@Injectable()
export class StorageUsageService {
    public constructor(private readonly prisma: PrismaService) {}

    public async find(userId: string): Promise<StorageUsageResponse> {
        return {
            usedBytes: await this.usedBytes(userId),
            limitBytes: STORAGE_LIMIT_BYTES,
        };
    }

    /** Refuses a new file that would take the user over the limit. */
    public async ensureFits(userId: string, fileBytes: number): Promise<void> {
        const usedBytes = await this.usedBytes(userId);

        if (usedBytes + fileBytes > STORAGE_LIMIT_BYTES) {
            throw new PayloadTooLargeException(STORAGE_FULL_MESSAGE);
        }
    }

    private async usedBytes(userId: string): Promise<number> {
        const { _sum: sum } = await this.prisma.ebook.aggregate({
            where: { userId },
            _sum: { fileSizeBytes: true },
        });

        // Null when the user has no files.
        return sum.fileSizeBytes ?? 0;
    }
}
