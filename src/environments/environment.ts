// Wordt bij `ng build` vervangen door environment.prod.ts (zie fileReplacements in angular.json).
// Let op: standaard wijst dit naar de productie-API. Gebruik voor testen de lokale API.

export const environment = {
  production: false,
  apiBaseUrl: 'https://hetwielerspel.onrender.com',
  // apiBaseUrl: 'http://localhost:3000',
  firebase: {
    apiKey: 'AIzaSyDqZ6wBr5VZ2w3E0lt1fqaWdGeTLdsaHUM',
    authDomain: 'wielerspel-aec4b.firebaseapp.com',
    databaseURL: 'https://wielerspel-aec4b.firebaseio.com',
    projectId: 'wielerspel-aec4b',
    messagingSenderId: '121086252622',
  },
};
