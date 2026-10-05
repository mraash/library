type ClassNameValue = string | false | null | undefined;

/** Joins the class names that are actually set. */
export function classNames(...values: ClassNameValue[]): string {
    return values.filter((value) => typeof value === 'string').join(' ');
}
