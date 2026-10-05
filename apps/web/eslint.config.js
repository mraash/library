import { react } from '@coorpus/eslint-config/react';

export default [
    ...react,
    {
        files: ['**/*.ts', '**/*.tsx'],
        rules: {
            // TanStack Router signals a redirect by throwing the object that
            // redirect() returns, which is not an Error.
            '@typescript-eslint/only-throw-error': [
                'error',
                {
                    allow: [
                        {
                            from: 'package',
                            package: '@tanstack/router-core',
                            name: ['Redirect'],
                        },
                    ],
                },
            ],
        },
    },
];
