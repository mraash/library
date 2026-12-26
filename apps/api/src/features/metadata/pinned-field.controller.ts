import type { User } from '@coorpus/prisma-client';
import type { PinnedFields } from '@coorpus/rest-contract';
import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ZodResponse } from 'nestjs-zod';

import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PinnedFieldsDto } from './pinned-field.dto';
import { PinnedFieldService } from './pinned-field.service';

@ApiTags('pinned-fields')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('pinned-fields')
export class PinnedFieldController {
    public constructor(private readonly pinnedFields: PinnedFieldService) {}

    @Get()
    @ZodResponse({
        status: 200,
        description: 'The keys of the pinned fields, in display order.',
        type: PinnedFieldsDto,
    })
    public find(@CurrentUser() user: User): Promise<PinnedFields> {
        return this.pinnedFields.find(user.id);
    }

    @Put()
    @ZodResponse({
        status: 200,
        description: 'The pinned fields were replaced by the given ones.',
        type: PinnedFieldsDto,
    })
    public replace(
        @Body() body: PinnedFieldsDto,
        @CurrentUser() user: User,
    ): Promise<PinnedFields> {
        return this.pinnedFields.replace(user.id, body);
    }
}
