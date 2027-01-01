function decode(json, fallback) {
  try {
    return JSON.parse(json) ?? fallback
  } catch {
    return fallback
  }
}

function publisher(client, path) {
  let previous
  return (value) => {
    const j = JSON.stringify(value)
    if (j === previous) return
    previous = j
    client.set(path, { j }).catch(() => {
      if (previous === j) previous = undefined
    })
  }
}

export const initiative = (value) => Math.max(-10, Math.min(60, Math.round(value)))

export function createGame(client, gameId, owner) {
  const root = 'games/' + gameId
  const dm = 'dm/' + gameId
  const publishParty = publisher(client, root + '/party')
  const publishLive = publisher(client, root + '/live')

  // Clear legacy grants on first claim too. An earlier client may have left
  // an approval or shared excerpt behind when releasing the character.
  function changeClaim(pid, uid) {
    return {
      ['claimed/' + pid]: uid,
      ['approved/' + pid]: null,
      ['shared/' + pid]: null,
    }
  }

  function subscribe(events) {
    const stops = [
      client.on(root + '/live', (record) => {
        const live = decode(record?.j, null)
        events.live(live?.off ? null : live)
      }),
      client.on(root + '/party', (record) => {
        const party = decode(record?.j, [])
        events.party(Array.isArray(party) ? party : [])
      }),
      client.on(root + '/claimed', (claims) => events.claims(claims || {})),
    ]
    if (owner) {
      stops.push(
        client.on(root + '/sheets', (records) => {
          const sheets = {}
          for (const [pid, json] of Object.entries(records || {})) {
            const sheet = decode(json, null)
            if (sheet) sheets[pid] = sheet
          }
          events.sheets(sheets)
        }),
      )
      stops.push(client.on(root + '/inits', (values) => events.initiatives(values || {})))
    }
    return () => stops.forEach((stop) => stop())
  }

  function watchSheet(pid, receive, denied) {
    let active = true
    const stop = client.on(
      root + '/sheets/' + pid,
      (json) => {
        if (!active) return
        const sheet = json == null ? {} : decode(json, null)
        if (!sheet || typeof sheet !== 'object' || Array.isArray(sheet)) return denied()
        receive(sheet)
      },
      () => {
        if (active) denied()
      },
    )
    return () => {
      active = false
      stop()
    }
  }

  return {
    subscribe,
    watchSheet,
    onConnection: (receive) => client.on('.info/connected', receive),
    onDM: (receive, denied) => client.on(dm, receive, denied),
    writeDM: (record) => client.set(dm, record),
    publishLive,
    publishParty: (party) => publishParty(party.map(({ id, name }) => ({ id, n: name }))),
    claimedByMe: (claims) => Object.keys(claims).find((pid) => claims[pid] === client.uid) || null,
    claim(pid, old) {
      if (old === pid) return Promise.resolve()
      const changes = changeClaim(pid, client.uid)
      if (old) Object.assign(changes, changeClaim(old, null))
      return client.update(root, changes)
    },
    unclaim: (pid) => client.update(root, changeClaim(pid, null)),
    approve: (pid, uid) => client.set(root + '/approved/' + pid, uid),
    release: (pid) => client.update(root, changeClaim(pid, null)),
    saveSheet: (pid, value) => client.set(root + '/sheets/' + pid, JSON.stringify(value)),
    resetInitiatives: () => client.remove(root + '/inits'),
    submitInitiative: (pid, value) =>
      client.set(root + '/inits/' + pid, { v: initiative(value), t: client.ts() }),
  }
}
