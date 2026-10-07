import {
    type UpdateEbookInput,
    type UpdateEbookRequest,
    updateEbookRequestSchema,
} from '@coorpus/rest-contract';
import { zodResolver } from '@hookform/resolvers/zod';
import type { ReactElement } from 'react';
import { useForm } from 'react-hook-form';

import { Button } from '../../../ui/Button';
import { TextField } from '../../../ui/TextField';
import styles from './EbookForm.module.css';

interface EbookFormProps {
    readonly defaultTitle: string;
    readonly onSubmit: (request: UpdateEbookRequest) => Promise<void>;
}

/** Edits the metadata E-02 has: the title. */
export function EbookForm({
    defaultTitle,
    onSubmit,
}: EbookFormProps): ReactElement {
    const {
        register,
        handleSubmit,
        formState: { errors, isSubmitting },
    } = useForm<UpdateEbookInput, unknown, UpdateEbookRequest>({
        resolver: zodResolver(updateEbookRequestSchema),
        defaultValues: { title: defaultTitle },
    });

    return (
        <form
            className={styles.form}
            noValidate
            onSubmit={(event) => {
                void handleSubmit(onSubmit)(event);
            }}
        >
            <TextField
                label="Title"
                error={errors.title?.message}
                {...register('title')}
            />
            <Button type="submit" disabled={isSubmitting}>
                Save
            </Button>
        </form>
    );
}
