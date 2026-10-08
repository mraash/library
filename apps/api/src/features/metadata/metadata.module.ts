import { Module } from '@nestjs/common';

import { MetadataFieldController } from './metadata-field.controller';
import { MetadataFieldService } from './metadata-field.service';

@Module({
    controllers: [MetadataFieldController],
    providers: [MetadataFieldService],
    exports: [MetadataFieldService],
})
export class MetadataModule {}
