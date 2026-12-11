const firebaseConfig = {
  apiKey: "AIzaSyCVWBasDwH7n0W6KKZmALZmi50JYXse87s",
  authDomain: "zanthor-flix-ultra.firebaseapp.com",
  projectId: "zanthor-flix-ultra",
  storageBucket: "zanthor-flix-ultra.firebasestorage.app",
  messagingSenderId: "680767887664",
  appId: "1:680767887664:web:b9b45733f37386d460d0f5"
};

firebase.initializeApp(firebaseConfig);

const auth = firebase.auth();
const googleProvider = new firebase.auth.GoogleAuthProvider();
