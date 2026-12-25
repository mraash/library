import { Module } from '@nestjs/common';

import { EbookFileLock } from './file-metadata/ebook-file-lock';
import { FileMetadataService } from './file-metadata/file-metadata.service';
import { StoredFileMetadataService } from './file-metadata/stored-file-metadata.service';
import { MetadataFieldController } from './metadata-field.controller';
import { MetadataFieldService } from './metadata-field.service';

@Module({
    controllers: [MetadataFieldController],
    providers: [
        MetadataFieldService,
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
