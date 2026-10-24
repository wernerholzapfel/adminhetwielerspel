// Ontwikkelen en testen: de lokale API (wielrenapi met .env.local) en het Firebase-TESTproject wielerspel-test.
// Gebruikt door ng serve, npm start en de development-build. Nooit productie: die staat alleen in environment.prod.ts
// en wordt alleen gebruikt door ng build (production), cap:sync en deploy.
export const environment = {
  production: false,
  apiBaseUrl: 'http://localhost:3000',
  firebase: {
    apiKey: 'AIzaSyBgVPG7sIKNHpFgaorYXylwxGZ5YcJNgHg',
    authDomain: 'wielerspel-test.firebaseapp.com',
    databaseURL: 'https://wielerspel-test-default-rtdb.europe-west1.firebasedatabase.app',
    projectId: 'wielerspel-test',
    storageBucket: 'wielerspel-test.firebasestorage.app',
    messagingSenderId: '440681349468',
    appId: '1:440681349468:web:08d9182d2fd8910907c199',
  },
};
