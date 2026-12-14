import {
    type Category as StoredCategory,
    Prisma,
} from '@coorpus/prisma-client';
import type {
    Category,
    CategoryListResponse,
    CreateCategoryRequest,
    UpdateCategoryRequest,
} from '@coorpus/rest-contract';
import {
    BadRequestException,
    ConflictException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../../prisma/prisma.service';

const CATEGORY_INCLUDE = {
    _count: { select: { ebooks: true } },
} as const satisfies Prisma.CategoryInclude;

type CategoryWithCount = Prisma.CategoryGetPayload<{
    include: typeof CATEGORY_INCLUDE;
}>;

@Injectable()
export class CategoryService {
    public constructor(private readonly prisma: PrismaService) {}

    public async findAll(userId: string): Promise<CategoryListResponse> {
        const categories = await this.prisma.category.findMany({
            where: { userId },
            include: CATEGORY_INCLUDE,
        });

        return {
            items: categories
                .sort((left, right) => compareNames(left.name, right.name))
                .map(toResponse),
        };
    }

    public async create(
        userId: string,
        request: CreateCategoryRequest,
    ): Promise<Category> {
        if (request.parentId !== null) {
            await this.findOwned(userId, request.parentId);
        }

        await this.assertNameFree(userId, request.parentId, request.name, null);

        const created = await this.prisma.category.create({
            data: { userId, parentId: request.parentId, name: request.name },
            include: CATEGORY_INCLUDE,
        });

        return toResponse(created);
    }

    public async update(
        userId: string,
        id: string,
        request: UpdateCategoryRequest,
    ): Promise<Category> {
        const category = await this.findOwned(userId, id);
        const parentId =
            request.parentId === undefined
                ? category.parentId
                : request.parentId;

        if (parentId !== null && parentId !== category.parentId) {
            await this.assertMovable(userId, category.id, parentId);
        }

        await this.assertNameFree(
            userId,
            parentId,
            request.name ?? category.name,
            category.id,
        );

        const updated = await this.prisma.category.update({
            where: { id: category.id },
            data: {
                parentId,
                ...(request.name !== undefined ? { name: request.name } : {}),
            },
            include: CATEGORY_INCLUDE,
        });

        return toResponse(updated);
    }

    /** Only an empty category goes: no sub-categories and no e-books. */
    public async remove(userId: string, id: string): Promise<void> {
        const category = await this.findOwned(userId, id);

        const [childCount, ebookCount] = await Promise.all([
            this.prisma.category.count({ where: { parentId: category.id } }),
            this.prisma.ebook.count({ where: { categoryId: category.id } }),
        ]);

        if (childCount > 0) {
            throw new ConflictException('This category has sub-categories');
        }

        if (ebookCount > 0) {
            throw new ConflictException('This category has e-books');
        }

        await this.prisma.category.delete({ where: { id: category.id } });
    }

    /** Fails unless the category exists and belongs to the user. */
    public async findOwned(
        userId: string,
        id: string,
    ): Promise<StoredCategory> {
        const category = await this.prisma.category.findFirst({
            where: { id, userId },
        });

        if (category === null) {
            throw new NotFoundException('Category not found');
        }

        return category;
    }

    /** The new parent must be the user's and lie outside the moved subtree. */
    private async assertMovable(
        userId: string,
        id: string,
        parentId: string,
    ): Promise<void> {
        await this.findOwned(userId, parentId);

        const categories = await this.prisma.category.findMany({
            where: { userId },
            select: { id: true, parentId: true },
        });
        const parentById = new Map(
            categories.map((category) => [category.id, category.parentId]),
        );

        let current: string | null = parentId;

        while (current !== null) {
            if (current === id) {
                throw new BadRequestException(
                    'A category cannot move under itself or its sub-categories',
                );
            }

            current = parentById.get(current) ?? null;
        }
    }

    /** Sibling names are unique ignoring case. */
    private async assertNameFree(
        userId: string,
        parentId: string | null,
        name: string,
        exceptId: string | null,
    ): Promise<void> {
        const existing = await this.prisma.category.findFirst({
            where: {
                userId,
                parentId,
                name: { equals: name, mode: Prisma.QueryMode.insensitive },
                ...(exceptId !== null ? { id: { not: exceptId } } : {}),
            },
        });

        if (existing !== null) {
            throw new ConflictException(
                'A category with this name already exists here',
            );
        }
    }
}

/** Ignores case and accents, and puts numbers in names in numeric order. */
function compareNames(left: string, right: string): number {
    return left.localeCompare(right, undefined, {
        sensitivity: 'base',
        numeric: true,
    });
}

function toResponse(category: CategoryWithCount): Category {
    return {
        id: category.id,
        parentId: category.parentId,
        name: category.name,
        ebookCount: category._count.ebooks,
    };
}
