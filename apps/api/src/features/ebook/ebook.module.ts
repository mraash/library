import { Module } from '@nestjs/common';

import { MetadataModule } from '../metadata/metadata.module';
import { EbookController } from './ebook.controller';
import { EbookService } from './ebook.service';
import { EbookBulkEditService } from './ebook-bulk-edit.service';

@Module({
    imports: [MetadataModule],
    controllers: [EbookController],
    providers: [EbookService, EbookBulkEditService],
})
export class EbookModule {}
