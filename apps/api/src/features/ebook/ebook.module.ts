import { Module } from '@nestjs/common';

import { MetadataModule } from '../metadata/metadata.module';
import { OrganizationModule } from '../organization/organization.module';
import { EbookController } from './ebook.controller';
import { EbookService } from './ebook.service';
import { EbookBulkEditService } from './ebook-bulk-edit.service';
import { EbookCoverService } from './ebook-cover.service';
import { EbookFileService } from './ebook-file.service';

@Module({
    imports: [MetadataModule, OrganizationModule],
    controllers: [EbookController],
    providers: [
        EbookService,
        EbookBulkEditService,
        EbookCoverService,
        EbookFileService,
    ],
})
export class EbookModule {}
