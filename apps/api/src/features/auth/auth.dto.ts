import {
    credentialsRequestSchema,
    emailConfirmationRequestSchema,
    emailConfirmationResponseSchema,
    emailDeliverySchema,
    emailRequestSchema,
    passwordResetRequestSchema,
    passwordResetResultResponseSchema,
    passwordResetTicketResponseSchema,
    refreshTokenRequestSchema,
    sessionSchema,
    userSchema,
} from '@coorpus/rest-contract';
import { createZodDto } from 'nestjs-zod';

export class CredentialsDto extends createZodDto(credentialsRequestSchema) {}

export class EmailDto extends createZodDto(emailRequestSchema) {}

export class RefreshTokenDto extends createZodDto(refreshTokenRequestSchema) {}

export class EmailConfirmationDto extends createZodDto(
    emailConfirmationRequestSchema,
) {}

export class PasswordResetDto extends createZodDto(
    passwordResetRequestSchema,
) {}

export class SessionResponseDto extends createZodDto(sessionSchema) {}

export class UserResponseDto extends createZodDto(userSchema) {}

export class EmailDeliveryResponseDto extends createZodDto(
    emailDeliverySchema,
) {}

export class EmailConfirmationResponseDto extends createZodDto(
    emailConfirmationResponseSchema,
) {}

export class PasswordResetTicketResponseDto extends createZodDto(
    passwordResetTicketResponseSchema,
) {}

export class PasswordResetResultResponseDto extends createZodDto(
    passwordResetResultResponseSchema,
) {}
