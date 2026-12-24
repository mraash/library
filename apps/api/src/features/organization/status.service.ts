import { Prisma, type Status as StoredStatus } from '@coorpus/prisma-client';
import type {
    CreateStatusRequest,
    SetDefaultStatusRequest,
    Status,
    StatusListResponse,
    UpdateStatusRequest,
} from '@coorpus/rest-contract';
import {
    ConflictException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../../prisma/prisma.service';

const STATUS_INCLUDE = {
    _count: { select: { ebooks: true } },
} as const satisfies Prisma.StatusInclude;

type StatusWithCount = Prisma.StatusGetPayload<{
    include: typeof STATUS_INCLUDE;
}>;

@Injectable()
export class StatusService {
    public constructor(private readonly prisma: PrismaService) {}

    public async findAll(userId: string): Promise<StatusListResponse> {
        const [statuses, user, noStatusEbookCount] = await Promise.all([
            this.prisma.status.findMany({
                where: { userId },
                include: STATUS_INCLUDE,
                orderBy: { position: 'asc' },
            }),
            this.prisma.user.findUniqueOrThrow({
                where: { id: userId },
                select: { defaultStatusId: true },
            }),
            this.prisma.ebook.count({ where: { userId, statusId: null } }),
        ]);

        return {
            items: statuses.map(toResponse),
            defaultStatusId: user.defaultStatusId,
            noStatusEbookCount,
        };
    }

    /** A new status goes last. */
    public async create(
        userId: string,
        request: CreateStatusRequest,
    ): Promise<Status> {
        await this.assertNameFree(userId, request.name, null);

        const last = await this.prisma.status.aggregate({
            where: { userId },
            _max: { position: true },
        });

        const created = await this.prisma.status.create({
            data: {
                userId,
                name: request.name,
                position: (last._max.position ?? -1) + 1,
            },
            include: STATUS_INCLUDE,
        });

        return toResponse(created);
    }

    public async update(
        userId: string,
        id: string,
        request: UpdateStatusRequest,
    ): Promise<Status> {
        const status = await this.findOwned(userId, id);

        await this.assertNameFree(userId, request.name, status.id);

        const updated = await this.prisma.status.update({
            where: { id: status.id },
            data: { name: request.name },
            include: STATUS_INCLUDE,
        });

        return toResponse(updated);
    }

    /**
     * A status still set on some e-book cannot be deleted. Deleting the
     * default status leaves new e-books with none.
     */
    public async remove(userId: string, id: string): Promise<void> {
        const status = await this.findOwned(userId, id);
        const ebookCount = await this.prisma.ebook.count({
            where: { statusId: status.id },
        });

        if (ebookCount > 0) {
            throw new ConflictException('This status is still in use');
        }

        await this.prisma.status.delete({ where: { id: status.id } });
    }

    public async setDefault(
        userId: string,
        request: SetDefaultStatusRequest,
    ): Promise<StatusListResponse> {
        if (request.statusId !== null) {
            await this.findOwned(userId, request.statusId);
        }

        await this.prisma.user.update({
            where: { id: userId },
            data: { defaultStatusId: request.statusId },
        });

        return this.findAll(userId);
    }

    /** Fails unless the status exists and belongs to the user. */
    public async findOwned(userId: string, id: string): Promise<StoredStatus> {
        const status = await this.prisma.status.findFirst({
            where: { id, userId },
        });

        if (status === null) {
            throw new NotFoundException('Status not found');
        }

        return status;
    }

    /** Names are unique per user ignoring case. */
    private async assertNameFree(
        userId: string,
        name: string,
        exceptId: string | null,
    ): Promise<void> {
        const existing = await this.prisma.status.findFirst({
            where: {
                userId,
                name: { equals: name, mode: Prisma.QueryMode.insensitive },
                ...(exceptId !== null ? { id: { not: exceptId } } : {}),
            },
        });

        if (existing !== null) {
            throw new ConflictException(
                'A status with this name already exists',
            );
        }
    }
}

function toResponse(status: StatusWithCount): Status {
    return {
        id: status.id,
        name: status.name,
        ebookCount: status._count.ebooks,
    };
}
