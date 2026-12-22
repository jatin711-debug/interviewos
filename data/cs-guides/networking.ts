import type { CSModule } from "./types";

const py = (strings: TemplateStringsArray, ...values: unknown[]) => String.raw(strings, ...values).replace(/^\n/, "");

export const NETWORKING_GUIDES: CSModule[] = [
  {
    id: "tcp-udp",
    title: "TCP and UDP",
    category: "Networking",
    summary: "The two common ways to send data between computers: TCP, which repairs loss and keeps bytes in order, and UDP, which sends separate messages and promises nothing.",
    guide: {
      level: "Beginner",
      analogy: "TCP is like posting a long book one numbered page at a time to a friend who confirms what has arrived. Missing pages are posted again, and your friend reads them in order. UDP is like posting separate postcards. Each stands alone, some may get lost, and nobody tells you.",
      explain: [
        "Data crosses a network in small pieces called **packets**. The internet's basic layer, **IP**, tries to deliver each packet to an address, but gives no guarantees. A packet can be lost, delayed, repeated, or arrive after one that was sent later. TCP and UDP sit on top of IP. Both add a **port**, a number that says which program on the machine the data is for.",
        "**UDP** (User Datagram Protocol) adds little more than ports and a checksum, which detects damaged data. Each message, called a **datagram**, is sent on its own with no setup. If one is lost, the application has to notice and decide what to do.",
        "**TCP** (Transmission Control Protocol) gives the application a **reliable, ordered stream of bytes**. It starts with a **three-way handshake**: the client sends `SYN`, the server replies `SYN-ACK`, and the client sends `ACK`. That takes one **round trip**, the time for a message to go there and back, before the client can normally send any data.",
        "TCP numbers every byte it sends. The receiver returns an **acknowledgement** (ACK) saying which byte it expects next. If data is not acknowledged in time, or if repeated ACKs show a gap, the sender **retransmits** it. The receiver holds early data back until the gap is filled. This keeps the order right, but one lost packet delays everything behind it, which is called **head-of-line blocking**.",
        "TCP also limits its own speed in two ways. **Flow control** protects the receiver, which says how much buffer space it has left. **Congestion control** protects the network. The sender keeps a **congestion window**, a limit on how much data may be unacknowledged. It starts small and grows quickly (**slow start**), then grows more carefully, and shrinks when packets are lost.",
        "Choose TCP when every byte matters, as with web pages, databases and file transfers. Choose UDP when old data is useless or when you want to build your own rules, as with live voice, games and DNS lookups. **QUIC**, the protocol under HTTP/3, runs on UDP and adds its own reliability and encryption.",
      ],
      example: {
        title: "Putting segments back in order, and finding a safe speed",
        language: "python",
        code: py`
def tcp_receive(arrivals):
    """Hand data to the app in order, whatever order it arrives in."""
    expected, held, app = 1, set(), []
    for number in arrivals:
        if number >= expected:               # older numbers are duplicates: ignore them
            held.add(number)
        while expected in held:              # release everything that is now in order
            held.remove(expected)
            app.append(expected)
            expected += 1
        print(f"  got {number}  app has {app}  held {sorted(held)}  ACK: want {expected}")

# Segment 2 is lost on the way. TCP's sender sends it again; UDP's does not.
print("UDP app receives", [1, 3, 4, 3])      # a gap, and 3 arrived twice
print("TCP receiver:")
tcp_receive([1, 3, 4, 3, 2])

def congestion_window(round_trips, loss_in):
    """How many segments may be in flight in each round trip."""
    window, threshold, history = 1, 16, []
    for trip in range(1, round_trips + 1):
        history.append(window)
        if trip == loss_in:
            threshold = max(window // 2, 2)  # loss: the network is full, so halve
            window = threshold
        elif window < threshold:
            window = min(window * 2, threshold)   # slow start: double
        else:
            window += 1                      # then feel for more room slowly
    return history

print("window per round trip:", congestion_window(round_trips=10, loss_in=7))
`,
        output: `UDP app receives [1, 3, 4, 3]
TCP receiver:
  got 1  app has [1]  held []  ACK: want 2
  got 3  app has [1]  held [3]  ACK: want 2
  got 4  app has [1]  held [3, 4]  ACK: want 2
  got 3  app has [1]  held [3, 4]  ACK: want 2
  got 2  app has [1, 2, 3, 4]  held []  ACK: want 5
window per round trip: [1, 2, 4, 8, 16, 17, 18, 9, 10, 11]`,
        notes: [
          "The UDP application sees exactly what arrived: segment 2 is missing and segment 3 appears twice. Handling that is the application's job.",
          "TCP holds 3 and 4 back and keeps saying it wants 2. Those repeated ACKs tell the sender that something is missing.",
          "When 2 finally arrives, the application receives 2, 3 and 4 together. Nothing is lost or repeated, but 3 and 4 had to wait.",
          "The window doubles up to 16, then grows by one. After the loss at 18 it is halved to 9 and climbs again. This is the classic scheme, simplified: real TCP counts bytes, starts with more than one segment, and Linux uses a different growth curve, CUBIC, by default.",
        ],
      },
      mistakes: [
        "Expecting one `send` to match one `recv`. TCP is a stream with no message borders, so two sends can arrive together or one can arrive in parts. Add a length or a separator to each message.",
        "Thinking a successful `send` means the other program handled the data. It only means your own OS accepted it. If you need to know, have the other side reply.",
        "Saying UDP is always faster. It skips the handshake and never waits for a gap, but it won't raise your bandwidth, and a sender with no congestion control can flood the network.",
      ],
      takeaways: [
        "IP may lose, repeat or reorder packets.",
        "TCP gives an ordered, reliable byte stream, at the price of a handshake and waiting for gaps.",
        "UDP sends independent messages and leaves the rest to you.",
        "Flow control protects the receiver; congestion control protects the network.",
      ],
    },
    keyConcepts: [
      { term: "Three-way handshake", definition: "`SYN`, `SYN-ACK`, `ACK`: both sides agree on starting sequence numbers.", interviewSignificance: "Costs one round trip per new connection, which is why connection pools and keep-alive matter." },
      { term: "Sequence and ACK numbers", definition: "Sequence numbers label bytes. An ACK names the next byte the receiver expects.", interviewSignificance: "Together they explain ordering, duplicate removal and retransmission in one idea." },
      { term: "TIME_WAIT", definition: "The side that closes a TCP connection first keeps its record for a while, so late packets can't confuse a new connection.", interviewSignificance: "Many short outgoing connections can use up local ports. Reusing connections is the fix." },
      { term: "Round-trip time (RTT)", definition: "The time for a message to reach the other side and a reply to return.", interviewSignificance: "Distance sets a lower limit, so on far-away connections, cutting round trips helps more than adding bandwidth." },
    ],
    mermaidDiagram: `sequenceDiagram
    participant C as Client
    participant S as Server
    C->>S: SYN
    S->>C: SYN-ACK
    C->>S: ACK and first data
    C-xS: Data 2 (lost)
    C->>S: Data 3
    S->>C: ACK, still want 2
    C->>S: Data 2 again
    S->>C: ACK, want 4`,
    interviewQuestions: [
      {
        question: "When would you choose UDP over TCP?",
        answer: "I choose UDP when late data is worthless, or when a full connection costs too much for a tiny exchange. In a voice call, a packet from half a second ago is no use, and with TCP one lost packet would hold back all the newer audio. With UDP I skip the gap and play on. A DNS lookup is one small question and one small answer, so a handshake first would add a round trip. The trade-off is that I give up ordering, retransmission and congestion control, and have to build whatever I still need. For most application traffic I would stay with TCP, or use QUIC, which already solves those problems on top of UDP.",
      },
      {
        question: "What is the difference between flow control and congestion control?",
        answer: "Both limit how much unacknowledged data a TCP sender may have in flight, but they protect different things. Flow control protects the receiver. Each ACK carries a receive window that says how much buffer space is left, so a fast server can't overwhelm a slow phone. Congestion control protects the network between them, which can't report its own capacity. The sender guesses it: start small, double each round trip, then grow slowly, and back off on loss. The sender uses the smaller of the two limits. The trade-off in congestion control is caution against speed. Starting small is fair to others, but it means short transfers on new connections never reach full speed, which is another reason to reuse connections.",
      },
    ],
  },
  {
    id: "dns-request-lifecycle",
    title: "What happens when you open a URL",
    category: "Networking",
    summary: "The steps from pressing Enter to seeing a page: finding the server's address with DNS, connecting, asking for the page and drawing it.",
    guide: {
      level: "Beginner",
      analogy: "To visit a shop you only know by name, you first look up its address. A directory for the whole country sends you to the regional directory, which sends you to the town's own list, which has the address. You write it down, so next time you can go straight there. If the shop moves, your note is wrong until you look it up again.",
      explain: [
        "A **URL** such as `https://www.example.com/cart?id=7` has parts. `https` is the **scheme**, which says how to talk. `www.example.com` is the **host**, which says who to talk to. `/cart` is the **path**, and `id=7` is the **query**. The browser splits these first, and checks whether it already has a fresh copy of the page in its own cache.",
        "Networks route traffic by **IP address**, not by name. **DNS** (the Domain Name System) turns the name into an address. The browser and the operating system check their own caches first. If neither knows, they ask a **resolver**, a server usually run by your internet provider, your company or a public service.",
        "If the resolver doesn't know either, it walks down a tree. A **root server** says who runs `com`. The `com` servers say who runs `example.com`. That domain's own **authoritative server** gives the final answer. An **A record** holds an IPv4 address, an **AAAA record** an IPv6 address, and a **CNAME** points one name at another name.",
        "Each answer comes with a **TTL** (time to live): the number of seconds it may be reused. Caching makes most lookups quick and keeps load off the servers higher up. The cost is that after a change, some users keep going to the old address until their copy expires.",
        "Now the browser connects. For HTTPS over HTTP/1.1 or HTTP/2 it opens a **TCP** connection, then runs a **TLS** handshake that checks the server's certificate and sets up encryption. HTTP/3 combines both steps using QUIC. Then the browser sends an **HTTP request**: a method such as `GET`, the path, and **headers** such as cookies.",
        "The address often belongs to a **CDN** (a network of caches close to users) or a **load balancer** (a server that spreads requests over many others). If the CDN has no copy, the request goes on to an application server, which may read a cache or a database. The browser reads the HTML that comes back, fetches the CSS, JavaScript and images it mentions, and draws the page. Those files may need lookups and connections of their own.",
      ],
      example: {
        title: "A DNS resolver with a cache",
        language: "python",
        code: py`
# What each server knows. "NS" means "ask that server"; "A" is a final address.
# The last number is the TTL: how many seconds the answer may be reused.
SERVERS = {
    "root": {"com": ("NS", "com-server", 172800)},
    "com-server": {"example.com": ("NS", "example-server", 3600)},
    "example-server": {
        "www.example.com": ("A", "192.0.2.10", 300),
        "api.example.com": ("A", "192.0.2.20", 60),
    },
}

class Resolver:
    def __init__(self):
        self.cache = {}                          # name -> (kind, value, expires at)

    def best_known(self, name, now):
        """Most specific fresh record: www.example.com, then example.com, then com."""
        while name:
            kind, value, expires = self.cache.get(name, (None, None, 0))
            if expires > now:
                return kind, value
            name = name.partition(".")[2]        # drop the leftmost label
        return "NS", "root"                      # know nothing: start at the top

    def lookup(self, name, now):
        asked = []
        while True:
            kind, value = self.best_known(name, now)
            if kind == "A":
                return value, asked
            asked.append(value)                  # one network round trip per server
            for known, (kind, target, ttl) in SERVERS[value].items():
                if name == known or name.endswith("." + known):
                    self.cache[known] = (kind, target, now + ttl)

resolver = Resolver()

def show(now, name):
    address, asked = resolver.lookup(name, now)
    print(f"t={now:<4} {name} -> {address}  asked: {', '.join(asked) or 'nobody (cached)'}")

show(0, "www.example.com")
show(10, "www.example.com")
show(20, "api.example.com")
print("The owner moves www to a new address.")
SERVERS["example-server"]["www.example.com"] = ("A", "192.0.2.99", 300)
show(200, "www.example.com")
show(301, "www.example.com")
`,
        output: `t=0    www.example.com -> 192.0.2.10  asked: root, com-server, example-server
t=10   www.example.com -> 192.0.2.10  asked: nobody (cached)
t=20   api.example.com -> 192.0.2.20  asked: example-server
The owner moves www to a new address.
t=200  www.example.com -> 192.0.2.10  asked: nobody (cached)
t=301  www.example.com -> 192.0.2.99  asked: example-server`,
        notes: [
          "The first lookup asks three servers, from the root down. The second, ten seconds later, asks nobody.",
          "`api.example.com` is new, but the resolver still remembers who runs `example.com`. It needs one question instead of three.",
          "At `t=200` the old address is still returned, although the owner has changed it. The cached copy is good until `t=300`.",
          "At `t=301` that copy has expired, so the resolver asks again and gets the new address. The answers for `com` and `example.com` have longer TTLs and are still in use.",
        ],
      },
      mistakes: [
        "Describing DNS changes as \"spreading\" across the internet. Nothing is pushed out. Old copies expire one by one. Before a planned move, lower the TTL at least one old TTL in advance, and keep the old server running for a while.",
        "Reciting steps without saying which are usually skipped. Caches and open connections mean a second request often needs no DNS, TCP or TLS setup at all.",
        "Using DNS as an instant failover switch. Some clients keep an address longer than the TTL says. A load balancer with health checks reacts faster.",
      ],
      takeaways: [
        "The order is: URL, DNS, connection, TLS, HTTP request, server, response, drawing the page.",
        "DNS walks from the root to `com` to the domain's own server, and caches each answer for its TTL.",
        "A longer TTL means fewer lookups but slower changes.",
        "Most steps can be skipped by a cache or an open connection.",
      ],
    },
    keyConcepts: [
      { term: "Recursive resolver", definition: "The server that does the whole walk for you and caches the results.", interviewSignificance: "Different from an authoritative server, which only answers for its own domains." },
      { term: "TTL", definition: "How many seconds a DNS answer may be reused.", interviewSignificance: "Name the trade: a short TTL allows quick changes, a long one saves lookups and survives short DNS outages." },
      { term: "CDN", definition: "Caches placed close to users that answer for your servers.", interviewSignificance: "Cuts distance as well as load, so even content that can't be cached may gain from a nearer connection setup." },
      { term: "Keep-alive", definition: "Leaving a connection open for later requests.", interviewSignificance: "Saves the TCP and TLS round trips on every request after the first." },
    ],
    mermaidDiagram: `sequenceDiagram
    participant B as Browser
    participant R as DNS resolver
    participant D as DNS servers
    participant W as Web server
    B->>R: Address of www.example.com?
    R->>D: Ask root, then com, then example.com
    D->>R: 192.0.2.10, keep for 300 s
    R->>B: 192.0.2.10
    B->>W: TCP and TLS handshakes
    B->>W: GET /cart
    W->>B: 200 OK and HTML
    B->>W: CSS, JavaScript, images`,
    interviewQuestions: [
      {
        question: "What happens when you type a URL and press Enter?",
        answer: "The browser splits the URL and checks its cache. If it needs the network, it finds the host's IP address: browser cache, OS cache, then a resolver, which may ask the root, the `com` servers and the domain's own server. Next it opens a TCP connection and does a TLS handshake, or does both at once with QUIC. It sends a GET request. That may be answered by a CDN, or pass through a load balancer to an application server and its database. The browser parses the HTML, fetches CSS, scripts and images, and draws the page. The main trade-off along the way is caching: every layer can save round trips, but each cached copy can also be out of date.",
      },
      {
        question: "Some users see your site as down while others are fine. How do you investigate?",
        answer: "I would find out what the affected users share: a region, an internet provider or a browser. Then I'd follow the request path. For DNS, I query several resolvers and compare the answers with the authoritative server; after a recent change, some may still hold the old address. If DNS agrees, I check whether the connection opens, then whether TLS succeeds, because an expired or incomplete certificate can fail on some clients only. Then I look at the load balancer, where one unhealthy server would fail only a share of requests. If a DNS change caused it, the quick remedy is to bring the old address back rather than wait for the TTL. A low TTL shortens such problems, at the cost of more lookups.",
      },
    ],
  },
  {
    id: "http-tls",
    title: "HTTP versions and the TLS handshake",
    category: "Networking",
    summary: "How HTTP/1.1, HTTP/2 and HTTP/3 carry many requests over a connection, and how TLS 1.3 checks who the server is and encrypts the traffic.",
    guide: {
      level: "Intermediate",
      analogy: "HTTP/1.1 is a one-lane road: a slow truck holds up every car behind it. HTTP/2 cuts each load into small boxes and mixes them on one conveyor belt, but if one box falls off, the whole belt stops until it is replaced. HTTP/3 gives each load its own belt.",
      explain: [
        "**HTTP** is the set of rules for web requests. A client sends a **method** (`GET`, `POST`), a path and **headers** (named extra information). The server returns a **status code** such as `200` or `404`, headers and usually a body. These meanings are the same in every version. The versions differ in how the messages travel.",
        "**HTTP/1.1** sends messages as text over TCP. In practice a connection carries one request at a time, so the next one waits for the previous response. Browsers work around this by opening several connections to the same host, commonly six.",
        "**HTTP/2** cuts messages into small binary **frames** and gives each request a **stream** number. Frames from many streams can be mixed on one TCP connection, which is called **multiplexing**. It also compresses headers. One weakness remains: TCP delivers bytes strictly in order, so a single lost packet holds back every stream until it is resent.",
        "**HTTP/3** runs over **QUIC**, which uses UDP and handles loss itself. QUIC keeps order separately within each stream, so a loss in one does not block the others. It also does its connection setup and its encryption setup together, and a connection can survive a change of network, such as from Wi-Fi to mobile.",
        "**TLS** is the \"S\" in HTTPS. It provides **encryption** (others can't read the data), **integrity** (changes are detected) and **authentication** (you are talking to the real server). A **certificate** is a file in which a trusted **certificate authority** confirms that a public key belongs to a host name. The server proves it holds the matching private key by signing the handshake.",
        "In a **TLS 1.3** handshake the client sends its supported ciphers and a **key share**, which is a temporary public value. The server replies with its own key share, its certificate and a signature. Each side combines its own secret with the other's public value and gets the same shared key, which never crosses the network. This is a **Diffie-Hellman** key exchange. It takes one round trip, and TLS 1.2 normally took two. QUIC uses the same TLS 1.3 handshake inside its own setup.",
      ],
      example: {
        title: "One lost packet under three HTTP versions",
        language: "python",
        code: py`
RESEND_DELAY = 10    # ms until a lost packet has been noticed and sent again

def finish_times(packets, lost, one_order_for_all):
    """Each letter is a packet of response A, B or C. One packet is sent per ms."""
    ready, finished = {}, {}
    for sent, name in enumerate(packets, start=1):
        arrived = sent + (RESEND_DELAY if sent == lost else 0)
        # TCP keeps one order for the whole connection, QUIC one order per stream.
        order = "connection" if one_order_for_all else name
        # A packet is usable only after everything before it in the same order.
        ready[order] = max(arrived, ready.get(order, 0))
        finished[name] = ready[order]
    return finished

ONE_BY_ONE = "AAAAAABC"      # the big response A first, then the small B and C
MIXED = "ABCAAAAA"           # frames of all three share the connection

versions = [
    ("HTTP/1.1", ONE_BY_ONE, True),
    ("HTTP/2  ", MIXED, True),
    ("HTTP/3  ", MIXED, False),
]
for lost, label in [(None, "no loss"), (1, "first packet (part of A) lost")]:
    print(label)
    for version, packets, one_order in versions:
        times = finish_times(packets, lost, one_order)
        print(f"  {version}", "  ".join(f"{name}: {times[name]:>2} ms" for name in "ABC"))

print("round trips before the first HTTP request can be sent, new connection")
TCP, TLS_1_2, TLS_1_3, QUIC_WITH_TLS = 1, 2, 1, 1
print("  TCP + TLS 1.2:", TCP + TLS_1_2)
print("  TCP + TLS 1.3:", TCP + TLS_1_3)
print("  QUIC (HTTP/3):", QUIC_WITH_TLS)
`,
        output: `no loss
  HTTP/1.1 A:  6 ms  B:  7 ms  C:  8 ms
  HTTP/2   A:  8 ms  B:  2 ms  C:  3 ms
  HTTP/3   A:  8 ms  B:  2 ms  C:  3 ms
first packet (part of A) lost
  HTTP/1.1 A: 11 ms  B: 11 ms  C: 11 ms
  HTTP/2   A: 11 ms  B: 11 ms  C: 11 ms
  HTTP/3   A: 11 ms  B:  2 ms  C:  3 ms
round trips before the first HTTP request can be sent, new connection
  TCP + TLS 1.2: 3
  TCP + TLS 1.3: 2
  QUIC (HTTP/3): 1`,
        notes: [
          "With no loss, HTTP/1.1 finishes the small responses B and C last, at 7 and 8 ms, because they queue behind A. HTTP/2 and HTTP/3 finish them at 2 and 3 ms.",
          "When a packet of A is lost, HTTP/2 finishes B at 11 ms too. B's packet arrived on time, but TCP won't hand it over until the gap before it is filled.",
          "HTTP/3 still finishes B at 2 ms and C at 3 ms. Only A, the response that lost a packet, waits.",
          "The last lines count setup round trips on a brand-new connection. The model is simplified: it uses one connection for HTTP/1.1 and ignores congestion control.",
        ],
      },
      mistakes: [
        "Saying HTTP/2 removed head-of-line blocking. It removed it between HTTP messages, but not inside TCP. HTTP/3 removes it between streams.",
        "Thinking the certificate's key encrypts the traffic. In TLS 1.3 that key only signs the handshake. The data is encrypted with a fresh symmetric key, which is much faster to use.",
        "Assuming HTTPS hides everything or makes a site honest. The IP address stays visible, and usually the host name too. A certificate shows who controls a name, not whether they can be trusted.",
        "Turning off certificate checks to make an error go away. Encryption without authentication may just be a safe line to an attacker. Install the right CA certificate instead.",
      ],
      takeaways: [
        "HTTP/1.1 queues, HTTP/2 mixes streams over one TCP connection, HTTP/3 mixes them over QUIC.",
        "One lost TCP packet delays every HTTP/2 stream on that connection.",
        "TLS gives encryption, integrity and authentication.",
        "TLS 1.3 needs one round trip and always uses temporary keys for full handshakes with certificates.",
      ],
    },
    keyConcepts: [
      { term: "Forward secrecy", definition: "Each connection uses temporary keys, so stealing the server's private key later doesn't decrypt recorded traffic.", interviewSignificance: "Certificate-based TLS 1.3 handshakes always have it. In TLS 1.2 it depended on the chosen cipher suite." },
      { term: "0-RTT", definition: "A returning client can send data in its first TLS 1.3 message, using a key saved from last time.", interviewSignificance: "An attacker can replay that data, so allow it only for requests that are safe to repeat, such as a simple GET." },
      { term: "Idempotent method", definition: "A request that has the same effect on the server once or many times. `GET`, `PUT` and `DELETE` are defined this way; `POST` is not.", interviewSignificance: "Decides whether a client may safely retry after a timeout." },
    ],
    mermaidDiagram: `sequenceDiagram
    participant C as Client
    participant S as Server
    C->>S: ClientHello, ciphers, key share
    S->>C: ServerHello, key share
    Note over C,S: Both compute the same shared key
    S->>C: Encrypted: certificate, signature, Finished
    Note over C: Check certificate and signature
    C->>S: Encrypted: Finished
    C->>S: Encrypted: HTTP request`,
    interviewQuestions: [
      {
        question: "Walk me through the TLS 1.3 handshake.",
        answer: "The client sends a ClientHello with the ciphers it supports and a temporary Diffie-Hellman public value. The server picks a cipher and replies with its own public value. Now both sides can compute the same shared secret, so the rest of the handshake is encrypted. The server sends its certificate, a signature over the handshake made with its private key, and a Finished message. The client checks that the certificate chains to a trusted authority, matches the host name and hasn't expired, and verifies the signature. Then it sends its own Finished message and the first request, after one round trip. Resuming a session can send data in zero round trips, but that data can be replayed, so I'd allow it only for requests that are safe to repeat.",
      },
      {
        question: "Is it worth moving a service from HTTP/2 to HTTP/3?",
        answer: "It depends on the network between the clients and the service. HTTP/3 helps most on mobile or long-distance connections, where packets get lost and round trips are slow. It saves a round trip at setup, keeps one loss from stalling every stream, and can survive a switch from Wi-Fi to mobile. Inside a data centre there is little loss and connections stay open for a long time, so the gain is usually small. The costs are more CPU work per byte in many setups, networks that block UDP so a TCP fallback is still needed, and less mature tooling. I would turn it on at the CDN for public traffic, compare slow-user latency before and after, and leave internal calls on HTTP/2.",
      },
    ],
  },
];
