// Acc, de online testomgeving: de acc-API op Render (Supabase) en het Firebase-TESTproject wielerspel-test.
// Alleen voor ng build -c acc (npm run deploy:acc). Nooit productie; zie wielrenapi/docs/acc.md.
export const environment = {
  production: true,
  apiBaseUrl: 'https://wielrenapi.onrender.com',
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
