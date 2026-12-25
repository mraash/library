import { once } from 'node:events';
import { extname } from 'node:path';

import type { User } from '@coorpus/prisma-client';
import type {
    BulkEditResponse,
    Ebook,
    EbookListResponse,
    FileMetadataPreview,
} from '@coorpus/rest-contract';
import {
    BadRequestException,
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
    Query,
    StreamableFile,
    UploadedFile,
    UseGuards,
    UseInterceptors,
} from '@nestjs/common';
import {
    FileInterceptor,
    type MulterModuleOptions,
} from '@nestjs/platform-express';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ZipArchive } from 'archiver';
import { ZodResponse } from 'nestjs-zod';

import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
    AttachFileDto,
    BulkEditDto,
    BulkEditResponseDto,
    ChangeCoverDto,
    CreateEbookDto,
    CreateEmptyEbookDto,
    DeleteManyDto,
    DownloadManyDto,
    EbookListQueryDto,
    EbookListResponseDto,
    EbookResponseDto,
    FileMetadataPreviewDto,
    UpdateEbookDto,
} from './ebook.dto';
import { EbookService } from './ebook.service';
import { EbookBulkEditService } from './ebook-bulk-edit.service';
import { EbookCoverService } from './ebook-cover.service';
import { EbookFileService } from './ebook-file.service';
import { formatInfoForStored } from './ebook-format';

const BYTES_PER_MEGABYTE = 1024 * 1024;
const MAX_UPLOAD_BYTES = 200 * BYTES_PER_MEGABYTE;

const EBOOK_FILE_UPLOAD: MulterModuleOptions = {
    limits: { fileSize: MAX_UPLOAD_BYTES },
    // Browsers send the file name as raw UTF-8; multer defaults to Latin-1.
    defParamCharset: 'utf8',
};

@ApiTags('ebooks')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('ebooks')
export class EbookController {
    public constructor(
        private readonly ebooks: EbookService,
        private readonly bulkEdits: EbookBulkEditService,
        private readonly covers: EbookCoverService,
        private readonly ebookFiles: EbookFileService,
    ) {}

    @Post()
    @UseInterceptors(FileInterceptor('file', EBOOK_FILE_UPLOAD))
    @ZodResponse({
        status: 201,
        description: 'The e-book was created from the uploaded file.',
        type: EbookResponseDto,
    })
    public create(
        @UploadedFile() file: Express.Multer.File | undefined,
        @Body() body: CreateEbookDto,
        @CurrentUser() user: User,
    ): Promise<Ebook> {
        if (file === undefined) {
            throw new BadRequestException('A file is required');
        }

        return this.ebooks.create(user.id, file, body.title);
    }

    @Post('empty')
    @ZodResponse({
        status: 201,
        description: 'The e-book was created with no file attached.',
        type: EbookResponseDto,
    })
    public createEmpty(
        @Body() body: CreateEmptyEbookDto,
        @CurrentUser() user: User,
    ): Promise<Ebook> {
        return this.ebooks.createEmpty(user.id, body);
    }

    @Get()
    @ZodResponse({
        status: 200,
        description: 'A page of the catalog, filtered, sorted and searched.',
        type: EbookListResponseDto,
    })
    public findMany(
        @Query() query: EbookListQueryDto,
        @CurrentUser() user: User,
    ): Promise<EbookListResponse> {
        return this.ebooks.findMany(user.id, query);
    }

    @Patch()
    @ZodResponse({
        status: 200,
        description: 'The changes were applied to every selected e-book.',
        type: BulkEditResponseDto,
    })
    public bulkEdit(
        @Body() body: BulkEditDto,
        @CurrentUser() user: User,
    ): Promise<BulkEditResponse> {
        return this.bulkEdits.bulkEdit(user.id, body);
    }

    /** Declared before the routes under ":id", which would take a slug. */
    @Get('by-slug/:slug')
    @ZodResponse({
        status: 200,
        description: 'The e-book with the slug.',
        type: EbookResponseDto,
    })
    public findBySlug(
        @Param('slug') slug: string,
        @CurrentUser() user: User,
    ): Promise<Ebook> {
        return this.ebooks.findBySlug(user.id, slug);
    }

    @Get(':id')
    @ZodResponse({
        status: 200,
        description: 'A single e-book.',
        type: EbookResponseDto,
    })
    public findOne(
        @Param('id') id: string,
        @CurrentUser() user: User,
    ): Promise<Ebook> {
        return this.ebooks.findOne(user.id, id);
    }

    @Patch(':id')
    @ZodResponse({
        status: 200,
        description: 'The e-book with its metadata updated.',
        type: EbookResponseDto,
    })
    public update(
        @Param('id') id: string,
        @Body() body: UpdateEbookDto,
        @CurrentUser() user: User,
    ): Promise<Ebook> {
        return this.ebooks.update(user.id, id, body);
    }

    @Delete(':id')
    @HttpCode(HttpStatus.NO_CONTENT)
    public remove(
        @Param('id') id: string,
        @CurrentUser() user: User,
    ): Promise<void> {
        return this.ebooks.remove(user.id, id);
    }

    /** A POST, as not everything on the way passes on the body of a DELETE. */
    @Post('delete')
    @HttpCode(HttpStatus.NO_CONTENT)
    public removeMany(
        @Body() body: DeleteManyDto,
        @CurrentUser() user: User,
    ): Promise<void> {
        return this.ebooks.removeMany(user.id, body.ids);
    }

    @Get(':id/download')
    public async downloadOne(
        @Param('id') id: string,
        @CurrentUser() user: User,
    ): Promise<StreamableFile> {
        const { ebook, data } = await this.ebooks.readFile(user.id, id);
        const contentType =
            ebook.format === null
                ? 'application/octet-stream'
                : formatInfoForStored(ebook.format).contentType;

        return new StreamableFile(data, {
            type: contentType,
            disposition: attachmentDisposition(ebook.filename ?? ebook.title),
        });
    }

    @Get(':id/cover')
    public async cover(
        @Param('id') id: string,
        @CurrentUser() user: User,
    ): Promise<StreamableFile> {
        const cover = await this.covers.read(user.id, id);

        return new StreamableFile(cover.data, { type: cover.type.mediaType });
    }

    @Put(':id/cover')
    @UseInterceptors(
        FileInterceptor('image', { limits: { fileSize: MAX_UPLOAD_BYTES } }),
    )
    @ZodResponse({
        status: 200,
        description: 'The e-book with the image written into its file.',
        type: EbookResponseDto,
    })
    public async changeCover(
        @Param('id') id: string,
        @UploadedFile() image: Express.Multer.File | undefined,
        @Body() body: ChangeCoverDto,
        @CurrentUser() user: User,
    ): Promise<Ebook> {
        if (image === undefined) {
            throw new BadRequestException('An image is required');
        }

        await this.covers.change(user.id, id, image.buffer, body.placement);

        return this.ebooks.findOne(user.id, id);
    }

    @Post(':id/file/preview')
    @HttpCode(HttpStatus.OK)
    @UseInterceptors(FileInterceptor('file', EBOOK_FILE_UPLOAD))
    @ZodResponse({
        status: 200,
        description:
            'What the file holds; nothing is stored. Only for an empty e-book.',
        type: FileMetadataPreviewDto,
    })
    public previewFile(
        @Param('id') id: string,
        @UploadedFile() file: Express.Multer.File | undefined,
        @CurrentUser() user: User,
    ): Promise<FileMetadataPreview> {
        if (file === undefined) {
            throw new BadRequestException('A file is required');
        }

        return this.ebookFiles.preview(user.id, id, file);
    }

    @Put(':id/file')
    @UseInterceptors(FileInterceptor('file', EBOOK_FILE_UPLOAD))
    @ZodResponse({
        status: 200,
        description:
            'The empty e-book with the file attached and the choices applied.',
        type: EbookResponseDto,
    })
    public async attachFile(
        @Param('id') id: string,
        @UploadedFile() file: Express.Multer.File | undefined,
        @Body() body: AttachFileDto,
        @CurrentUser() user: User,
    ): Promise<Ebook> {
        if (file === undefined) {
            throw new BadRequestException('A file is required');
        }

        await this.ebookFiles.attach(user.id, id, file, body.choices);

        return this.ebooks.findOne(user.id, id);
    }

    @Post('download')
    @HttpCode(HttpStatus.OK)
    public async downloadMany(
        @Body() body: DownloadManyDto,
        @CurrentUser() user: User,
    ): Promise<StreamableFile> {
        const ebooks = await this.ebooks.findManyOwned(user.id, body.ids);
        const archive = new ZipArchive();
        const usedNames = new Set<string>();
        const entries = ebooks
            .filter((ebook) => ebook.storageKey !== null)
            .map((ebook) => ({
                name: uniqueName(usedNames, ebook.filename ?? ebook.title),
                read: () => this.ebooks.fileWithMetadata(user.id, ebook),
            }));

        // The archive streams out while entries are still being added.
        appendOneByOne(archive, entries).catch((error: unknown) => {
            archive.destroy(
                error instanceof Error ? error : new Error(String(error)),
            );
        });

        return new StreamableFile(archive, {
            type: 'application/zip',
            disposition: 'attachment; filename="ebooks.zip"',
        });
    }
}

/**
 * Reads each file only once the previous entry is written, so an archive of
 * many e-books holds one file in memory at a time.
 */
async function appendOneByOne(
    archive: ZipArchive,
    entries: readonly { name: string; read: () => Promise<Buffer> }[],
): Promise<void> {
    for (const entry of entries) {
        archive.append(await entry.read(), { name: entry.name });
        await once(archive, 'entry');
    }

    await archive.finalize();
}

const NON_ASCII_OR_QUOTE = /[^\x20-\x7e]|["\\]/g;

/**
 * A header value may only carry Latin-1, so the name goes in twice (RFC 6266):
 * an ASCII approximation for old clients, and the exact UTF-8 name.
 */
function attachmentDisposition(filename: string): string {
    const fallback = filename.replace(NON_ASCII_OR_QUOTE, '_');
    const encoded = encodeURIComponent(filename).replace(
        /['()*]/g,
        (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
    );

    return `attachment; filename="${fallback}"; filename*=UTF-8''${encoded}`;
}

/** Appends a counter before the extension so duplicate names stay unique. */
function uniqueName(used: Set<string>, name: string): string {
    if (!used.has(name)) {
        used.add(name);

        return name;
    }

    const extension = extname(name);
    const stem = name.slice(0, name.length - extension.length);

    let counter = 2;
    let candidate = `${stem} (${String(counter)})${extension}`;

    while (used.has(candidate)) {
        counter += 1;
        candidate = `${stem} (${String(counter)})${extension}`;
    }

    used.add(candidate);

    return candidate;
}
