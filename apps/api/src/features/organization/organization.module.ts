import { Module } from '@nestjs/common';

import { CategoryController } from './category.controller';
import { CategoryService } from './category.service';
import { StatusController } from './status.controller';
import { StatusService } from './status.service';

@Module({
    controllers: [CategoryController, StatusController],
    providers: [CategoryService, StatusService],
    exports: [CategoryService, StatusService],
})
export class OrganizationModule {}
