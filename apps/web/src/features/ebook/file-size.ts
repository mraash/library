const BYTES_PER_KILOBYTE = 1024;

/** A file size as the design writes it: "640 KB", "18.4 MB". */
export function formatFileSize(bytes: number): string {
    const kilobytes = bytes / BYTES_PER_KILOBYTE;

    if (kilobytes < BYTES_PER_KILOBYTE) {
        return `${kilobytes.toFixed(0)} KB`;
    }

    return `${(kilobytes / BYTES_PER_KILOBYTE).toFixed(1)} MB`;
}
