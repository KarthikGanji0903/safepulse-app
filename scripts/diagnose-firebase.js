import { initializeApp } from 'firebase/app';
import { getFirestore, doc, setDoc, getDoc } from 'firebase/firestore';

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

async function testProbe() {
  const t0 = performance.now();
  const probeDocRef = doc(db, 'users', 'diagnostics', 'telemetry', 'connectionProbe');
  await setDoc(probeDocRef, {
    testedAt: new Date().toISOString(),
    status: 'ONLINE',
    clientApp: 'AegisSafe Emergency Platform',
    projectId: 'ai-detection-4352f'
  });
  const snap = await getDoc(probeDocRef);
  const latency = Math.round(performance.now() - t0);
  console.log("Firestore ping SUCCESS in " + latency + "ms!");
  console.log("Verified Document Data:", snap.data());
}

testProbe().then(() => process.exit(0)).catch(err => {
  console.error("Firestore test probe failed:", err);
  process.exit(1);
});
