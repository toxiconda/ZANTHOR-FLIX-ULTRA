const firebaseConfig = {
  apiKey: "AIzaSyCVWBasDwH7n0W6KKZmALZmi50YJXse87s",
  authDomain: "zanthor-flix-ultra.firebaseapp.com",
  projectId: "zanthor-flix-ultra",
  storageBucket: "zanthor-flix-ultra.firebasestorage.app",
  messagingSenderId: "680767887664",
  appId: "1:680767887664:web:b9b45733f37386d460d0f5"
};

if (!firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}
