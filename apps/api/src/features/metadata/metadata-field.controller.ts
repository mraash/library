import type { User } from '@coorpus/prisma-client';
import type {
    MetadataField,
    MetadataFieldListResponse,
    MetadataFieldValueListResponse,
} from '@coorpus/rest-contract';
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
import { FieldValueService } from './field-value.service';
import { FieldValueRemovalService } from './field-value-removal.service';
import {
    CreateMetadataFieldDto,
    DeleteFieldValuesDto,
    MergeFieldValuesDto,
    MetadataFieldKeyParamsDto,
    MetadataFieldListResponseDto,
    MetadataFieldResponseDto,
    MetadataFieldValueListResponseDto,
    ReplaceFieldValueDto,
    UpdateMetadataFieldDto,
} from './metadata-field.dto';
import { MetadataFieldService } from './metadata-field.service';

@ApiTags('metadata-fields')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('metadata-fields')
export class MetadataFieldController {
    public constructor(
        private readonly fields: MetadataFieldService,
        private readonly values: FieldValueService,
        private readonly valueRemovals: FieldValueRemovalService,
    ) {}

    @Get()
    @ZodResponse({
        status: 200,
        description:
            'Every field, default and custom, with how many e-books use it.',
        type: MetadataFieldListResponseDto,
    })
    public findAll(
        @CurrentUser() user: User,
    ): Promise<MetadataFieldListResponse> {
        return this.fields.findAll(user.id);
    }

    @Post()
    @ZodResponse({
        status: 201,
        description: 'The custom field was created.',
        type: MetadataFieldResponseDto,
    })
    public create(
        @Body() body: CreateMetadataFieldDto,
        @CurrentUser() user: User,
    ): Promise<MetadataField> {
        return this.fields.create(user.id, body);
    }

    @Patch(':key')
    @ZodResponse({
        status: 200,
        description: 'The field with the changes made.',
        type: MetadataFieldResponseDto,
    })
    public update(
        @Param() params: MetadataFieldKeyParamsDto,
        @Body() body: UpdateMetadataFieldDto,
        @CurrentUser() user: User,
    ): Promise<MetadataField> {
        return this.fields.update(user.id, params.key, body);
    }

    @Delete(':key')
    @HttpCode(HttpStatus.NO_CONTENT)
    public remove(
        @Param() params: MetadataFieldKeyParamsDto,
        @CurrentUser() user: User,
    ): Promise<void> {
        return this.fields.remove(user.id, params.key);
    }

    @Get(':key/values')
    @ZodResponse({
        status: 200,
        description:
            'The distinct values of a field and how many e-books hold each.',
        type: MetadataFieldValueListResponseDto,
    })
    public findValues(
        @Param() params: MetadataFieldKeyParamsDto,
        @CurrentUser() user: User,
    ): Promise<MetadataFieldValueListResponse> {
        return this.fields.findValues(user.id, params.key);
    }

    /** A value may hold any character, so it travels in the body. */
    @Put(':key/values')
    @HttpCode(HttpStatus.NO_CONTENT)
    public replaceValue(
        @Param() params: MetadataFieldKeyParamsDto,
        @Body() body: ReplaceFieldValueDto,
        @CurrentUser() user: User,
    ): Promise<void> {
        return this.values.replace(user.id, params.key, body);
    }

    @Post(':key/values/merge')
    @HttpCode(HttpStatus.NO_CONTENT)
    public mergeValues(
        @Param() params: MetadataFieldKeyParamsDto,
        @Body() body: MergeFieldValuesDto,
        @CurrentUser() user: User,
    ): Promise<void> {
        return this.values.merge(user.id, params.key, body);
    }

    /** A POST, as not everything on the way passes on the body of a DELETE. */
    @Post(':key/values/delete')
    @HttpCode(HttpStatus.NO_CONTENT)
    public removeValues(
        @Param() params: MetadataFieldKeyParamsDto,
        @Body() body: DeleteFieldValuesDto,
        @CurrentUser() user: User,
    ): Promise<void> {
        return this.valueRemovals.remove(user.id, params.key, body.values);
    }
}
