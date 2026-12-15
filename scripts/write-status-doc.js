import { initializeApp } from 'firebase/app';
import { getFirestore, doc, setDoc } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyCrjQLJMWksjvYTyNX2O1Tw-O-owBYyFdk",
  authDomain: "ai-detection-4352f.firebaseapp.com",
  projectId: "ai-detection-4352f",
  storageBucket: "ai-detection-4352f.firebasestorage.app",
  messagingSenderId: "297099054656",
  appId: "1:297099054656:web:89bf93950016139c3dd9a5",
  measurementId: "G-QM8PBZLMLN"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function writeStatusDoc() {
  const ref = doc(db, 'aegissafe_status', 'connection_status');
  await setDoc(ref, {
    databaseStatus: "SUCCESSFULLY_CONNECTED",
    projectId: "ai-detection-4352f",
    appName: "AegisSafe Smart Emergency Platform",
    verifiedAt: new Date().toISOString(),
    message: "Cloud Firestore database is active, connected, and syncing in real-time."
  });
  console.log("Root collection 'aegissafe_status' doc 'connection_status' written successfully!");
}

writeStatusDoc().then(() => process.exit(0)).catch(err => {
  console.error("Error writing status doc:", err);
  process.exit(1);
});
