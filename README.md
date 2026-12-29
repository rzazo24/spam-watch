# spam-watch

Looks for spam campaigns on Nostr: many throwaway accounts pushing the same domain within an hour. It only reads and writes a local report; it publishes nothing by itself.

Every 15 minutes it reads the newest notes of the relays in `src/config.mjs` (on a busy relay, a sample) and counts accounts per linked domain. When 30 or more accounts link to one within an hour, it checks five signals, and calls it a campaign if three hold and the domain was not already that busy on earlier days:

- most of the notes are replies
- they repeat the same sentences
- the accounts follow nobody
- the domain was registered in the last 90 days (RDAP)
- it is on [Scam Sniffer's blocklist](https://github.com/scamsniffer/scam-database)

A crowd of 300 or more that repeats itself and follows nobody is a campaign with those two signals alone. When at least 80% of a domain's accounts also link to a busier one, it is reported as the same crowd and judged there: one campaign can link to dozens of innocent sites.

It never opens the links. A verdict is a reason to look, not proof. Not covered: campaigns without a link, and links to well-known sites (`KNOWN`). Signatures are not checked, so it trusts the relays it reads.

```bash
npm test
npm start            # one pass
npm run status       # the sites with most accounts in the last hour
```

Needs Node 24; the watcher has no dependencies (`scripts/mute-sets.mjs`, run by hand, uses nostr-tools). State and reports: `~/.local/state/spam-watch/` (or `SPAM_WATCH_STATE`): public keys and note ids of the last day, and three short examples per domain. To run it on a timer, copy `systemd/` to `~/.config/systemd/user/` and `systemctl --user enable --now spam-watch.timer`.

`lists/` holds the accounts of a campaign after a check by hand, one public key per line. `scripts/mute-sets.mjs` publishes such a list as mute sets (NIP-51, kind 30029) with the watcher's own key.
