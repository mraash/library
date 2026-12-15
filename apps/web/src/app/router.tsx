import {
    type EmailConfirmationResult,
    metadataFieldKeySchema,
} from '@coorpus/rest-contract';
import { t } from '@lingui/core/macro';
import {
    createRootRoute,
    createRoute,
    createRouter,
    Outlet,
    redirect,
} from '@tanstack/react-router';
import { z } from 'zod';

import { AccountPage } from '../features/account/AccountPage';
import {
    confirmEmail,
    fetchCurrentUser,
    inspectPasswordReset,
} from '../features/auth/auth.api';
import { ConfirmEmailPage } from '../features/auth/pages/ConfirmEmailPage';
import { GoogleSignInPage } from '../features/auth/pages/GoogleSignInPage';
import { LogInPage } from '../features/auth/pages/LogInPage';
import { NewPasswordPage } from '../features/auth/pages/NewPasswordPage';
import { ResetPasswordCheckEmailPage } from '../features/auth/pages/ResetPasswordCheckEmailPage';
import { ResetPasswordPage } from '../features/auth/pages/ResetPasswordPage';
import { SignUpCheckEmailPage } from '../features/auth/pages/SignUpCheckEmailPage';
import { SignUpPage } from '../features/auth/pages/SignUpPage';
import { sessionStore } from '../features/auth/session.store';
import { EbookCreatePage } from '../features/ebook/pages/EbookCreatePage';
import { EbookDetailPage } from '../features/ebook/pages/EbookDetailPage';
import { EbookEditPage } from '../features/ebook/pages/EbookEditPage';
import { EbookListPage } from '../features/ebook/pages/EbookListPage';
import { FieldListPage } from '../features/metadata/pages/FieldListPage';
import { FieldValuesPage } from '../features/metadata/pages/FieldValuesPage';
import { showAlert } from '../features/notifications/notification.store';
import { CategoriesPage } from '../features/organization/pages/CategoriesPage';
import { StatusesPage } from '../features/organization/pages/StatusesPage';
import { SettingsPage } from '../features/settings/pages/SettingsPage';
import { AppShell } from '../layout/AppShell';

/** Both email links carry their token in the query string. */
const tokenSearchSchema = z.object({
    token: z.string().optional(),
});

function requireSession(): void {
    if (sessionStore.getSnapshot().status !== 'authenticated') {
        throw redirect({ to: '/login' });
    }
}

function requireNoSession(): void {
    if (sessionStore.getSnapshot().status === 'authenticated') {
        throw redirect({ to: '/' });
    }
}

/** The check-email screens only make sense with the address they came with. */
function requireEmailInState(email: string | undefined): void {
    if (email === undefined) {
        throw redirect({ to: '/login' });
    }
}

const rootRoute = createRootRoute({
    component: () => <Outlet />,
});

/** Every signed-in page, framed by the sidebar. */
const appRoute = createRoute({
    getParentRoute: () => rootRoute,
    id: 'app',
    beforeLoad: requireSession,
    component: AppShell,
});

const ebookListRoute = createRoute({
    getParentRoute: () => appRoute,
    path: '/',
    component: EbookListPage,
});

/** Not under /book: "new" may well be the slug of a book titled "New". */
const ebookCreateRoute = createRoute({
    getParentRoute: () => appRoute,
    path: '/new-book',
    component: EbookCreatePage,
});

const ebookDetailRoute = createRoute({
    getParentRoute: () => appRoute,
    path: '/book/$slug',
    component: EbookDetailPage,
});

const ebookEditRoute = createRoute({
    getParentRoute: () => appRoute,
    path: '/book/$slug/edit',
    component: EbookEditPage,
});

const fieldListRoute = createRoute({
    getParentRoute: () => appRoute,
    path: '/fields',
    component: FieldListPage,
});

const fieldValuesRoute = createRoute({
    getParentRoute: () => appRoute,
    path: '/fields/$fieldKey',
    params: {
        parse: (raw) => ({
            fieldKey: metadataFieldKeySchema.parse(raw.fieldKey),
        }),
        stringify: (params) => ({ fieldKey: params.fieldKey }),
    },
    component: FieldValuesPage,
});

const categoriesRoute = createRoute({
    getParentRoute: () => appRoute,
    path: '/categories',
    component: CategoriesPage,
});

const statusesRoute = createRoute({
    getParentRoute: () => appRoute,
    path: '/statuses',
    component: StatusesPage,
});

const accountRoute = createRoute({
    getParentRoute: () => appRoute,
    path: '/account',
    component: AccountPage,
});

const settingsRoute = createRoute({
    getParentRoute: () => appRoute,
    path: '/settings',
    component: SettingsPage,
});

const logInRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/login',
    beforeLoad: requireNoSession,
    component: LogInPage,
});

const signUpRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/signup',
    beforeLoad: requireNoSession,
    component: SignUpPage,
});

const signUpCheckEmailRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/signup/check-email',
    beforeLoad: ({ location }) => {
        requireEmailInState(location.state.email);
    },
    component: SignUpCheckEmailPage,
});

const confirmEmailRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/confirm-email',
    validateSearch: tokenSearchSchema,
    loaderDeps: ({ search }) => ({ token: search.token }),
    loader: async ({ deps }): Promise<EmailConfirmationResult> => {
        if (deps.token === undefined) {
            return { status: 'expired', email: null };
        }

        const result = await confirmEmail(deps.token);

        if (result.status === 'confirmed') {
            sessionStore.adopt(result.session);
        }

        return result;
    },
    component: ConfirmEmailPage,
});

const resetPasswordRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/reset-password',
    component: ResetPasswordPage,
});

const resetPasswordCheckEmailRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/reset-password/check-email',
    beforeLoad: ({ location }) => {
        requireEmailInState(location.state.email);
    },
    component: ResetPasswordCheckEmailPage,
});

const newPasswordRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/reset-password/new',
    validateSearch: tokenSearchSchema,
    loaderDeps: ({ search }) => ({ token: search.token }),
    loader: ({ deps }) =>
        deps.token === undefined
            ? Promise.resolve({ status: 'expired' as const })
            : inspectPasswordReset(deps.token),
    component: NewPasswordPage,
});

const googleSignInRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/google-sign-in',
    loader: async ({ location }): Promise<never> => {
        // The API puts the session in the fragment, which never reaches a
        // server, so the tokens stay out of request logs on the way here.
        const fragment = new URLSearchParams(location.hash);
        const accessToken = fragment.get('accessToken');
        const refreshToken = fragment.get('refreshToken');
        const expiresIn = Number(
            fragment.get('accessTokenExpiresInSeconds') ?? '',
        );

        if (
            accessToken === null ||
            refreshToken === null ||
            !Number.isInteger(expiresIn)
        ) {
            throw redirect({ to: '/login' });
        }

        let user;

        try {
            user = await fetchCurrentUser(accessToken);
        } catch {
            throw redirect({ to: '/login' });
        }

        sessionStore.adopt({
            user,
            accessToken,
            accessTokenExpiresInSeconds: expiresIn,
            refreshToken,
        });

        if (fragment.get('passwordRemoved') === 'true') {
            // Not awaited: the alert stays over the catalog until it is read.
            void showAlert(
                t({
                    id: 'auth.google.passwordRemoved',
                    message:
                        'For security reasons your password was removed because your email address was not verified.',
                }),
            );
        }

        throw redirect({ to: '/' });
    },
    component: GoogleSignInPage,
});

const routeTree = rootRoute.addChildren([
    appRoute.addChildren([
        ebookListRoute,
        ebookCreateRoute,
        ebookDetailRoute,
        ebookEditRoute,
        fieldListRoute,
        fieldValuesRoute,
        categoriesRoute,
        statusesRoute,
        accountRoute,
        settingsRoute,
    ]),
    logInRoute,
    signUpRoute,
    signUpCheckEmailRoute,
    confirmEmailRoute,
    resetPasswordRoute,
    resetPasswordCheckEmailRoute,
    newPasswordRoute,
    googleSignInRoute,
]);

export const router = createRouter({ routeTree });

declare module '@tanstack/react-router' {
    interface Register {
        router: typeof router;
    }
}
