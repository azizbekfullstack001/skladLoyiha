// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyCt91R_uJ4N2xMYIHYWyK0TcSabUCnyVko",
  authDomain: "skladloyiha.firebaseapp.com",
  projectId: "skladloyiha",
  storageBucket: "skladloyiha.firebasestorage.app",
  messagingSenderId: "179074737871",
  appId: "1:179074737871:web:bef6ea36dd6b9d46def9ba"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);