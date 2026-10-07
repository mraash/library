import { Global, Module } from '@nestjs/common';

import { FILE_STORAGE } from './file-storage';
import { LocalDiskFileStorage } from './local-disk-file-storage.service';

@Global()
@Module({
    providers: [{ provide: FILE_STORAGE, useClass: LocalDiskFileStorage }],
    exports: [FILE_STORAGE],
})
export class StorageModule {}
