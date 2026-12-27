import { Module } from '@nestjs/common';

import { FieldValueService } from './field-value.service';
import { FieldValueRemovalService } from './field-value-removal.service';
import { EbookFileLock } from './file-metadata/ebook-file-lock';
import { FileMetadataService } from './file-metadata/file-metadata.service';
import { StoredFileMetadataService } from './file-metadata/stored-file-metadata.service';
import { MetadataFieldController } from './metadata-field.controller';
import { MetadataFieldService } from './metadata-field.service';
import { PinnedFieldController } from './pinned-field.controller';
import { PinnedFieldService } from './pinned-field.service';
import { SingleValueService } from './single-value.service';

@Module({
    controllers: [MetadataFieldController, PinnedFieldController],
    providers: [
        MetadataFieldService,
        PinnedFieldService,
        FieldValueService,
        FieldValueRemovalService,
        SingleValueService,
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
