import type { Prisma } from '@coorpus/prisma-client';
import { ConflictException } from '@nestjs/common';

/**
 * Puts the language among the user's, if it is not there yet. The list is
 * changed in place, so that uploads in parallel do not undo each other.
 */
export async function addLanguage(
    tx: Prisma.TransactionClient,
    userId: string,
    code: string,
): Promise<void> {
    await tx.$executeRaw`
        UPDATE "users"
        SET "languages" = array_append("languages", ${code})
        WHERE "id" = ${userId}::uuid AND NOT ${code} = ANY("languages")`;
}

/** Puts one language in the place of another; they may become one. */
export async function renameLanguage(
    tx: Prisma.TransactionClient,
    userId: string,
    code: string,
    newCode: string,
): Promise<void> {
    await tx.$executeRaw`
        UPDATE "users"
        SET "languages" = CASE
            WHEN ${newCode} = ANY("languages")
                THEN array_remove("languages", ${code})
            ELSE array_replace("languages", ${code}, ${newCode})
        END
        WHERE "id" = ${userId}::uuid`;
}

/** Takes the languages out of the user's. */
export async function removeLanguages(
    tx: Prisma.TransactionClient,
    userId: string,
    codes: readonly string[],
): Promise<void> {
    for (const code of codes) {
        await tx.$executeRaw`
            UPDATE "users"
            SET "languages" = array_remove("languages", ${code})
            WHERE "id" = ${userId}::uuid`;
    }
}

/**
 * Replaces the user's languages. One that some e-book still has cannot be
 * removed.
 */
export async function replaceLanguages(
    tx: Prisma.TransactionClient,
    userId: string,
    codes: readonly string[],
): Promise<void> {
    await tx.user.update({
        where: { id: userId },
        data: { languages: [...codes] },
    });

    const orphaned = await tx.ebook.findFirst({
        where: { userId, language: { notIn: [...codes] } },
        select: { language: true },
    });

    if (orphaned !== null) {
        // Undoes the replacement too.
        throw new ConflictException(
            `The option "${orphaned.language ?? ''}" is still in use`,
        );
    }
}
