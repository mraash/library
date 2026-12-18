import type { User } from '@coorpus/prisma-client';
import type { StorageUsageResponse } from '@coorpus/rest-contract';
import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ZodResponse } from 'nestjs-zod';

import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { StorageUsageResponseDto } from './storage-usage.dto';
import { StorageUsageService } from './storage-usage.service';

@ApiTags('storage usage')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('storage-usage')
export class StorageUsageController {
    public constructor(private readonly storageUsage: StorageUsageService) {}

    @Get()
    @ZodResponse({
        status: 200,
        description: "What the user's files take up, and the limit.",
        type: StorageUsageResponseDto,
    })
    public find(@CurrentUser() user: User): Promise<StorageUsageResponse> {
        return this.storageUsage.find(user.id);
    }
}
