import {
    isOrganizationFieldKey,
    type PinnedFields,
    pinnedFieldsSchema,
} from '@coorpus/rest-contract';
import { BadRequestException, Injectable } from '@nestjs/common';

import { PrismaService } from '../../prisma/prisma.service';
import { resolveFieldRef } from './field-ref';
import { MetadataFieldService } from './metadata-field.service';

/** The fields a user pinned for quick access. */
@Injectable()
export class PinnedFieldService {
    public constructor(
        private readonly prisma: PrismaService,
        private readonly fields: MetadataFieldService,
    ) {}

    public async find(userId: string): Promise<PinnedFields> {
        const user = await this.prisma.user.findUniqueOrThrow({
            where: { id: userId },
            select: { pinnedFields: true },
        });

        return pinnedFieldsSchema.parse({ keys: user.pinnedFields });
    }

    public async replace(
        userId: string,
        request: PinnedFields,
    ): Promise<PinnedFields> {
        const customFields = await this.fields.findCustomFields(userId);

        for (const key of request.keys) {
            if (
                !isOrganizationFieldKey(key) &&
                resolveFieldRef(key, customFields).type === 'longText'
            ) {
                throw new BadRequestException(
                    'A long text field cannot be pinned',
                );
            }
        }

        await this.prisma.user.update({
            where: { id: userId },
            data: { pinnedFields: request.keys },
        });

        return request;
    }
}
