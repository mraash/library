import type { User } from '@coorpus/prisma-client';
import type { Category, CategoryListResponse } from '@coorpus/rest-contract';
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
    UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ZodResponse } from 'nestjs-zod';

import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
    CategoryIdParamsDto,
    CategoryListResponseDto,
    CategoryResponseDto,
    CreateCategoryDto,
    UpdateCategoryDto,
} from './category.dto';
import { CategoryService } from './category.service';

@ApiTags('categories')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('categories')
export class CategoryController {
    public constructor(private readonly categories: CategoryService) {}

    @Get()
    @ZodResponse({
        status: 200,
        description: 'Every category of the tree, with its e-book count.',
        type: CategoryListResponseDto,
    })
    public findAll(@CurrentUser() user: User): Promise<CategoryListResponse> {
        return this.categories.findAll(user.id);
    }

    @Post()
    @ZodResponse({
        status: 201,
        description: 'The category was created.',
        type: CategoryResponseDto,
    })
    public create(
        @Body() body: CreateCategoryDto,
        @CurrentUser() user: User,
    ): Promise<Category> {
        return this.categories.create(user.id, body);
    }

    @Patch(':id')
    @ZodResponse({
        status: 200,
        description: 'The category, renamed or moved.',
        type: CategoryResponseDto,
    })
    public update(
        @Param() params: CategoryIdParamsDto,
        @Body() body: UpdateCategoryDto,
        @CurrentUser() user: User,
    ): Promise<Category> {
        return this.categories.update(user.id, params.id, body);
    }

    @Delete(':id')
    @HttpCode(HttpStatus.NO_CONTENT)
    public remove(
        @Param() params: CategoryIdParamsDto,
        @CurrentUser() user: User,
    ): Promise<void> {
        return this.categories.remove(user.id, params.id);
    }
}
