import type { User } from '@coorpus/prisma-client';
import { createParamDecorator, type ExecutionContext } from '@nestjs/common';

/** The user that JwtStrategy resolved for the request's bearer token. */
export const CurrentUser = createParamDecorator(
    (_data: unknown, context: ExecutionContext): User =>
        context.switchToHttp().getRequest<{ user: User }>().user,
);
