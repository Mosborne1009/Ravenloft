// Only a shared game needs the SDK. Tests intercept these imports before sign-in.
export async function connectFirebase(config: Record<string, string>) {
  const base = 'https://www.gstatic.com/firebasejs/13.2.0/firebase-'
  const [appSdk, auth, database]: [
    typeof import('firebase/app'),
    typeof import('firebase/auth'),
    typeof import('firebase/database'),
  ] = await Promise.all([import(base + 'app.js'), import(base + 'auth.js'), import(base + 'database.js')])
  const app = appSdk.initializeApp(config)
  const db = database.getDatabase(app)
  const { user } = await auth.signInAnonymously(auth.getAuth(app))
  const ref = (path: string) => database.ref(db, path)
  return {
    uid: user.uid,
    set: (path: string, value: unknown) => database.set(ref(path), value),
    update: (path: string, changes: Record<string, unknown>) => database.update(ref(path), changes),
    remove: (path: string) => database.remove(ref(path)),
    on: <T>(path: string, receive: (data: T) => void, denied = () => {}) =>
      database.onValue(ref(path), (snapshot) => receive(snapshot.val()), denied),
    ts: () => database.serverTimestamp(),
  }
}

export async function registerOwner(client: Client, gameId: string, key: string | null) {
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
export type Client = Awaited<ReturnType<typeof connectFirebase>>
