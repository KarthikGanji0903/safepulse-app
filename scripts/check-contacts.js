import { initializeApp } from 'firebase/app';
import { getFirestore, collectionGroup, getDocs } from 'firebase/firestore';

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

async function check() {
  console.log("Checking all emergencyContacts across all users via collectionGroup...");
  const snap = await getDocs(collectionGroup(db, 'emergencyContacts'));
  console.log("Total emergencyContacts in entire Firestore:", snap.size);
  snap.forEach(d => console.log("Doc:", d.ref.path, d.data()));
}

check().then(() => process.exit(0)).catch(e => {
  console.error("Check error:", e);
  process.exit(1);
});
