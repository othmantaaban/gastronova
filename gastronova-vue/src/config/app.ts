export const APP_NAME = 'GastroNova';

export const appConfig = {
    name: APP_NAME,
    logo: "/logo.png",
    logoDark: "/logo-dark.png",
    tagline: 'Industrial foodservice & mould commerce',
    storageKeys: {
        theme: 'gastronova:theme',
        sidebar: 'gastronova:sidebar-open',
        factoryContext: 'gastronova:factory-context',
        authAccessToken: 'gastronova:auth:access_token',
        authRefreshToken: 'gastronova:auth:refresh_token',
        authUser: 'gastronova:auth:user',
        authExpiresAt: 'gastronova:auth:expires_at',
    },
} as const;
