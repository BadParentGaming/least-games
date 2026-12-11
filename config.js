// LEAST GAMES settings
// Leave firebase as null to run in DEMO MODE (everything works between tabs in one browser,
// great for testing). Paste your Firebase web config here to go live for real players.
window.LG_CONFIG = {
  firebase: {
    apiKey: "AIzaSyD_fkjLSMIjONoLo7OPdeIgVy__cLexWCE",
    authDomain: "least-games.firebaseapp.com",
    databaseURL: "https://least-games-default-rtdb.firebaseio.com",
    projectId: "least-games",
    storageBucket: "least-games.firebasestorage.app",
    messagingSenderId: "386278505288",
    appId: "1:386278505288:web:86b0d332dadf4e437f917d"
  },
  /* Example once you have it (Firebase console > Project settings > Your apps > Web app):
  firebase: {
    apiKey: "AIza....",
    authDomain: "least-games-xxxx.firebaseapp.com",
    databaseURL: "https://least-games-xxxx-default-rtdb.firebaseio.com",
    projectId: "least-games-xxxx",
    appId: "1:1234:web:abcd"
  },
  */

  // Link players paste in Discord (your GitHub Pages address, ending in /)
  siteUrl: "https://badparentgaming.github.io/least-games/"
};
