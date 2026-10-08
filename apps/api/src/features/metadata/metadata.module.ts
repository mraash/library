import { Module } from '@nestjs/common';

import { FileMetadataService } from './file-metadata/file-metadata.service';
import { MetadataFieldController } from './metadata-field.controller';
import { MetadataFieldService } from './metadata-field.service';

@Module({
    controllers: [MetadataFieldController],
    providers: [MetadataFieldService, FileMetadataService],
    exports: [MetadataFieldService, FileMetadataService],
})
export class MetadataModule {}
