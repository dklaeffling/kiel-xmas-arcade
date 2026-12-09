import { firebaseConfig } from "./firebase-config.js?v=20261208-2";

const SDK_VERSION = "13.4.0";
const NICKNAME_KEY = "kiel-christmas-arcade-nickname";
export const DEFAULT_NICKNAME = "Santa's helper";
const GAMES = {
  "sleighing-kiel": { direction: "asc", min: 0.1, max: 1000 },
  "snowstorm-sprint": { direction: "desc", min: 0, max: 1800 },
  "santas-supply-chain-v2": { direction: "desc", min: -60, max: 120 }
};

let servicesPromise;

function cleanNickname(value) {
  return String(value ?? "")
    .replace(/[<>]/g, "")
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, 18);
}

export function getNickname() {
  try {
    return cleanNickname(localStorage.getItem(NICKNAME_KEY));
  } catch {
    return "";
  }
}

export function setNickname(name) {
  const nickname = cleanNickname(name);
  try {
    if (nickname) localStorage.setItem(NICKNAME_KEY, nickname);
    else localStorage.removeItem(NICKNAME_KEY);
  } catch {
    // The nickname remains usable for the current page if storage is disabled.
  }
  return nickname;
}

function validateGameAndScore(gameId, score) {
  const game = GAMES[gameId];
  const value = Number(score);
  if (!game || !Number.isFinite(value) || value < game.min || value > game.max) {
    throw new Error("Invalid leaderboard score.");
  }
  return { game, value };
}

async function getServices() {
  if (!firebaseConfig.apiKey || !firebaseConfig.authDomain || !firebaseConfig.projectId || !firebaseConfig.appId) {
    throw new Error("Firebase is not configured.");
  }
  if (!servicesPromise) {
    servicesPromise = (async () => {
      const [appSdk, authSdk, firestoreSdk] = await Promise.all([
        import(`https://www.gstatic.com/firebasejs/${SDK_VERSION}/firebase-app.js`),
        import(`https://www.gstatic.com/firebasejs/${SDK_VERSION}/firebase-auth.js`),
        import(`https://www.gstatic.com/firebasejs/${SDK_VERSION}/firebase-firestore.js`)
      ]);
      const app = appSdk.initializeApp(firebaseConfig);
      const auth = authSdk.getAuth(app);
      const db = firestoreSdk.getFirestore(app);
      const credential = await authSdk.signInAnonymously(auth);
      return { authSdk, auth, db, firestoreSdk, uid: credential.user.uid };
    })().catch(error => {
      servicesPromise = undefined;
      throw error;
    });
  }
  return servicesPromise;
}

export async function loadTopScores(gameId) {
  const game = GAMES[gameId];
  if (!game) throw new Error("Unknown leaderboard.");
  const { db, firestoreSdk } = await getServices();
  const scores = firestoreSdk.collection(db, "scores");
  const query = firestoreSdk.query(
    scores,
    firestoreSdk.where("gameId", "==", gameId),
    firestoreSdk.orderBy("score", game.direction),
    firestoreSdk.orderBy("submittedAt", "asc"),
    firestoreSdk.limit(5)
  );
  const snapshot = await firestoreSdk.getDocs(query);
  return snapshot.docs.map(record => {
    const data = record.data();
    return {
      nickname: cleanNickname(data.nickname) || DEFAULT_NICKNAME,
      score: data.score,
      submittedAt: data.submittedAt?.toMillis?.() ?? 0
    };
  });
}

export async function saveBestScore(gameId, score) {
  try {
    const { game, value } = validateGameAndScore(gameId, score);
    const nickname = getNickname();
    if (!nickname) return "unavailable";

    const { db, firestoreSdk, uid } = await getServices();
    const record = firestoreSdk.doc(db, "scores", `${gameId}_${uid}`);
    return await firestoreSdk.runTransaction(db, async transaction => {
      const previous = await transaction.get(record);
      const oldScore = previous.exists() ? previous.data().score : undefined;
      const improved = oldScore === undefined ||
        (game.direction === "asc" ? value < oldScore : value > oldScore);
      if (!improved) {
        if (previous.exists() && previous.data().nickname !== nickname) {
          transaction.update(record, {
            nickname,
            submittedAt: firestoreSdk.serverTimestamp()
          });
        }
        return "unchanged";
      }

      transaction.set(record, {
        gameId,
        ownerUid: uid,
        nickname,
        score: value,
        submittedAt: firestoreSdk.serverTimestamp()
      });
      return "saved";
    });
  } catch {
    return "unavailable";
  }
}
