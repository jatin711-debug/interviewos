import type { HLDCaseStudy } from "../types";

export const TINYURL_CASE_STUDY: HLDCaseStudy = {
  id: "tinyurl-hld",
  level: "core",
  title: "URL Shortener (TinyURL / Bitly)",
  category: "Classic",
  summary:
    "Turn a long URL into a short link and redirect anyone who opens it. Reads outnumber writes by about 100 to 1. The decisions that matter are how short codes are generated, which redirect status to return, how clicks are counted without slowing the redirect, and what happens when one link goes viral.",
  rubric: {
    functionalRequirements: [
      "Given a long URL, return a short link with a 7-character code, e.g. https://sho.example/a8X2kLq.",
      "Opening the short link redirects the browser to the original URL.",
      "Optional custom alias (4 to 30 characters, e.g. /spring-sale) and optional expiry date.",
      "The owner can list, change, disable and delete their links.",
      "Click statistics per link: total clicks over time, country and referring site. Numbers may lag by about a minute.",
      "Out of scope: user sign-up, billing, and landing pages with content.",
    ],
    nonFunctionalRequirements: [
      "Redirects spend under 20 ms at p99 inside our servers (p99 means 99% of requests are faster). Network time to the user comes on top and depends on distance.",
      "Redirects are available 99.99% of the time, about 53 minutes of downtime a year. Creating links can have a lower target of 99.9%, about 8.8 hours a year.",
      "One code points to exactly one URL. The reverse is not required: the same long URL may have many codes, each with its own owner, expiry and statistics.",
      "Creating a link is idempotent: a client that retries after a timeout gets the same short link back, not a second one.",
      "A created link is never lost. Losing a small number of click events when a server crashes is acceptable.",
      "Scale (assumed): 10M new links and 1B redirects a day.",
    ],
    estimations: {
      rps: "Writes: 10M links/day ÷ 86,400 s ≈ 116/s average, ~350/s at a 3× peak. Reads: 100 × 10M = 1B redirects/day ≈ 11,600/s average, ~35,000/s at peak.",
      storagePerDay: "Links: 10M × ~500 B = 5 GB/day ≈ 1.8 TB/year, so ~9 TB and 18.25B links after 5 years. Click events: 1B × ~100 B = 100 GB/day; keeping raw events for 30 days is 3 TB before compression, and older data is kept only as hourly totals.",
      bandwidth: "A redirect is only headers, ~500 B: 11,600/s × 500 B ≈ 5.8 MB/s average, ~17 MB/s at peak. Bandwidth is not the hard part; request count and latency are.",
      cacheSize: "Count distinct links, not requests, because the 1B daily clicks hit the same links over and over. Assume 50M links receive most of the traffic: 50M × 500 B = 25 GB, which fits on a small Redis cluster. At a 90% hit rate the database sees 10% of 35,000/s = 3,500 reads/s at peak.",
    },
    apiDesign: [
      {
        endpoint: "/v1/links",
        method: "POST",
        description: "Creates a short link. The Idempotency-Key header makes retries safe. Returns 409 if the custom alias is taken and 422 if the URL is not http(s) or is on a blocklist. Rate limited per account and per IP address.",
        payload: 'Idempotency-Key: 5f0c... · { "long_url": "https://en.wikipedia.org/wiki/URL_shortening", "custom_alias": null, "expires_at": "2027-06-01T00:00:00Z" }',
        response: '201 { "code": "a8X2kLq", "short_url": "https://sho.example/a8X2kLq", "expires_at": "2027-06-01T00:00:00Z" } or 409 { "error": "alias_taken" }',
      },
      {
        endpoint: "/{code}",
        method: "GET",
        description: "The redirect. 404 if the code never existed, 410 Gone if it expired, was deleted or was blocked for abuse.",
        response: "302 Found · Location: https://en.wikipedia.org/wiki/URL_shortening · Cache-Control: no-store",
      },
      {
        endpoint: "/v1/links/{code}",
        method: "PUT",
        description: "Owner changes the destination, the expiry, or disables the link. Takes effect within a few seconds, once cached copies are removed or time out.",
        payload: '{ "long_url": "https://example.com/new-page", "expires_at": null, "status": "active" }',
        response: '200 { "code": "a8X2kLq", "long_url": "https://example.com/new-page", "status": "active" }',
      },
      {
        endpoint: "/v1/links/{code}/stats?from=2026-11-01&to=2026-11-08&bucket=day",
        method: "GET",
        description: "Reads pre-computed totals from the analytics store, never from raw events or the links table.",
        response: '{ "total": 48210, "series": [{ "t": "2026-11-01", "clicks": 6120 }], "top_countries": [{ "country": "CA", "clicks": 20114 }], "as_of": "2026-11-08T10:41:00Z" }',
      },
      {
        endpoint: "/v1/users/me/links?cursor={cursor}&limit=20",
        method: "GET",
        description: "The caller's links, newest first. The cursor is an opaque marker for the last item seen, so pages stay correct while new links are added.",
        response: '{ "items": [{ "code": "a8X2kLq", "long_url": "https://...", "created_at": "..." }], "next_cursor": "eyJ0Ijoi..." }',
      },
    ],
    dbSchema: [
      {
        table: "links (key-value store with conditional writes, e.g. DynamoDB)",
        primaryKey: "code",
        fields: ["code (string, 4 to 30 chars)", "long_url (string, up to 2,048 chars)", "user_id", "status (active | disabled | blocked | deleted)", "is_custom (bool)", "created_at", "expires_at (null = never)"],
        notes: "Every redirect is a lookup by code, so code is the key, and hashing it spreads links evenly over partitions. Generated codes and custom aliases share this one key, so a single uniqueness check covers both. A secondary index on (user_id, created_at) serves 'my links'. There is deliberately no click counter here (see the deep dive on counting).",
      },
      {
        table: "idempotency_keys (same store)",
        primaryKey: "(user_id, idempotency_key)",
        fields: ["code", "request_hash", "expires_at (24 h later)"],
        notes: "Keyed by user as well as key, so two customers can use the same string. It is written in the same transaction as the link. request_hash catches a client that reuses a key for a different request, which gets a 422.",
      },
      {
        table: "clicks_hourly (column store, e.g. ClickHouse)",
        primaryKey: "(code, hour, country, referrer_domain)",
        fields: ["code", "hour (timestamp)", "country (2 letters)", "referrer_domain", "clicks (count)"],
        notes: "Sorted by code and then hour, because every statistics query asks for one link over a time range. A column store reads only the columns a query needs, which suits sums over many rows.",
      },
    ],
    architectureDiagram: `flowchart TD
    User["Browser"] --> Edge["Edge: TLS and DDoS protection"]
    Edge --> LB["Load balancer"]
    LB -->|"GET /{code}"| Redirect["Redirect service with small in-memory cache"]
    LB -->|"POST /v1/links"| Links["Link service"]
    Redirect -->|"1. look up code"| Redis[("Redis: hot links")]
    Redirect -->|"2. on a miss"| DB[("Links store")]
    Links -->|"insert if code is free"| DB
    Links -->|"delete cached copy on change"| Redis
    Links --> Safety["URL safety check"]
    Redirect -.->|"click event, async"| Kafka[["Kafka: clicks"]]
    Kafka --> Agg["Aggregation job"]
    Agg --> OLAP[("Column store: hourly totals")]
    Links -->|"read stats"| OLAP`,
    deepDiveAndBottlenecks: [
      {
        topic: "Generating short codes",
        problem: "Codes must be short and unique across many servers. Hashing the URL and keeping the first 7 characters looks easy, but 7 base62 characters (a-z, A-Z, 0-9) give 62^7 ≈ 3.52 × 10^12 values, about 42 bits. By the birthday bound, two different URLs will probably already share a code after about 2.2M links, which is less than a day of traffic.",
        solution: "Pick 7 random base62 characters and insert with 'only if this code does not exist'. If the insert fails, pick again. After 5 years 18.25B codes are used, 0.52% of the space, so only about 1 insert in 190 needs a second try and no extra service is required. Two alternatives work too. A central counter converted to base62 never repeats, and handing each server a block of 10,000 numbers removes the bottleneck, but codes become guessable in sequence unless you scramble them. A pool of pre-generated keys moves the work offline, but it is another service that must never hand out a key twice. Whichever you pick, keep the conditional insert, because a customer may already have taken the same string as a custom alias.",
      },
      {
        topic: "301 or 302",
        problem: "301 means 'moved permanently'. Browsers may cache it for a long time, so later clicks can skip our servers. Those clicks are never counted, and if the owner changes the destination or we block a phishing link, browsers that cached the 301 keep going to the old place.",
        solution: "Return 302 (temporary) with Cache-Control: no-store, so each click normally reaches us. That costs one request per click, which the estimates already include. Use 301 only when statistics do not matter and the destination can never change. A middle option is a 302 that a CDN (a network of caches close to users) may keep for 60 seconds. It absorbs spikes, but clicks must then be counted from the CDN's logs and a takedown takes up to a minute unless you purge the cache.",
        diagram: `sequenceDiagram
    participant B as Browser
    participant R as Redirect service
    participant C as Redis
    participant D as Links store
    participant K as Kafka
    B->>R: GET /a8X2kLq
    R->>C: get a8X2kLq
    alt cached
        C-->>R: long_url, expires_at
    else not cached
        C-->>R: nothing
        R->>D: read by code
        D-->>R: link row
        R->>C: store with a TTL
    end
    R-->>B: 302 with Location header
    R-)K: click event, sent in batches`,
      },
      {
        topic: "Custom alias races and retries",
        problem: "Two users ask for /spring-sale at the same moment. Both requests check, both see it is free, both write, and the second silently takes over the first one's link. Separately, a client times out after its link was created, retries, and ends up with two links.",
        solution: "Do not check and then write. Use one conditional write ('put if this code does not exist'): the database applies the two writes one after the other, one succeeds and the other gets 409. For retries, write the link and the idempotency record in one transaction. A repeated key fails that transaction, and the service returns the code stored the first time. Reserve words the site needs (api, login, admin), and do not give a deleted code to someone else, because old printed links would then lead to a stranger's page. In a multi-region setup send creates to one home region: stores that replicate asynchronously and keep the last write cannot guarantee that an alias is unique across regions.",
      },
      {
        topic: "One link goes viral",
        problem: "A link in a televised advert gets 100,000 clicks a second (assumed). Redis Cluster stores each key on one shard, so all of that lands on one machine while the others sit idle. If the cached entry expires at that moment, thousands of requests miss together and hit the same database partition.",
        solution: "Keep a small cache inside each redirect server with a 5-second lifetime. With 20 servers a hot link then costs Redis about 20 ÷ 5 = 4 reads a second instead of 100,000. Combine misses: when many requests on one server want the same missing code, one fetches it and the rest wait for the result. Add random jitter to cache lifetimes so popular entries do not expire together. The price is that a change or a takedown can take up to 5 seconds to reach every server.",
      },
      {
        topic: "Counting clicks",
        problem: "Adding 1 to a clicks_count column on every redirect turns a read into a write. On a viral link it means tens of thousands of updates a second to one row, while a single DynamoDB partition, for example, accepts about 1,000 small writes a second. It also makes the user wait for the counter.",
        solution: "Send the redirect first and record the click separately. Each server batches events in memory and publishes them to Kafka (a durable, ordered log that other services read). Partition by a random event id rather than by code, or the viral link overloads one partition. A job groups events by code, hour, country and referrer and writes totals about once a minute. Events may be delivered twice, so the job drops event ids it has recently seen. If a server crashes, the clicks still in its memory are lost, which our requirements allow. For privacy, turn the IP address into a country and then discard it.",
      },
      {
        topic: "Abuse",
        problem: "Short links hide where they go, so they attract phishing and malware. Attackers also create links in bulk, and a page that was harmless when it was shortened can turn bad later. With about 1 code in 190 in use after 5 years, a script that guesses random codes will also find real links.",
        solution: "Accept only http and https, refuse links to our own domain (they create redirect loops), and check the URL against a reputation list such as Google Safe Browsing at creation and again on a schedule. Blocking sets status to blocked, removes the cached copy and shows a warning page. Rate limit creation per account and IP, and rate limit addresses that cause many 404s. Tell users that a short link is not a secret: private content needs its own access check.",
      },
    ],
    tradeOffs: [
      "Random codes vs a counter: random needs an occasional second insert but no coordination and no guessable order. A counter never collides, but it needs block allocation and scrambling.",
      "302 vs 301: we pay for every click with a request in exchange for statistics, editable links and fast takedowns. 301 is cheaper and faster for repeat visitors.",
      "7 characters vs 6: 62^6 ≈ 57 billion codes would be 32% full after 5 years, so about a third of inserts would need a retry and guessing would be easy. One more character fixes both.",
      "Asynchronous click counting vs counting inside the request: statistics lag by about a minute and a crash can lose a few events, but the redirect never waits for analytics.",
      "A key-value store vs PostgreSQL: 9 TB over 5 years and simple lookups by key suit a store that partitions itself. At a tenth of this scale one PostgreSQL primary with read replicas would be simpler and good enough.",
    ],
    followUpQuestions: [
      {
        question: "Should shortening the same URL twice return the same code?",
        answer: "Not by default. Two people who shorten the same article want separate statistics, expiry and control. Idempotency is a different matter: it is about one client retrying one request, and the Idempotency-Key covers it. If the product wants reuse within an account, add an index on (user_id, hash of the normalised URL) and return the existing link.",
      },
      {
        question: "How do links expire?",
        answer: "Compare expires_at with the current time on every redirect and return 410 once it has passed, so correctness never depends on a cleanup job. A cached entry lives for the shorter of 24 hours and the time left before expiry. Rows are removed later in the background, for example with the database's TTL feature, which can run well after the exact moment.",
      },
      {
        question: "How would you serve users on several continents quickly?",
        answer: "Run the redirect service, Redis and a replica of the links store in each region and send users to the nearest one. Creates still go to one home region, so uniqueness stays simple. A brand new link might not have reached a remote replica yet, so on a miss there, ask the home region before returning 404, and cache a 404 for only a few seconds.",
      },
      {
        question: "What happens if Redis goes down?",
        answer: "All 35,000 reads a second at peak would fall through to the database, ten times its normal 3,500. The in-memory caches and combined misses still absorb the hottest links. Beyond that, run a replica per shard so a single failure is short, and either provision the store for the full load or limit concurrent database reads so it slows down instead of collapsing.",
      },
      {
        question: "How would you count unique visitors rather than clicks?",
        answer: "An exact count needs to remember every visitor. A HyperLogLog is a small fixed-size structure (about 12 KB in Redis) that estimates distinct counts with a standard error of about 0.81%. Keep one per link per day, keyed on a hash of IP address and user agent, and merge the days for longer ranges. It is an estimate, because several people can share an IP address.",
      },
    ],
  },
};

export const TWITTER_CASE_STUDY: HLDCaseStudy = {
  id: "twitter-newsfeed",
  level: "deep-dive",
  title: "Twitter / Newsfeed: Timeline Architecture",
  category: "Classic",
  summary:
    "Users publish short posts and read a home feed of posts from the accounts they follow. The central decision is when to do the work: copy each new post into every follower's feed (fan-out on write), collect posts when the feed is opened (fan-out on read), or mix the two so that accounts with millions of followers do not overwhelm the system.",
  rubric: {
    functionalRequirements: [
      "Publish a post of up to 280 characters with optional images.",
      "Home feed: recent posts from followed accounts, newest first, 20 per page. Ranking by relevance is a later step, covered in the deep dives.",
      "Profile feed: all posts by one author, newest first.",
      "Follow and unfollow. After an unfollow, that author's posts are gone the next time the feed loads.",
      "Delete a post, block an account. Deleted posts and posts from blocked accounts must not appear in any feed.",
      "Out of scope: search, trends, direct messages and adverts.",
    ],
    nonFunctionalRequirements: [
      "The first page of the home feed takes under 200 ms at p99 inside our servers (p99 means 99% of requests are faster).",
      "A new post reaches 95% of its online followers' feeds within 5 seconds. A short delay is acceptable (eventual consistency).",
      "Authors always see their own new post immediately.",
      "Publishing must survive failures: once we confirm a post, it is not lost, even if feed delivery is delayed.",
      "One account with tens of millions of followers must not delay delivery for everyone else.",
      "Reading feeds is available 99.99% of the time, about 53 minutes of downtime a year. Showing a slightly old feed is better than showing an error.",
    ],
    estimations: {
      rps: "Assume 200M daily users, 0.5 posts and 10 feed loads each per day. Posts: 100M/day ÷ 86,400 s ≈ 1,160/s average, ~3,500/s at a 3× peak. Feed loads: 2B/day ≈ 23,000/s average, ~70,000/s at peak. Feed copies: if a post has 200 followers on average, 100M × 200 = 20B/day ≈ 230,000 writes/s average, ~700,000/s at peak.",
      storagePerDay: "Posts: 100M × ~500 B of text and metadata = 50 GB/day ≈ 18 TB/year, ~55 TB with 3 copies. Images: if 10% of posts carry ~500 KB, 10M × 500 KB = 5 TB/day in object storage.",
      bandwidth: "Feed JSON: 20 posts × ~1 KB = 20 KB per page. 23,000/s × 20 KB ≈ 460 MB/s average, ~1.4 GB/s at peak. Images: ~500 KB per page load ≈ 11.5 GB/s (92 Gbit/s) on average, served by a CDN (caches close to users), not by our servers.",
      cacheSize: "Feeds: 200M users × 800 entries × 16 B (post id and author id) = 2.56 TB of raw data, about 40 machines at 64 GB of feed data each and 80 with one replica. Post bodies: the last 3 days, 300M × 500 B = 150 GB. Redis adds its own overhead, so measure with real data before ordering machines.",
    },
    apiDesign: [
      {
        endpoint: "/v1/posts",
        method: "POST",
        description: "Publishes a post. It returns once the post is stored; delivery to followers happens afterwards. The Idempotency-Key header stops a retried request from posting twice. Images are uploaded first, straight to object storage with a pre-signed URL (a temporary link that permits one upload).",
        payload: 'Idempotency-Key: 9b1d... · { "text": "Shipped my first open-source project", "media_ids": ["m_771"] }',
        response: '201 { "post_id": "1849281729102000128", "created_at": "2026-11-03T14:05:22Z" }',
      },
      {
        endpoint: "/v1/feed/home?cursor={cursor}&limit=20",
        method: "GET",
        description: "One page of the caller's home feed. Ids are strings because a 64-bit number does not fit exactly in a JavaScript number.",
        response: '{ "posts": [{ "post_id": "1849281729102000128", "author": { "id": "u_42", "name": "Mei" }, "text": "...", "like_count": 12 }], "next_cursor": "eyJiZWZvcmUiOi..." }',
      },
      {
        endpoint: "/v1/users/{user_id}/posts?cursor={cursor}&limit=20",
        method: "GET",
        description: "Profile feed: one author's posts, newest first. Reads one partition of posts_by_author, so no fan-out is involved.",
        response: '{ "posts": [{ "post_id": "1849281729102000128", "text": "..." }], "next_cursor": null }',
      },
      {
        endpoint: "/v1/users/me/following/{user_id}",
        method: "PUT",
        description: "Follows an account. PUT is safe to repeat: following twice has the same result as following once. DELETE on the same path unfollows.",
        response: "204 No Content",
      },
      {
        endpoint: "/v1/posts/{post_id}",
        method: "DELETE",
        description: "The author deletes a post. It is marked deleted at once and disappears from feeds as they are next read.",
        response: "204 No Content",
      },
    ],
    dbSchema: [
      {
        table: "posts (Cassandra or a sharded SQL database)",
        primaryKey: "post_id (64-bit, time-ordered)",
        fields: ["post_id", "author_id", "text (up to 280 chars)", "media_ids (list)", "visibility (public | followers)", "created_at", "deleted_at (null = live)"],
        notes: "Feeds hold only ids, so the common read is 'fetch these 20 posts by id'. The id follows the Snowflake layout that Twitter published: 41 bits of milliseconds, 10 bits of machine number and a 12-bit counter. Sorting by id is then close to sorting by time, with no central counter. Clocks on different machines differ slightly, so order within a few milliseconds is not exact.",
      },
      {
        table: "posts_by_author (Cassandra)",
        primaryKey: "partition (author_id, month), sorted by post_id descending",
        fields: ["author_id", "month (e.g. 2026-11)", "post_id"],
        notes: "Serves profile feeds, the read-time path for large accounts, and feed rebuilds. The month is part of the key so that a very active author does not grow one partition forever.",
      },
      {
        table: "follows (two tables with the same rows)",
        primaryKey: "following: (follower_id, followee_id) · followers: ((followee_id, bucket), follower_id)",
        fields: ["follower_id", "followee_id", "bucket (hash of follower_id, 0 to 63)", "created_at"],
        notes: "Two questions need two keys: 'who do I follow?' (reading and filtering) and 'who follows me?' (fan-out). One composite key answers only one of them quickly. The bucket splits a celebrity's follower list over 64 partitions. following is written first; a change event updates followers and is retried until it succeeds.",
      },
      {
        table: "home feeds (Redis list per user)",
        primaryKey: "feed:{user_id}",
        fields: ["up to 800 entries, newest first", "each entry: post_id (8 B) + author_id (8 B)"],
        notes: "800 entries is 40 pages of 20. The author id is stored so an unfollowed or blocked author can be filtered without loading the post. This is a cache, not the source of truth: any feed can be rebuilt from follows and posts_by_author.",
      },
    ],
    architectureDiagram: `flowchart TD
    App["Mobile and web apps"] --> GW["API gateway"]
    GW -->|"publish"| PostSvc["Post service"]
    GW -->|"read feed"| FeedSvc["Feed service"]
    PostSvc --> Posts[("Posts store with cache")]
    PostSvc -->|"PostCreated"| Q[["Kafka: post events"]]
    Q --> Plan["Fan-out planner"]
    Graph[("Follow graph")] --> Plan
    Plan -->|"under 100k followers: chunks of 1,000"| Workers["Fan-out workers"]
    Plan -->|"100k or more: one write"| Recent[("Redis: recent posts per large account")]
    Workers -->|"push and trim to 800"| Feeds[("Redis: home feeds")]
    FeedSvc -->|"1. read my feed"| Feeds
    FeedSvc -->|"2. read large accounts I follow"| Recent
    FeedSvc -->|"3. load post bodies"| Posts`,
    deepDiveAndBottlenecks: [
      {
        topic: "Fan-out on write, on read, or both",
        problem: "Writing each post into every follower's feed makes reads cheap, but one post by an account with 10M followers becomes 10M writes. If the workers can do 1M writes a second in total, that single post occupies all of them for 10 seconds. The opposite, collecting posts when the feed is opened, means reading the recent posts of every followed account: at 300 followed accounts and 70,000 loads a second, that is 21M list reads a second.",
        solution: "Combine them. Accounts below a follower threshold are pushed. Accounts above it are written once to a 'recent posts' list and merged in when a feed is read. With a threshold of 100,000 followers the largest pushed post costs 0.1 s of worker capacity instead of 10 s. If a typical user follows 5 such large accounts, reads pay for 5 extra list lookups, about 350,000 a second at peak, spread over replicas. Both numbers are starting assumptions: move the threshold until push cost and read cost balance. An account that crosses the line may appear through both paths for a while, so the merge removes duplicate post ids.",
        diagram: `sequenceDiagram
    participant A as App
    participant F as Feed service
    participant H as Home feed list
    participant L as Large-account lists
    participant P as Posts cache
    A->>F: GET /v1/feed/home
    par pushed posts
        F->>H: read up to 800 entries
    and large accounts I follow
        F->>L: read about 5 lists
    end
    F->>F: merge, sort by id, drop duplicates
    F->>F: drop unfollowed and blocked authors
    F->>P: load about 30 bodies
    F->>F: drop deleted posts, keep 20
    F-->>A: 20 posts and next_cursor`,
      },
      {
        topic: "Making fan-out reliable",
        problem: "A worker that is halfway through 80,000 followers crashes. Starting again writes some followers twice, and giving up leaves the rest without the post. Meanwhile thousands of small posts wait behind the big one.",
        solution: "First make sure the event exists: write the post and an outbox row (a 'to be published' record) in one transaction, or read the database's change log, so a stored post always reaches Kafka. The planner then splits the followers into chunks of 1,000, each a separate message. A crash repeats at most one chunk, and small posts are handled between the chunks of a large one. A repeated chunk can insert an entry twice, so the feed service drops duplicate ids while reading, which is cheaper than checking on each of 700,000 writes a second. Watch the age of the oldest unprocessed message: when it passes 5 seconds, add workers or lower the push threshold.",
      },
      {
        topic: "Pagination while the feed changes",
        problem: "With page numbers ('skip 20, take 20'), three posts that arrive between page 1 and page 2 push everything down by three, and the reader sees three posts again.",
        solution: "Use a cursor that says 'posts older than id X', where X is the last post on the previous page. New posts are added above X and do not move older ones. The service reads the 800 entries (12.8 KB), merges in the large accounts, and takes the next 20 below X. When the entries run out, it continues from posts_by_author at a higher cost, which few readers ever cause. To show new posts, the app asks for posts newer than the first id it holds and displays '5 new posts' instead of moving the page under the reader.",
      },
      {
        topic: "Ranking the feed",
        problem: "Newest first buries a close friend's post from this morning under fifty posts from a news account. A relevance score fixes that, but it has to fit in the 200 ms budget, and the order is no longer by id, so the simple cursor stops working.",
        solution: "Work in stages. The merged feed gives up to a few hundred candidates; a cheap filter keeps about 200; a model scores them from features fetched in one batch (post age, how often you reply to the author, early likes); a last rule limits posts from the same author in a row. Set a time limit, for example 80 ms, and fall back to newest first when scoring is late. For paging, save the ranked list of ids under a feed session id for about 30 minutes and let the cursor be (session, position), so page 2 continues the list that page 1 started.",
      },
      {
        topic: "Deletes, unfollows and blocks",
        problem: "A post pushed to 90,000 feeds is deleted. Removing the id from every list costs another 90,000 operations, and until they finish some people still see the post. For a block or an account that turned private, that delay is a privacy bug.",
        solution: "Treat the lists as hints and decide at read time. Deleting sets deleted_at and removes the cached body, so loading the post finds nothing and the feed skips it. Load about 30 bodies for a page of 20 to have spares. Unfollowed and blocked authors are filtered by the author id in each entry, against the reader's following and block lists, which are cached and refreshed when they change. Old ids fall off as new posts push the list past 800. After a new follow, insert that author's latest posts into the feed in the background.",
      },
      {
        topic: "Inactive users and lost feeds",
        problem: "Keeping feeds for accounts that have not opened the app in months wastes memory and fan-out work. And when a Redis machine dies, the feeds on it are gone: with 200M users on 40 machines, that is 5M feeds.",
        solution: "Skip users who have not been seen for 30 days during fan-out and let their lists expire. When a user without a list returns, rebuild it: read who they follow, take recent post ids for each, merge, store. At 300 followed accounts a rebuild is about 300 small reads. Rebuilding 5M feeds at once would need 1.5 billion reads, or 50 minutes at 500,000 a second, so keep a replica for each machine and treat rebuilding as the last resort. While a rebuild runs, show posts from the large accounts instead of an error.",
      },
    ],
    tradeOffs: [
      "Mixed fan-out vs push only: reads get a merge step and there are two code paths to test, but one celebrity post no longer stalls delivery for everyone.",
      "Ids in feeds vs full copies of posts: each read needs a second lookup for the bodies, but memory is far smaller and edits, deletes and like counts are correct everywhere at once.",
      "Filtering at read time vs cleaning up every list: a little wasted work per read, in exchange for deletes and blocks that take effect immediately.",
      "Eventual consistency for followers vs waiting for full delivery: posting is fast and survives a slow fan-out, but two followers may see the post some seconds apart.",
      "Keeping 800 entries vs the full history: most reading happens at the top, so memory is bounded and the few who scroll past 40 pages get a slower path.",
    ],
    followUpQuestions: [
      {
        question: "How does an author see their own post right away if fan-out is asynchronous?",
        answer: "Do not depend on fan-out for it. When the feed service builds the author's own page, it also merges the author's latest posts from their recent list or the primary copy of the store. This is called read-your-own-writes. The app can also show the post locally as soon as the API returns 201.",
      },
      {
        question: "Where do like and repost counts live?",
        answer: "Outside the post row, because a popular post would turn that row into a write hotspot. Send likes to a stream, add them up in short windows and keep totals in a counter store that is cached. Counts may lag by a few seconds. Whether this user liked this post is stored separately under (user_id, post_id), so a repeated like is not counted twice.",
      },
      {
        question: "What would you do about followers in several regions?",
        answer: "Store each user's feed in their home region. Post events are replicated to every region through Kafka, and each region's workers fill only the feeds of the users who live there. Bodies are cached per region. Readers get local latency, and a post crosses the ocean once instead of once per follower.",
      },
      {
        question: "What if the feed cache is completely down?",
        answer: "Fall back to a reduced feed: read the recent lists of the large accounts the user follows plus a limited number of other followed accounts from posts_by_author, and cap how many of these reads run at once to protect the database. An incomplete feed is better than an error page. Rebuild the feeds of active users first once the cache returns.",
      },
      {
        question: "Why not store the follow graph in a graph database?",
        answer: "The feed asks two one-step questions: who do I follow, and who follows me. Two key-ordered tables answer both with one partition read or a few, and they are simple to shard. A graph database becomes useful for questions several steps deep, such as suggesting friends of friends, and those can run offline on a copy.",
      },
    ],
  },
};

export const WHATSAPP_CASE_STUDY: HLDCaseStudy = {
  id: "whatsapp-chat",
  level: "deep-dive",
  title: "WhatsApp / Messenger: Real-Time Encrypted Chat",
  category: "Classic",
  summary:
    "One-to-one and group chat for phones that lose their connection all the time. Messages are encrypted on the sender's device, so the server only routes and temporarily stores data it cannot read. The core problems are finding the server that holds the recipient's connection, never losing or reordering messages, and delivering to devices that are offline.",
  rubric: {
    functionalRequirements: [
      "One-to-one chats and groups of up to 1,000 members, with text, images and voice notes.",
      "Receipts for each message: sent (the server has it), delivered (the device has it), read (the user opened it).",
      "If a recipient is offline, messages wait on the server for up to 30 days and arrive in order when the device reconnects.",
      "A user can have several linked devices, and each one receives every message.",
      "Presence: 'online' and 'last seen', which users can hide.",
      "Out of scope: voice and video calls, and server-side chat history (a delivered message is deleted from the server).",
    ],
    nonFunctionalRequirements: [
      "When both devices are online, the server's share of the delivery time is under 100 ms at p99 (99% of messages are faster). Mobile network time comes on top and we do not control it.",
      "No accepted message is lost: 'sent' is shown only after the message is stored on several machines.",
      "Messages in one chat appear in the same order for everyone. There is no ordering promise between different chats.",
      "End-to-end encryption: only the devices in a chat can read its content. The server still sees metadata such as who writes to whom and when.",
      "99.99% availability, about 53 minutes of downtime a year. Losing one connection server must not lose messages.",
      "Scale (assumed): 500M daily users, 40 messages sent per user per day, 150M devices connected at peak.",
    ],
    estimations: {
      rps: "Sent: 500M × 40 = 20B messages/day ÷ 86,400 s ≈ 231,000/s average, ~700,000/s at a 3× peak. Delivered: if 80% go to one device and 20% go to groups with 10 other devices, each message has 0.8 × 1 + 0.2 × 10 = 2.8 recipients, so 56B deliveries/day ≈ 648,000/s average, ~1.9M/s at peak. Receipts use the same path, so clients batch them.",
      storagePerDay: "At ~500 B per encrypted message, 56B × 500 B = 28 TB/day is written to inboxes, but most rows are deleted within seconds. If 20% wait 8 hours on average for an offline device: 5.6 TB/day × 8 ÷ 24 ≈ 1.9 TB at rest, ~5.6 TB with 3 copies. Media: if 5% of messages carry ~200 KB, 1B × 200 KB = 200 TB/day, or 6 PB at 30 days' retention.",
      bandwidth: "Text in: 231,000/s × 500 B ≈ 116 MB/s. Text out: 648,000/s × 500 B ≈ 324 MB/s average, ~970 MB/s at peak. Media uploads: 200 TB/day ≈ 2.3 GB/s average, sent directly to object storage and not through the chat servers.",
      cacheSize: "Session registry (which server holds which device): 150M × ~128 B ≈ 19 GB, a small Redis cluster. Connections: at an assumed 500,000 per server, 150M needs 300 servers, so run about 400 for headroom. At ~20 KB per connection for buffers and encryption state, that is 10 GB of memory per server.",
    },
    apiDesign: [
      {
        endpoint: "wss://chat.example/v1/connect",
        method: "WS",
        description: "One long-lived WebSocket (a two-way connection that stays open) per device over TLS. The device proves who it is with a short-lived token. After connecting it receives everything waiting in its inbox.",
        payload: '{ "type": "hello", "device_id": "d_81", "token": "eyJhbGci..." }',
        response: '{ "type": "welcome", "session_id": "s_5512", "heartbeat_sec": 60, "pending": 14 }',
      },
      {
        endpoint: "WS message: send",
        method: "WS",
        description: "Sends one encrypted message. client_message_id is created on the device and reused on every retry, so the server can recognise duplicates.",
        payload: '{ "type": "send", "client_message_id": "7c1e...", "conversation_id": "c_901", "envelopes": [{ "device_id": "d_42", "ciphertext": "base64..." }] }',
        response: '{ "type": "sent", "client_message_id": "7c1e...", "message_id": "m_66120", "seq": 1042 }',
      },
      {
        endpoint: "WS message: deliver (server to device)",
        method: "WS",
        description: "Pushes a message to a recipient. The device stores it locally first and then acknowledges by id. Until then the server keeps it and sends it again after a reconnect.",
        payload: '{ "type": "deliver", "message_id": "m_66120", "conversation_id": "c_901", "seq": 1042, "from": "u_7", "ciphertext": "base64..." }',
        response: '{ "type": "ack", "message_ids": ["m_66120"] }',
      },
      {
        endpoint: "/v1/users/{user_id}/prekeys",
        method: "GET",
        description: "Returns public keys for each of the user's devices, so a sender can start an encrypted session even while the recipient is offline. Each one-time key is handed out once.",
        response: '{ "devices": [{ "device_id": "d_42", "identity_key": "base64...", "signed_prekey": "base64...", "one_time_prekey": "base64..." }] }',
      },
      {
        endpoint: "/v1/media/uploads",
        method: "POST",
        description: "Returns a temporary upload link for a file the client has already encrypted. The decryption key and the file's hash travel inside the chat message, so the storage service cannot open the file.",
        payload: '{ "size_bytes": 204800, "sha256": "9f2a..." }',
        response: '201 { "media_id": "md_31", "upload_url": "https://blobs.example/...", "expires_in_sec": 600 }',
      },
    ],
    dbSchema: [
      {
        table: "conversations (partitioned store with transactions inside a partition, e.g. DynamoDB)",
        primaryKey: "partition conversation_id, sort key item (META | MEMBER#user | SENT#device#client_message_id)",
        fields: ["META: type (direct | group), next_seq (bigint)", "MEMBER: user_id, role, joined_at", "SENT: message_id, seq, expires_at (1 day later)"],
        notes: "Everything needed to accept a message sits in one partition, so one transaction can check for a duplicate and take the next sequence number. The key is the conversation because ordering is promised per conversation and nowhere else. SENT rows cost about 20B × 100 B = 2 TB, so they are kept for one day; for a retry later than that, recipients recognise the repeated client_message_id themselves. One very busy group is limited to what one partition can do, which is acceptable for 1,000 members.",
      },
      {
        table: "device_inbox (Cassandra or ScyllaDB)",
        primaryKey: "partition (device_id, day), sorted by message_id",
        fields: ["device_id", "day", "message_id (time-ordered)", "conversation_id", "seq", "sender_id", "client_message_id", "ciphertext (blob)", "expires after 30 days"],
        notes: "Keyed by device, not user, because each linked device acknowledges separately. Writing the same message twice overwrites one row, so retries are safe. Reads and writes use a quorum (2 of 3 copies), so a read sees every message already confirmed as sent. The day limits how far a read must scan past already deleted rows, which slow Cassandra down when it is used like a queue.",
      },
      {
        table: "device_sessions (Redis)",
        primaryKey: "session:{device_id}",
        fields: ["gateway_id (e.g. gw-117)", "gateway_epoch (changes on every restart)", "connected_at"],
        notes: "Tells the message service which gateway to call. It can be lost without losing messages, because the inbox is the source of truth and devices register again when they reconnect.",
      },
      {
        table: "device_keys (PostgreSQL or the same partitioned store)",
        primaryKey: "(user_id, device_id)",
        fields: ["identity_key (public)", "signed_prekey (public) and its signature", "one_time_prekeys (public, about 100)", "updated_at"],
        notes: "Public keys only; private keys never leave the device. Clients add new one-time keys when the supply runs low. user_id comes first because a sender always asks for all devices of one user.",
      },
    ],
    architectureDiagram: `flowchart TD
    Sender["Sender's device"] -->|"1. encrypted message"| GA["Gateway A"]
    GA --> Msg["Message service"]
    Msg -->|"2. drop duplicate, take next seq"| Conv[("Conversations store")]
    Msg -->|"3. one row per device"| Inbox[("Device inbox")]
    Msg -->|"4. where is the device?"| Sessions[("Session registry in Redis")]
    Msg -->|"5a. online"| GB["Gateway B"]
    GB --> Recipient["Recipient's device"]
    Msg -->|"5b. offline"| Push["Push sender"]
    Push --> Vendors["APNs and FCM"]
    Vendors -.->|"wakes the app"| Recipient
    GB -->|"on connect, read what is waiting"| Inbox
    Sender -->|"encrypted media"| Blob[("Object storage")]`,
    deepDiveAndBottlenecks: [
      {
        topic: "Routing to the right connection server",
        problem: "The recipient's connection is open on one of 400 gateways (the servers that hold client connections). The sender is usually connected to a different one. If a gateway crashes, the registry still says its 500,000 devices are there, and messages would be sent into nothing.",
        solution: "Each device's entry in Redis names its gateway. The message service looks it up and calls that gateway. To avoid refreshing 150M entries all the time, only the gateway itself renews a short lease (a claim that expires unless renewed) every few seconds. If its lease is gone, or its epoch changed because it restarted, all entries pointing to it count as offline. A failed push costs nothing, because the message is already in the inbox. One more race needs care: a device that connects just as a message arrives. The device registers first and then reads its inbox, while the message service writes the inbox first and then looks up the registry. In every interleaving at least one of them sees the other.",
      },
      {
        topic: "Many open connections and reconnect storms",
        problem: "One operating system thread per connection does not work, since 500,000 threads would spend memory and scheduling time on connections that are mostly idle. The larger risk is a gateway failure: 500,000 phones reconnect in the same second, and the TLS handshakes overload the remaining servers.",
        solution: "Use event-driven I/O, where a few threads watch many sockets (epoll on Linux), or a runtime with cheap tasks such as Erlang processes or Go goroutines. Limit each gateway to 500,000 connections even if it could hold more, so one failure affects fewer users. Clients wait a random time before reconnecting: spread over 60 seconds, 500,000 reconnects are about 8,300 a second, or roughly 21 for each of the other 399 gateways. For a deployment, ask clients to move in small groups before stopping the server. Heartbeats every 60 seconds detect dead connections; 150M ÷ 60 = 2.5M a second in total, so the gateways handle them alone and never write them to a database.",
      },
      {
        topic: "Ordering and duplicates",
        problem: "Two members write in a group at the same moment through different servers. Phone clocks can be wrong by minutes, so sorting by the sender's time gives strange results. Also, a phone that did not get the 'sent' reply sends the message again, and the group sees it twice.",
        solution: "Give each conversation its own sequence number. In one transaction the message service checks whether (device, client_message_id) was seen before and, if not, takes next_seq and records it. A retry finds the record and gets the original message_id and seq back. The service then writes the inbox rows (again, if needed, because rewriting a row is harmless) and only then replies 'sent'. Devices sort by seq and notice gaps: after 1041 and 1043 the app shows both and keeps a place for 1042. A device can receive a message twice if its acknowledgement was lost, so it ignores ids it already has. At-least-once delivery plus ignoring duplicates looks like exactly once to the user.",
        diagram: `sequenceDiagram
    participant S as Sender
    participant M as Message service
    participant C as Conversations
    participant I as Device inbox
    participant R as Recipient
    S->>M: send, client_message_id 7c1e
    M->>C: new id? take next seq
    C-->>M: seq 1042
    M->>I: store a row per device
    M-->>S: sent, seq 1042
    M->>R: deliver seq 1042
    Note over M,R: the connection drops
    R->>M: reconnect
    M->>I: read waiting rows
    M->>R: deliver seq 1042 again
    R-->>M: ack m_66120
    M->>I: delete the row
    M-->>S: delivered`,
      },
      {
        topic: "Receipts and the offline queue",
        problem: "The sender may be offline when the recipient reads the message, so receipts can get lost. They can also arrive out of order: 'read' may come before a delayed 'delivered', and the status would appear to go backwards.",
        solution: "Send receipts through the same inbox as messages, addressed to the sender's devices, so they also wait for an offline phone. Status only moves forward: a device ignores any receipt that is lower than what it already shows. 'Read up to seq 1042' covers all earlier messages in one small event. In groups, show 'delivered' when every member has the message, and save the per-member details on the sender's phone. The server deletes an inbox row when that device acknowledges it by id. A device that stays away for more than 30 days loses its undelivered messages, and the app must say so.",
        diagram: `stateDiagram-v2
    [*] --> Pending: typed, waiting for network
    Pending --> Sent: server stored it
    Sent --> Delivered: recipient's device acknowledged
    Sent --> Read: read receipt arrives first
    Delivered --> Read: recipient opened the chat
    Sent --> Expired: undelivered for 30 days
    Read --> [*]
    Expired --> [*]`,
      },
      {
        topic: "Large groups",
        problem: "Encrypting a message separately for each of 1,000 members means 1,000 encryptions and a 500 KB upload (1,000 × 500 B) from a phone for one line of text. On the server it also becomes 1,000 inbox writes.",
        solution: "Use sender keys, the approach the Signal protocol takes for groups. Each member creates a key for the group and sends it once to every other member over their one-to-one encrypted sessions. After that a message is encrypted once and uploaded once, and the server copies the 500 B to each inbox. The cost appears when someone leaves: every remaining member must create and distribute a new sender key, or the former member could still read new messages. Spread the inbox writes over workers in chunks, for example 100 devices at a time, and answer 'sent' after all rows are stored.",
      },
      {
        topic: "What end-to-end encryption protects and what it prevents",
        problem: "Interviewers often ask what the server can still do. Claiming that it 'knows nothing' is wrong, and forgetting the limits leads to features that cannot be built, such as server-side search.",
        solution: "With the Signal protocol, two devices agree on a secret using the public prekeys and then use a new key for every message (the Double Ratchet). Stealing today's keys does not reveal earlier messages, which is called forward secrecy. After the two sides exchange new messages, the keys also become safe again. The server still sees who talks to whom, when, how often and how large the messages are. It cannot search content, scan it for spam or restore history, so search runs on the device, spam detection uses metadata and user reports, and backups need a key that the user keeps. A dishonest server could hand out a false public key, so apps let users compare a safety code and warn them when a contact's key changes.",
      },
    ],
    tradeOffs: [
      "Delete after delivery vs keep history on the server: less storage and less to leak, but a new phone starts empty unless the user has an encrypted backup or copies the history from another device.",
      "Store first and then push vs push first: the extra write adds a few milliseconds to each message, and in return a gateway crash never loses one.",
      "One order per conversation vs one global order: a per-chat counter scales with the number of chats. A global order would need a single sequencer that nobody benefits from.",
      "Copying each group message to every inbox vs storing it once and pointing to it: copies use more space for a short time, but each device's queue can be read and deleted independently. For groups much larger than 1,000, store once.",
      "WebSocket vs polling: an open connection delivers at once and saves battery compared with frequent polling, but it makes gateways stateful, so deployments and failures need care.",
    ],
    followUpQuestions: [
      {
        question: "How would you show 'online' and 'last seen' without flooding the system?",
        answer: "Do not broadcast every change to all contacts. The app subscribes to one person's presence while that chat is open and unsubscribes when it closes. The gateway publishes online and offline events only to current subscribers, waits a few seconds before announcing 'offline' so that short drops do not flicker, and writes last_seen once, on disconnect. The server checks the user's privacy setting before it answers.",
      },
      {
        question: "What is inside the push notification when the message is encrypted?",
        answer: "Apple's and Google's push services must not see the text, so the push carries only a wake-up signal or the encrypted message, within the 4 KB payload limit. The app wakes, fetches or decrypts the message on the device and shows a local notification. Push is best effort, so the inbox stays the reliable path.",
      },
      {
        question: "How does the design change for multiple linked devices?",
        answer: "Each device has its own keys, session and inbox. The sender encrypts for every device of the recipient and also for its own other devices, so sent messages appear there too. Cost grows with the number of devices, which is a good reason to limit how many a user can link. Adding a device should notify the user, because it creates a new reader of their messages.",
      },
      {
        question: "What if an entire region fails?",
        answer: "Devices reconnect to another region through DNS or a list of fallback addresses in the app. Inbox and conversation data must already be there. If 'sent' waits until a second region has the message, nothing is lost but every message pays that round trip. If replication is asynchronous, the last moments can be lost, so clients keep recent messages and send them again with the same client_message_id.",
      },
      {
        question: "How do you fight spam if you cannot read messages?",
        answer: "Use signals that need no content: account age, how many strangers an account writes to per hour, how many recipients block it, and how fast it creates groups. Limit how often a message can be forwarded, inside the app. When a user reports a chat, their own device sends the reported messages, which is consistent with end-to-end encryption because a participant chose to share them.",
      },
    ],
  },
};

export const UBER_CASE_STUDY: HLDCaseStudy = {
  id: "uber-ride-hailing",
  level: "deep-dive",
  title: "Uber / Ride Hailing: Geospatial Matching & Real-Time Tracking",
  category: "Classic",
  summary:
    "Match riders with nearby drivers and follow the trip until it is paid. Two very different kinds of data meet here: driver locations, which change every few seconds and can be lost, and trips, which are money and must be exact. The design keeps locations in memory and trips in a transactional database, and never lets one driver be assigned to two riders.",
  rubric: {
    functionalRequirements: [
      "Online drivers report their location every 4 seconds.",
      "A rider sees a price and a pickup estimate before booking.",
      "On booking, the system finds available drivers within about 3 km and offers the trip to the best one. A driver has 15 seconds to accept before it goes to the next.",
      "The rider watches the driver approach on a map, with updates every few seconds.",
      "The trip follows clear steps: requested, assigned, arrived, in progress, completed or cancelled. The fare is charged at the end.",
      "Out of scope: shared rides, scheduled rides, driver payouts and map data itself.",
    ],
    nonFunctionalRequirements: [
      "The first offer reaches a driver within 2 seconds of the booking at p99 (99% of bookings are faster).",
      "Locations used for matching are at most about 10 seconds old. Losing single location updates is acceptable.",
      "Correctness: a driver has at most one active trip or offer, and a rider at most one active trip, even when servers crash or requests are retried.",
      "99.99% availability for booking, about 53 minutes of downtime a year. A failure in one city must not affect others.",
      "Busy places such as a stadium after a concert must not slow down the rest of the city.",
      "Scale (assumed): 1M drivers online at peak, 500,000 on average, 10M trips a day.",
    ],
    estimations: {
      rps: "Locations: 1M drivers ÷ 4 s = 250,000 updates/s at peak. Trips: 10M/day ÷ 86,400 s ≈ 116/s average, ~350/s at a 3× peak. Each trip causes about 10 database writes (offers and state changes), so ~3,500 writes/s at peak. Location traffic is about 70 times larger, which is why it gets its own path.",
      storagePerDay: "Trips: 10M × ~2 KB with offers and events = 20 GB/day ≈ 7.3 TB/year. Location history: 500,000 drivers × 21,600 updates/day × 100 B = 1.08 TB/day, written to cheap object storage and deleted after 30 days (~32 TB).",
      bandwidth: "In: 250,000/s × 100 B = 25 MB/s plus protocol overhead. Out to riders: with about 20 minutes per trip from booking to end, 10M × 20 ÷ 1,440 ≈ 139,000 trips run at once on average and ~417,000 at peak. One update every 4 s is ~104,000 messages/s × 100 B ≈ 10 MB/s.",
      cacheSize: "Current positions: 1M × 100 B = 100 MB, plus about the same again for the cell index. Even with 10× overhead this is ~2 GB. Memory is not the limit; the update rate and the damage one failure can do are the reasons to split the index by city.",
    },
    apiDesign: [
      {
        endpoint: "wss://rt.example/v1/driver",
        method: "WS",
        description: "One open two-way connection per driver app: locations go up, trip offers come down. Opening a new HTTP request every 4 seconds would add far more overhead than the 100 bytes of data. The driver id comes from the login token, not from the message.",
        payload: '{ "type": "loc", "seq": 88213, "lat": 43.6532, "lon": -79.3832, "bearing": 182, "ts": "2026-11-03T18:02:11Z" }',
        response: '{ "type": "offer", "offer_id": "of_771", "trip_id": "t_1122", "pickup": { "lat": 43.6549, "lon": -79.3807 }, "pickup_eta_sec": 240, "expires_in_sec": 15 }',
      },
      {
        endpoint: "/v1/quotes",
        method: "POST",
        description: "Price and pickup estimate before booking. The quote fixes the price for 5 minutes, so a price change between looking and booking does not surprise the rider.",
        payload: '{ "pickup": { "lat": 43.6532, "lon": -79.3832 }, "dropoff": { "lat": 43.7001, "lon": -79.4163 }, "product": "standard" }',
        response: '201 { "quote_id": "q_310", "fare_cents": 2450, "currency": "CAD", "surge_multiplier": 1.2, "pickup_eta_sec": 240, "expires_at": "2026-11-03T18:07:00Z" }',
      },
      {
        endpoint: "/v1/trips",
        method: "POST",
        description: "Books the ride and starts matching in the background. The Idempotency-Key header makes a retry return the same trip. Returns 409 if the rider already has an active trip and 410 if the quote expired.",
        payload: 'Idempotency-Key: 2f6a... · { "quote_id": "q_310", "payment_method_id": "pm_88" }',
        response: '202 { "trip_id": "t_1122", "status": "REQUESTED" }',
      },
      {
        endpoint: "/v1/offers/{offer_id}/accept",
        method: "POST",
        description: "The driver accepts. It succeeds only while the offer is still theirs and has not expired. Repeating a successful accept returns the same result.",
        response: '200 { "trip_id": "t_1122", "status": "DRIVER_ASSIGNED" } or 409 { "error": "offer_expired" }',
      },
      {
        endpoint: "/v1/trips/{trip_id}/cancel",
        method: "POST",
        description: "The rider or the driver cancels before the ride starts. A fee may apply depending on the time since assignment.",
        payload: '{ "reason": "changed_plans" }',
        response: '200 { "trip_id": "t_1122", "status": "CANCELLED", "fee_cents": 0 } or 409 { "error": "already_in_progress" }',
      },
    ],
    dbSchema: [
      {
        table: "trips (PostgreSQL, one shard per city or group of cities)",
        primaryKey: "trip_id",
        fields: ["city_id", "rider_id", "driver_id (null until assigned)", "status", "quote_id", "pickup and dropoff (lat, lon)", "fare_cents (int)", "version (int)", "created_at, updated_at"],
        notes: "City is the shard key because a trip, its rider and its driver are in the same place, so matching needs only one shard. A partial unique index on (rider_id) for active statuses means a rider cannot have two active trips. Every status change also adds a row to a trip_events table for support and audits.",
      },
      {
        table: "driver_state (same PostgreSQL shard as the trips)",
        primaryKey: "driver_id",
        fields: ["city_id", "status (OFFLINE | AVAILABLE | OFFERED | ON_TRIP)", "offer_id (null)", "offer_expires_at (null)", "trip_id (null)"],
        notes: "One row per driver decides whether the driver is free. It changes a few times per trip, not every 4 seconds. It shares a shard with trips so that accepting an offer can update both in one transaction.",
      },
      {
        table: "trip_offers (same shard)",
        primaryKey: "offer_id",
        fields: ["trip_id", "driver_id", "status (SENT | ACCEPTED | DECLINED | EXPIRED)", "pickup_eta_sec", "sent_at", "answered_at"],
        notes: "Indexed by trip_id, so the matcher does not offer the same trip to a driver who already declined it. It also supplies the data for improving matching later.",
      },
      {
        table: "driver locations (memory of the location service)",
        primaryKey: "driver_id → latest position · cell_id → set of driver_ids",
        fields: ["lat, lon, bearing", "cell_id (H3 resolution 8)", "seq (from the phone)", "received_at"],
        notes: "Two maps: the first answers 'where is this driver?', the second 'who is in this cell?'. Neither is saved to disk. After a crash the maps refill in about 4 seconds, because every online driver reports again.",
      },
    ],
    architectureDiagram: `flowchart TD
    Driver["Driver app"] <-->|"locations up, offers down"| RT["Realtime gateway"]
    Rider["Rider app"] -->|"quote, book, cancel"| Trip["Trip service"]
    RT -->|"live driver position"| Rider
    RT --> Loc["Location service: in-memory cell index"]
    RT -.->|"copy of each update"| K[["Kafka: locations"]]
    K --> Hist[("Object storage: history")]
    K --> Price["Pricing: supply and demand per area"]
    Trip -->|"get fare"| Price
    Trip --> DB[("PostgreSQL per city: trips and driver state")]
    Trip -->|"find a driver"| Match["Matching service"]
    Match -->|"nearby drivers"| Loc
    Match -->|"road travel times"| ETA["Routing service"]
    Match -->|"claim driver"| DB
    Match -->|"send offer"| RT`,
    deepDiveAndBottlenecks: [
      {
        topic: "Finding nearby drivers with cells",
        problem: "'Drivers within 3 km' cannot be answered by an ordinary index on latitude and longitude, because each of the two ranges matches a long strip of the map. Calculating the distance to all 1M drivers for each request is wasteful.",
        solution: "Divide the map into cells and keep a set of drivers per cell. H3, which Uber published as open source, covers the earth with hexagons; at resolution 8 a cell is about 0.74 km² and neighbouring centres are about 0.9 km apart. Look in the pickup cell and its 6 neighbours first, then add rings: 3 rings are 37 cells, or about 27 km², close to the 28 km² of a 3 km circle. Always include neighbours, since the nearest driver may be just across a cell border. Then compute real distances for this short list. Google's S2 (squares) and geohash (rectangles) work the same way. A quadtree splits busy areas into smaller squares, which adapts to density but must be rebalanced as drivers move.",
      },
      {
        topic: "250,000 location updates a second",
        problem: "Saving each update in a disk-based database would mean 250,000 durable row and index changes a second for data that is out of date 4 seconds later. Updates also arrive late or out of order on mobile networks.",
        solution: "Keep only the latest position, in memory. An update overwrites one entry and touches the cell sets only when the driver enters another cell. At 30 km/h a driver covers about 33 m between updates, so crossing 0.9 km takes about 27 updates, and 250,000 updates cause only about 9,000 cell changes a second. Ignore an update whose seq is lower than the stored one, and leave drivers out of matching after 15 seconds of silence. Send a copy to Kafka for history and pricing, partitioned by driver_id: this keeps each driver's updates in order, and a crowded cell cannot overload one partition.",
      },
      {
        topic: "Never assigning one driver twice",
        problem: "Two riders book on the same street. Two matcher processes both see driver 42 as available and both send an offer. A Redis lock with a time limit does not fully solve this: a process can pause longer than its lock lasts, continue as if it still held it, and overwrite the other's decision.",
        solution: "Let the database decide with a conditional update on driver_state: set status to OFFERED with this offer_id and an expiry of now + 15 s, but only where the driver is AVAILABLE or holds an expired offer. Exactly one matcher gets '1 row updated'; the other gets 0 and tries its next candidate. Accepting is one transaction with two conditions: the driver must still hold this unexpired offer, and the trip must still be REQUESTED. If either update changes 0 rows, roll back. If the matcher crashes after sending an offer, the expiry frees the driver without any cleanup. The in-memory index only suggests candidates and never has the final word.",
        diagram: `sequenceDiagram
    participant M1 as Matcher for rider 1
    participant M2 as Matcher for rider 2
    participant DB as Driver state
    participant D as Driver 42
    M1->>DB: claim 42 if available
    M2->>DB: claim 42 if available
    DB-->>M1: 1 row updated
    DB-->>M2: 0 rows updated
    M2->>DB: claim next candidate, 57
    M1->>D: offer, expires in 15 s
    D->>DB: accept, if offer is still valid
    DB-->>D: assigned, trip and driver updated together`,
      },
      {
        topic: "Choosing the best driver, not only the nearest",
        problem: "The nearest driver in a straight line may be on the other side of a river, 15 minutes away by road. And if each booking takes its best driver at once, the first rider can take the only driver near a second rider, although another car was almost as close to the first.",
        solution: "Filter by straight-line distance to about 20 candidates and ask the routing service for road travel times: at 350 bookings a second that is about 7,000 route estimates a second at peak, which can be batched. In busy areas, collect bookings for a short window, for example 2 seconds in total including the search, and choose the combination with the lowest total pickup time. The window must fit in the 2-second target, so start with around 1 second and use it only where many bookings overlap. If nobody accepts, widen the search, and stop after a time limit with a clear 'no drivers available' instead of an endless spinner.",
      },
      {
        topic: "Trip state machine",
        problem: "Events come from two phones, timers and the payment system, and they can be late or repeated. A driver taps 'start trip' at the same moment the rider taps 'cancel'. If both writes are accepted, the rider is charged a cancellation fee for a ride that is happening.",
        solution: "Allow only the steps in the diagram and enforce them in the write: UPDATE trips SET status = 'IN_PROGRESS' WHERE trip_id = ? AND status = 'DRIVER_ARRIVED'. If 0 rows change, someone else moved the trip first, so return 409 with the current status and let the app refresh. In the same transaction, update driver_state and insert an event for payment and receipts, so a crash cannot leave the trip finished but the driver still busy. Both apps ask for the current state when they reconnect and do not rely on having received every push.",
        diagram: `stateDiagram-v2
    [*] --> REQUESTED: rider books
    REQUESTED --> DRIVER_ASSIGNED: driver accepts
    REQUESTED --> NO_DRIVER_FOUND: time limit reached
    REQUESTED --> CANCELLED: rider cancels
    DRIVER_ASSIGNED --> REQUESTED: driver cancels, match again
    DRIVER_ASSIGNED --> DRIVER_ARRIVED: at pickup
    DRIVER_ASSIGNED --> CANCELLED: rider cancels
    DRIVER_ARRIVED --> CANCELLED: rider cancels or no-show
    DRIVER_ARRIVED --> IN_PROGRESS: ride starts
    IN_PROGRESS --> COMPLETED: ride ends
    COMPLETED --> [*]`,
      },
      {
        topic: "Surge pricing",
        problem: "After a concert, 2,000 people book within a few minutes and 150 drivers are near. At the normal price most requests find no driver. If the price reacts to every small change, it jumps between two refreshes and riders lose trust.",
        solution: "For each area (a larger cell, for example H3 resolution 7, about 5 km²), count open requests and available drivers over the last few minutes and turn the ratio into a multiplier from a table. Recompute once a minute, average over recent values, limit how much it can change per step, mix in neighbouring areas so there is no sharp border between two streets, and set a maximum. The quote stores the multiplier, so the price shown is the price paid. If the pricing job stops, use the last value for a few minutes and then 1.0. An emergency switch and legal price limits belong in the first version.",
      },
    ],
    tradeOffs: [
      "Locations in memory vs in a database: very fast and cheap to update, and a crash loses only a few seconds of data that arrives again anyway. History takes a separate, slower path.",
      "One offer at a time vs offering to several drivers: single offers are fair and simple, but each refusal can cost up to 15 seconds. Offering to several is faster in quiet areas but annoys the drivers who lose.",
      "Conditional database updates vs distributed locks: the database already holds the data and survives crashes, so there is one source of truth. The cost is a few thousand more writes a second, which is small once split by city.",
      "Short matching window vs instant matching: waiting about a second gives better pairs in busy areas but only adds delay where there is one rider, so it is used by area.",
      "Sharding by city vs by driver id: matching stays in one shard and a failure stays local, but city sizes differ a lot. Large cities get their own shard, and trips between two cities belong to the pickup city.",
    ],
    followUpQuestions: [
      {
        question: "How does the driver's position get to the rider's map?",
        answer: "The rider's app keeps an open connection to a realtime gateway and subscribes to its trip. The driver's updates are published on that trip's channel, and the gateway with the rider's connection forwards them. The app draws a smooth movement between two points. A missed update does not matter because the next arrives 4 seconds later, so nothing is queued for a rider who is offline.",
      },
      {
        question: "What happens if the location service for a city crashes?",
        answer: "A standby takes over and starts empty. All online drivers report within about 4 seconds, so matching pauses briefly and then has a complete picture. Trips in progress are unaffected because they live in PostgreSQL. For a few seconds after the switch, wait before answering 'no drivers available'.",
      },
      {
        question: "A stadium empties and thousands of drivers and riders are in a few cells. What breaks?",
        answer: "The sets for those cells become large and the matchers keep choosing the same drivers, so many claims fail. Read a limited random sample from a crowded cell, use smaller cells there, and match in short batches so that one process assigns the whole area. A queue of drivers at a fixed pickup point works well for stadiums and airports.",
      },
      {
        question: "How do you calculate the final fare if the phone loses its signal during the trip?",
        answer: "The driver's app stores positions locally and uploads them when it reconnects, and the server fills gaps by matching the points to roads. If the rider accepted a fixed quote, the fare changes only for large differences such as a new destination. Charging is a separate step with the trip id as idempotency key, so a retry cannot charge twice.",
      },
      {
        question: "How would you detect drivers who send false locations?",
        answer: "Check each update against the previous one: an impossible speed, a perfectly constant position error or a phone that reports a mock location provider are signals. Compare the GPS position with the network location and with the road map. Do not block on one signal, because tunnels and tall buildings also cause jumps. Lower the driver's priority and send repeated cases to review.",
      },
    ],
  },
};

export const NETFLIX_CASE_STUDY: HLDCaseStudy = {
  id: "netflix-video-streaming",
  level: "deep-dive",
  title: "Netflix: Video Streaming & Content Delivery",
  category: "Classic",
  summary:
    "Prepare films and series once, then stream them to millions of devices with very different screens and connections. Almost all traffic is video files served from caches close to the viewer, so the design separates a small control plane (login, catalogue, licences, watch position) from a very large but simple delivery plane.",
  rubric: {
    functionalRequirements: [
      "The content team uploads a master file; the system produces versions for all supported devices and qualities and then publishes the title.",
      "A viewer starts a title on a TV, phone or browser, with a choice of audio and subtitle languages.",
      "Quality adapts to the connection during playback without the viewer doing anything.",
      "Resume: a title continues from the last position on any device of the same profile.",
      "Only paying members in countries with the rights can play a title, and the files are encrypted.",
      "Out of scope: recommendations, search, billing, and live broadcasts (see the follow-up questions).",
    ],
    nonFunctionalRequirements: [
      "Video starts within 2 seconds for 95% of plays.",
      "Playback is stalled for less than 0.5% of viewing time (the rebuffer ratio). Zero stalls is not a realistic promise on mobile networks.",
      "At least 98% of video bytes come from edge caches near the viewer, not from the origin (the storage that holds the full set of files).",
      "Starting a video is available 99.99% of the time, about 53 minutes of downtime a year. Streams that are already playing keep going if the control plane fails.",
      "The watch position is saved to within about 30 seconds of what was seen.",
      "Scale (assumed): 100M accounts watching 2 hours a day, 20M streams at once at peak, 50,000 hours of content.",
    ],
    estimations: {
      rps: "Streams: 100M × 2 h = 200M hours/day ÷ 24 ≈ 8.3M at once on average, 20M at peak. Video requests: one 4-second segment per stream, so 20M ÷ 4 s = 5M/s at peak at the edge caches, and about as many small audio requests. Play starts: 100M × 3 = 300M/day ≈ 3,500/s average, ~8,300/s at peak. Position updates every 30 s: 20M ÷ 30 ≈ 667,000/s at peak.",
      storagePerDay: "All versions of one title together are ~60 Mbit/s (8 video qualities in 2 codecs plus audio), or 27 GB per hour of content. 50,000 hours × 27 GB ≈ 1.35 PB for one full copy. New content: 20 hours/day × 27 GB = 540 GB/day, plus masters at ~900 Mbit/s = 405 GB per hour ≈ 8.1 TB/day. Compared with delivery, storage is small.",
      bandwidth: "At 5 Mbit/s on average: 20M streams × 5 Mbit/s = 100 Tbit/s at peak. One hour is 2.25 GB, so 200M hours ≈ 450 PB/day. With 98% served at the edge, 2 Tbit/s still reaches the layer behind it. At an assumed 100 Gbit/s per server and 60% planned load, 100 Tbit/s needs about 1,670 edge servers.",
      cacheSize: "Edge: a server with 200 TB of disk holds about 15% of the 1.35 PB catalogue. That works because viewing is concentrated on a small part of the catalogue at any time. Watch positions: 500M profiles × 100 titles × ~100 B = 5 TB in the database. Catalogue data for 10,000 titles at ~50 KB is 500 MB and fits in the memory of each API server.",
    },
    apiDesign: [
      {
        endpoint: "/v1/playback/sessions",
        method: "POST",
        description: "Called when the viewer presses play. Checks membership, country and the limit on simultaneous streams, then returns everything the player needs in one response, including several CDN locations in order of preference.",
        payload: '{ "profile_id": "p_12", "title_id": "tt_8841", "device": { "type": "tv", "codecs": ["hevc", "h264"], "max_height": 2160, "drm": "widevine" } }',
        response: '201 { "session_id": "ps_90a", "manifest_url": "https://edge-17.cdn.example/tt_8841/v3/tv.mpd?token=...", "fallback_hosts": ["edge-22.cdn.example"], "license_url": "/v1/playback/licenses", "resume_at_sec": 1420 }',
      },
      {
        endpoint: "https://edge-17.cdn.example/tt_8841/v3/tv.mpd",
        method: "GET",
        description: "The manifest: a text file that lists the available qualities and languages and tells the player how to build the address of each segment (a few seconds of video). DASH uses .mpd files and HLS uses .m3u8 playlists.",
        response: "200 application/dash+xml: video 235 kbit/s to 15 Mbit/s, audio en, fr, de, segment length 4 s, URL pattern {quality}/{number}.m4s",
      },
      {
        endpoint: "https://edge-17.cdn.example/tt_8841/v3/hevc-1080p/355.m4s",
        method: "GET",
        description: "One encrypted video segment. The version (v3) is in the path and a file never changes, so caches may keep it as long as they like. The access token is checked but is not part of the cache key.",
        response: "200 video/iso.segment, ~2.5 MB · Cache-Control: public, max-age=31536000, immutable",
      },
      {
        endpoint: "/v1/playback/licenses",
        method: "POST",
        description: "The device's DRM module sends a signed request and receives the decryption keys, encrypted for that device only, together with rules such as the expiry time and the highest quality allowed.",
        payload: '{ "session_id": "ps_90a", "challenge": "base64..." }',
        response: '200 { "license": "base64...", "expires_in_sec": 43200 }',
      },
      {
        endpoint: "/v1/profiles/{profile_id}/positions/{title_id}",
        method: "PUT",
        description: "Saves the watch position every 30 seconds and on pause, seek and stop. Repeating the call is harmless, and older updates are ignored.",
        payload: '{ "session_id": "ps_90a", "position_sec": 1450, "watched_at": "2026-11-03T20:14:30Z" }',
        response: "204 No Content",
      },
    ],
    dbSchema: [
      {
        table: "titles (PostgreSQL, copied into each API server's memory)",
        primaryKey: "title_id",
        fields: ["name, description, genres", "duration_sec", "series_id, season, episode (null for films)", "published_version (int)", "availability: country, start date, end date"],
        notes: "Small, rarely written and read all the time, so a relational database with cached copies is enough. published_version is the switch: a new encode becomes visible when this number changes, and rolling back means setting it to the old value.",
      },
      {
        table: "renditions (PostgreSQL)",
        primaryKey: "(title_id, version, rendition_id)",
        fields: ["codec (h264 | hevc | aac)", "height, bitrate_kbps, language", "storage_path", "key_id (which DRM key protects it)", "size_bytes, checksum"],
        notes: "A rendition is one encoded version of a title. The manifest is generated from all rows of one (title_id, version), so they sit next to each other. The files themselves are in object storage.",
      },
      {
        table: "encode_tasks (PostgreSQL)",
        primaryKey: "(title_id, version, rendition_id, chunk_no)",
        fields: ["status (WAITING | RUNNING | DONE | FAILED)", "attempts", "lease_until", "output_path", "error"],
        notes: "The key describes the work, so creating a task twice is impossible and a repeated run writes to the same output path. A worker holds a task until lease_until; if it dies, the task becomes available again.",
      },
      {
        table: "watch_positions (Cassandra or DynamoDB)",
        primaryKey: "partition profile_id, sort key title_id",
        fields: ["position_sec", "duration_sec", "watched_at", "completed (bool)", "session_id"],
        notes: "One row per profile and title. 'Where was I in this film?' reads one row, and 'Continue watching' reads one partition and sorts it. A key without title_id could remember only one title per profile. Partitioning by profile spreads the 667,000 writes a second evenly.",
      },
    ],
    architectureDiagram: `flowchart TD
    Studio["Content team"] -->|"master file"| Store[("Object storage: masters and origin")]
    Store --> Pipe["Encoding pipeline"]
    Pipe -->|"encrypted segments"| Store
    Pipe -->|"publish version"| Cat[("Catalogue DB")]
    Player["Player on TV, phone, browser"] -->|"1. press play"| Play["Playback service"]
    Play --> Cat
    Play --> Steer["CDN steering: pick edge servers"]
    Player -->|"2. get keys"| Lic["DRM licence service"]
    Player -->|"3. manifest and segments"| Edge["Edge caches near the viewer"]
    Edge -->|"on a miss"| Mid["Regional caches"]
    Mid -->|"on a miss"| Store
    Player -->|"4. position every 30 s"| Pos["Position service"]
    Pos --> PosDB[("Watch positions")]`,
    deepDiveAndBottlenecks: [
      {
        topic: "Encoding pipeline",
        problem: "One master must become 16 video files (8 qualities in 2 codecs) plus audio and subtitles. Encoding a film from start to finish on one machine takes far too long, and a crash near the end loses all the work.",
        solution: "Split the video into chunks of about 30 seconds at points where a new scene or keyframe starts (a keyframe is a complete picture that needs no earlier frames). One hour gives 120 chunks × 16 versions = 1,920 independent tasks. If a task takes 5 minutes (assumed), that is 160 machine-hours, but only 48 minutes with 200 workers. Tasks can be repeated safely, so cheap interruptible machines work well. Then join the chunks, cut them into 4-second segments, encrypt them and check quality automatically (missing audio, black frames, wrong length). Publish by changing published_version only when every file is in place, so viewers never see a half-finished title.",
        diagram: `flowchart LR
    M["Master file"] --> V["Check the file"]
    V --> S["Split into 30 s chunks"]
    S --> E1["Encode chunk 1, all qualities"]
    S --> E2["Encode chunk 2, all qualities"]
    S --> E3["Encode chunk N, all qualities"]
    E1 --> J["Join, segment, encrypt"]
    E2 --> J
    E3 --> J
    J --> Q{"Quality checks pass?"}
    Q -->|"yes"| P["Publish new version"]
    Q -->|"no"| R["Retry or alert a person"]`,
      },
      {
        topic: "Adaptive bitrate",
        problem: "A phone moves from Wi-Fi to a weak mobile signal. A 4-second segment at 5 Mbit/s is 20 Mbit; on a 4 Mbit/s connection it takes 5 seconds to download, so the buffer (video already downloaded but not yet shown) shrinks by 1 second per segment. A 20-second buffer is empty after about 20 segments and the picture freezes.",
        solution: "Every quality is cut at the same points and each segment begins with a keyframe, so the player can change quality at any segment border. The player decides, because only it knows its download speed and buffer. A simple rule: choose the highest quality below about 80% of the measured speed; when the buffer drops below 10 seconds, go down quickly; go up only when the buffer is healthy, one step at a time, so the picture does not keep changing. Algorithms that look mainly at the buffer (BOLA) or at both signals (MPC) refine this. Begin at a moderate quality for a fast start. HLS and DASH are the two common manifest formats, and with the CMAF file format both can use the same segments.",
      },
      {
        topic: "Placing and filling the caches",
        problem: "Sending 100 Tbit/s from a few central data centres would be slow for distant viewers and would need enormous long-distance capacity. But an edge server with 200 TB holds only about 15% of the catalogue, and each 1% of misses at peak adds another 1 Tbit/s to the layers behind it.",
        solution: "Put caches inside or next to internet providers' networks, with larger regional caches behind them. Because the catalogue is known in advance, copy content before it is needed: each night, when traffic is low, load the titles expected to be popular in that region the next day. Within a site, consistent hashing (a rule that maps each file to a server and moves few files when servers are added) avoids storing everything on every server, and only the most popular titles get extra copies. If many viewers miss on the same segment, one request goes back and the others wait for it. Netflix documents that its own CDN, Open Connect, places servers in provider networks and fills them outside peak hours. A smaller company would rent capacity from one or two commercial CDNs.",
      },
      {
        topic: "Starting playback and DRM",
        problem: "Segments sit on thousands of public caches, so a leaked address must not give away the film. But checking every one of 5M requests a second against a central service would destroy the benefit of the CDN.",
        solution: "Encrypt the segments once during encoding, so every cache holds the same encrypted files. DRM (digital rights management) controls who gets the keys: the playback service checks the membership, the licence service returns keys that only the secure module of that device can read, and the video is decrypted there. Different platforms need different systems: Widevine on Android and Chrome, FairPlay on Apple devices, PlayReady on Windows. With the common encryption standard, one set of files can serve all three on recent devices. Use separate keys for higher qualities, so a less secure device receives only the lower ones. A short-lived signed token in the URL lets an edge check access without a call to us. DRM makes copying harder; it cannot stop someone from filming the screen.",
        diagram: `sequenceDiagram
    participant P as Player
    participant S as Playback service
    participant L as Licence service
    participant E as Edge cache
    P->>S: play title tt_8841
    S->>S: check membership, country, stream limit
    S-->>P: manifest URL, edge list, resume at 1420 s
    par keys
        P->>L: signed request from the DRM module
        L-->>P: keys for this device only
    and video
        P->>E: manifest, then first segments
        E-->>P: encrypted segments
    end
    P->>P: decrypt and show
    loop every 4 seconds of video
        P->>E: next segment, quality chosen by the player
    end`,
      },
      {
        topic: "Saving the watch position",
        problem: "20M players that report every 10 seconds would be 2M writes a second for data that is read only when someone returns. There are conflicts too: the TV is paused at minute 40, the viewer continues on a phone to minute 55, and then the TV reconnects and sends minute 40 again.",
        solution: "Report every 30 seconds and on pause, seek and stop: 667,000 writes a second at peak, with at most about 30 seconds lost. Store watched_at with each position and update only if it is newer than the stored value, so the TV's old report loses. Do not keep the largest position, because people rewind on purpose. Clocks on devices can be wrong, so the server rejects times in the future and corrects for the difference it measured at session start. The player continues normally if this service fails, keeps the last position locally and sends it later. Mark a title as completed when the credits start, so it leaves 'Continue watching'.",
      },
      {
        topic: "A big premiere",
        problem: "A popular series is released at one fixed time. Millions press play within minutes, all for the same few files, which are new. If those files are not at the edge yet, every site asks the origin at once. The licence and playback services see many times their normal 8,300 starts a second.",
        solution: "The video part is the easy half, since many viewers of one file is ideal for caching: load the files on all edge servers days before, encrypted, and make the title visible at release time by its availability date. For the control plane, test at several times the normal peak, start extra servers beforehand because automatic scaling reacts in minutes, and cache the catalogue answers. Prepare a reduced mode: skip recommendations and exact stream counting, and use the last known membership status, so that pressing play still works. If an edge site is full, the steering service sends new sessions to the next one, and players already have a fallback host in their session.",
      },
    ],
    tradeOffs: [
      "Encoding everything in advance vs on demand: we store versions that few people watch, but playback never waits for an encoder. With a catalogue of 50,000 hours that is affordable; a site with user uploads would encode rare videos in fewer qualities.",
      "4-second segments vs longer ones: short segments adapt faster and start sooner, but create more requests and compress slightly worse because each needs its own keyframe.",
      "Own CDN vs commercial CDN: at 100 Tbit/s owning servers can pay off, but it requires agreements with internet providers and a hardware team. Below that, renting is the sensible choice.",
      "The player chooses the quality vs the server: the player reacts to real conditions and the caches stay simple file servers, but improving the logic means updating apps on many kinds of devices.",
      "Position every 30 seconds vs every 10: a third of the writes, in exchange for losing up to 30 seconds after a crash, which viewers hardly notice.",
      "A newer codec next to H.264: HEVC and AV1 need fewer bits for similar quality, which saves delivery cost, but encoding takes longer and old devices still need H.264, so both are stored.",
    ],
    followUpQuestions: [
      {
        question: "How would you add live events?",
        answer: "There is no time to prepare files, so encoders run in real time, usually two in parallel for safety, and segments are published as they are made. Everyone watches the same newest segment, so caches work well only if simultaneous misses are combined into one request. The delay is mostly segment length times the number of buffered segments: three 4-second segments mean at least 12 seconds behind. Shorter segments reduce that but leave less protection against stalls.",
      },
      {
        question: "What happens when an edge server fails in the middle of a film?",
        answer: "The player's request times out, and it asks the next host from its session for the same segment. The 20 or more seconds in the buffer usually hide the switch. The steering service notices missing health reports and stops sending new sessions there. Because segments are identical everywhere, no state has to move.",
      },
      {
        question: "How do you limit an account to a number of simultaneous streams?",
        answer: "Keep a set of active sessions per account in Redis, each with an expiry of about 90 seconds that the 30-second position updates renew. Starting a stream adds a session only if the set has room, in one atomic script. A closed laptop frees its place after 90 seconds. If Redis fails, allow playback: a few extra streams cost less than blocking paying customers.",
      },
      {
        question: "Which numbers would you watch in production?",
        answer: "Start with what viewers feel, measured in the player: time to first picture, rebuffer ratio, failed starts and average quality, split by country, provider, device and app version. Then the share of bytes served at the edge, licence errors, and the age of the oldest encoding task. A rise in stalls for one internet provider points to a network problem, and a rise for one app version points to a bug.",
      },
      {
        question: "Why not use the same quality steps for every title?",
        answer: "A cartoon with flat areas looks perfect at a bitrate where a fast sports scene falls apart. Testing each title (or each scene) and choosing its bitrates by measured picture quality saves bandwidth without visible loss. Netflix has published this idea as per-title encoding. The cost is extra trial encodes, which pay off for titles that many people watch.",
      },
    ],
  },
};
