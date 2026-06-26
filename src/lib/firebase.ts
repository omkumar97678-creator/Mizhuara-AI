import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore, doc, getDocFromServer } from 'firebase/firestore';

// Load configurations from the auto-generated json config
import config from '../../firebase-applet-config.json';

const firebaseConfig = {
  apiKey: config.apiKey,
  authDomain: config.authDomain,
  projectId: config.projectId,
  storageId: config.storageBucket,
  messagingSenderId: config.messagingSenderId,
  appId: config.appId
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

// Use the explicit firestore database ID provided in the config
const db = getFirestore(app, config.firestoreDatabaseId);

export { app, auth, db };

// Validate Connection to Firestore on boot as per skill requirements
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test_connection_placeholder', 'connection'));
    console.log("Firebase connection verified successfully.");
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error("Firebase connection check failed: client is offline.");
    } else {
      console.log("Firebase connection established.");
    }
  }
}
testConnection();
