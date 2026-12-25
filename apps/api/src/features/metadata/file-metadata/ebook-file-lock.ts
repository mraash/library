import { Injectable } from '@nestjs/common';

import { KeyedLock } from '../../../common/keyed-lock';

/**
 * Held, by e-book id, by everything that reads a stored file to write it
 * back or deletes it, so that a metadata change and a cover change made at
 * the same time do not undo each other.
 */
@Injectable()
export class EbookFileLock extends KeyedLock {}
