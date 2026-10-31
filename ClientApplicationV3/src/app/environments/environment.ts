export const environment = {

    production: false,

    //siteUrl: 'https://localhost:7443',   // nginx load balancer port

    //siteUrl: 'https://localhost:7257',       // Development Port 44383

    //siteUrl: 'https://ec872dd0fc51.ngrok-free.app',

    ///siteUrl : 'https://summer-physiognomic-alesha.ngrok-free.dev',

    //siteUrl : 'https://livegentechnologies.com',


    //siteUrl: 'https://localhost:7069/api',
    // nginx load balancer port

    //siteUrl: 'https://localhost:5234',
    //siteUrl: 'https://localhost:44377', // IIS Express
    siteUrl: 'https://localhost:44383', // IIS Express
    //siteUrl: 'http://localhost:8080', // IIS Express
    notificationWsPath: '/ws/notifications',
    notificationWsEnabled: true,
    notificationPollingMs: 30000,
    jwtTokenKey: 'authGuard'
};
