// Not relay.damus.io: it gives 1 MB a minute per address, and the signer on this machine talks through it.
export const RELAYS = ['relay.primal.net', 'relay.snort.social', 'nos.lol', 'relay.ditto.pub', 'nostr.mom', 'offchain.pub', 'nostr.wine'].map((h) => `wss://${h}`)
export const PAGES = 6 // of 500 notes, per relay and run: on a busy relay it is a sample

// A domain is looked at when this many accounts link to it within an hour…
export const MIN_KEYS = 30
// …and is a campaign when at least this many of the signals in judge.mjs hold.
export const MIN_SIGNALS = 3
// A crowd this big that repeats itself and follows nobody is a campaign even with only those two.
export const BIG_CROWD = 300
// A site whose accounts nearly all link to a busier one too is not a campaign of its own: the same crowd links to many places.
export const SAME_CROWD = 0.8
export const GROWTH = 3 // told again when it is this many times bigger

// Where everybody links to: pictures, video, social networks, Nostr itself, big press. Never a campaign by themselves.
export const KNOWN = new Set(`
nostr.build primal.net blossom.band ditto.pub nostr.download nostrcheck.me void.cat satellite.earth njump.me njump.to nostr.com
damus.io iris.to snort.social nostr.at coracle.social yakihonne.com habla.news zap.stream zap.cooking fountain.fm wavlake.com stacker.news
youtube.com youtu.be x.com twitter.com facebook.com instagram.com tiktok.com reddit.com redd.it linkedin.com bsky.app misskeyusercontent.com
mastodon.social poastcdn.org poast.org rumble.com odysee.com twitch.tv vimeo.com spotify.com soundcloud.com bandcamp.com substack.com medium.com
github.com githubusercontent.com gitlab.com codeberg.org google.com goo.gl apple.com microsoft.com amazon.com wikipedia.org wikimedia.org archive.org
imgur.com giphy.com tenor.com klipy.com staticflickr.com flickr.com pinimg.com imgflip.com cloudfront.net
bbc.co.uk bbc.com cnn.com nytimes.com reuters.com apnews.com theguardian.com bloomberg.com washingtonpost.com wsj.com ft.com
bitcoinmagazine.com mempool.space blockstream.info coindesk.com cointelegraph.com tradingview.com
arxiv.org doi.org hackernews.com ycombinator.com arstechnica.com theverge.com
`.trim().split(/\s+/))

// Anyone can have a page there: what counts is the whole host…
export const SHARED_HOSTS = new Set('workers.dev pages.dev github.io gitlab.io vercel.app netlify.app web.app firebaseapp.com blogspot.com wordpress.com onrender.com herokuapp.com fly.dev surge.sh r2.dev replit.app lovable.app leaflet.pub notion.site webflow.io wixsite.com weebly.com myshopify.com carrd.co amazonaws.com duckdns.org ngrok.io ngrok-free.app trycloudflare.com'.split(' '))
// …or the first part of the path.
export const SHARED_PATHS = new Set('t.me telegram.me telegra.ph bit.ly tinyurl.com linktr.ee discord.gg wa.me forms.gle rebrand.ly cutt.ly is.gd'.split(' '))
