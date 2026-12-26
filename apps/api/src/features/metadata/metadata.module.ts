import { Module } from '@nestjs/common';

import { EbookFileLock } from './file-metadata/ebook-file-lock';
import { FileMetadataService } from './file-metadata/file-metadata.service';
import { StoredFileMetadataService } from './file-metadata/stored-file-metadata.service';
import { MetadataFieldController } from './metadata-field.controller';
import { MetadataFieldService } from './metadata-field.service';
import { PinnedFieldController } from './pinned-field.controller';
import { PinnedFieldService } from './pinned-field.service';
import { ValueAliasService } from './value-alias.service';

@Module({
    controllers: [MetadataFieldController, PinnedFieldController],
    providers: [
        MetadataFieldService,
        PinnedFieldService,
        ValueAliasService,
        FileMetadataService,
        StoredFileMetadataService,
        EbookFileLock,
    ],
    exports: [
        MetadataFieldService,
        FileMetadataService,
        StoredFileMetadataService,
        EbookFileLock,
    ],
})
export class MetadataModule {}
