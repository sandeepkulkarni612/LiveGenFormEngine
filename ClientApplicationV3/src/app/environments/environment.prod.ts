export const environment = {
    production: true,
    siteUrl: window.location.origin,
    notificationWsPath: '/api/ws/notifications',
    notificationWsEnabled: false,
    notificationPollingMs: 30000,
    jwtTokenKey: 'authGuard'
};
