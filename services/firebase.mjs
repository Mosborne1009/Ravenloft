// Only a shared game needs the SDK. Tests intercept these imports before sign-in.
export async function connectFirebase(config) {
  const base = 'https://www.gstatic.com/firebasejs/13.2.0/firebase-'
  const [appSdk, auth, database] = await Promise.all([
    import(base + 'app.js'),
    import(base + 'auth.js'),
    import(base + 'database.js'),
  ])
  const app = appSdk.initializeApp(config)
  const db = database.getDatabase(app)
  const { user } = await auth.signInAnonymously(auth.getAuth(app))
  const ref = (path) => database.ref(db, path)
  return {
    uid: user.uid,
    set: (path, value) => database.set(ref(path), value),
    update: (path, changes) => database.update(ref(path), changes),
    remove: (path) => database.remove(ref(path)),
    on: (path, receive, denied = () => {}) =>
      database.onValue(ref(path), (snapshot) => receive(snapshot.val()), denied),
    ts: () => database.serverTimestamp(),
  }
}

export async function registerOwner(client, gameId, key) {
  if (!key) return false
  // Initial registration can only succeed once. Returning DMs prove ownership
  // with the owner write, even if the key already exists.
  await client.set('dmkeys/' + gameId + '/' + key, true).catch(() => {})
  try {
    await client.set('owners/' + gameId + '/' + client.uid, key)
    return true
  } catch {
    return false
  }
}
