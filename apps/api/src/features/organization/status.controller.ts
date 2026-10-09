import type { User } from '@coorpus/prisma-client';
import type { Status, StatusListResponse } from '@coorpus/rest-contract';
import {
    Body,
    Controller,
    Delete,
    Get,
    HttpCode,
    HttpStatus,
    Param,
    Patch,
    Post,
    Put,
    UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ZodResponse } from 'nestjs-zod';

import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
    CreateStatusDto,
    SetDefaultStatusDto,
    StatusIdParamsDto,
    StatusListResponseDto,
    StatusResponseDto,
    UpdateStatusDto,
} from './status.dto';
import { StatusService } from './status.service';

@ApiTags('statuses')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('statuses')
export class StatusController {
    public constructor(private readonly statuses: StatusService) {}

    @Get()
    @ZodResponse({
        status: 200,
        description: 'The statuses in display order, and the default one.',
        type: StatusListResponseDto,
    })
    public findAll(@CurrentUser() user: User): Promise<StatusListResponse> {
        return this.statuses.findAll(user.id);
    }

    @Post()
    @ZodResponse({
        status: 201,
        description: 'The status was added at the end of the list.',
        type: StatusResponseDto,
    })
    public create(
        @Body() body: CreateStatusDto,
        @CurrentUser() user: User,
    ): Promise<Status> {
        return this.statuses.create(user.id, body);
    }

    @Put('default')
    @ZodResponse({
        status: 200,
        description: 'The statuses, with the new default.',
        type: StatusListResponseDto,
    })
    public setDefault(
        @Body() body: SetDefaultStatusDto,
        @CurrentUser() user: User,
    ): Promise<StatusListResponse> {
        return this.statuses.setDefault(user.id, body);
    }

    @Patch(':id')
    @ZodResponse({
        status: 200,
        description: 'The status, renamed.',
        type: StatusResponseDto,
    })
    public update(
        @Param() params: StatusIdParamsDto,
        @Body() body: UpdateStatusDto,
        @CurrentUser() user: User,
    ): Promise<Status> {
        return this.statuses.update(user.id, params.id, body);
    }

    @Delete(':id')
    @HttpCode(HttpStatus.NO_CONTENT)
    public remove(
        @Param() params: StatusIdParamsDto,
        @CurrentUser() user: User,
    ): Promise<void> {
        return this.statuses.remove(user.id, params.id);
    }
}
