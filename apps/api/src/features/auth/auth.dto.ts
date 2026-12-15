import {
    accountSchema,
    credentialsRequestSchema,
    emailConfirmationRequestSchema,
    emailConfirmationResponseSchema,
    emailDeliverySchema,
    emailRequestSchema,
    passwordChangeRequestSchema,
    passwordResetRequestSchema,
    passwordResetResultResponseSchema,
    passwordResetTicketResponseSchema,
    passwordSetRequestSchema,
    refreshTokenRequestSchema,
    sessionSchema,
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

export class PasswordChangeDto extends createZodDto(
    passwordChangeRequestSchema,
) {}

export class PasswordSetDto extends createZodDto(passwordSetRequestSchema) {}

export class SessionResponseDto extends createZodDto(sessionSchema) {}

export class AccountResponseDto extends createZodDto(accountSchema) {}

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
