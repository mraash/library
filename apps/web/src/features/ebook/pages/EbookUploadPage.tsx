import { useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import type { ReactElement } from 'react';
import { useState } from 'react';

import { toFormError } from '../../../lib/forms';
import { Button } from '../../../ui/Button';
import { TextField } from '../../../ui/TextField';
import linkStyles from '../../../ui/TextLink.module.css';
import { sessionStore } from '../../auth/session.store';
import { createEbook } from '../ebook.api';
import styles from './EbookUploadPage.module.css';

export function EbookUploadPage(): ReactElement {
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const [file, setFile] = useState<File | null>(null);
    const [title, setTitle] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const submit = async (): Promise<void> => {
        if (file === null) {
            setError('Choose a file to upload');

            return;
        }

        setIsSubmitting(true);
        setError(null);

        try {
            await sessionStore.authorizedRequest((accessToken) =>
                createEbook(
                    file,
                    title === '' ? undefined : title,
                    accessToken,
                ),
            );
            await queryClient.invalidateQueries({ queryKey: ['ebooks'] });
            await navigate({ to: '/' });
        } catch (caught: unknown) {
            setError(toFormError(caught).message);
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <main className={styles.page}>
            <Link to="/" className={linkStyles.link}>
                ← Back to catalog
            </Link>
            <h1 className={styles.heading}>Upload an e-book</h1>
            <form
                className={styles.form}
                noValidate
                onSubmit={(event) => {
                    event.preventDefault();
                    void submit();
                }}
            >
                <label className={styles.fileField}>
                    <span className={styles.fileLabel}>
                        File (pdf, epub or fb2)
                    </span>
                    <input
                        type="file"
                        accept=".pdf,.epub,.fb2"
                        onChange={(event) => {
                            setFile(event.target.files?.[0] ?? null);
                        }}
                    />
                </label>
                <TextField
                    label="Title (optional)"
                    placeholder="Taken from the file name if left blank"
                    value={title}
                    onChange={(event) => {
                        setTitle(event.target.value);
                    }}
                />
                {error === null ? null : (
                    <p role="alert" className={styles.error}>
                        {error}
                    </p>
                )}
                <Button type="submit" disabled={isSubmitting}>
                    Upload
                </Button>
            </form>
        </main>
    );
}
