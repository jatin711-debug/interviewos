import type { CSModule } from "./types";

const py = (strings: TemplateStringsArray, ...values: unknown[]) => String.raw(strings, ...values).replace(/^\n/, "");

export const CLOUD_AI_GUIDES: CSModule[] = [
  {
    id: "web-security-auth",
    title: "Web security and login: sessions, tokens and common attacks",
    category: "Security & cloud",
    summary: "How a website knows who you are on every request, how it should store passwords, and how to stop SQL injection, XSS and CSRF.",
    guide: {
      level: "Intermediate",
      analogy: "At a festival you show your ID once and get something for the day. A numbered ticket means the staff look your number up in their book, and can cross it out. A sealed wristband printed with your access can be checked at any gate without the book, but it stays valid until the date on it. Those are sessions and signed tokens.",
      explain: [
        "**Authentication** asks who you are. **Authorization** asks what you may do. Both must be checked on the server for every request, because anybody can send any request they like. Hiding a button in the browser protects nothing.",
        "Never store passwords as plain text. Store a **password hash**: the result of a one-way function that is deliberately slow, such as Argon2id, scrypt or bcrypt. Each password also gets its own **salt**, a random value mixed in, so equal passwords give different hashes and an attacker can't use one prepared table for everyone. Fast hashes such as SHA-256 are wrong for this, because they let an attacker try guesses too quickly.",
        "HTTP requests don't remember each other, so after login the server gives the browser some proof. With a **session**, that is a long random id in a **cookie** (a small value the browser sends back automatically), and the server looks the id up. With a **JWT** (JSON Web Token), the proof holds the facts itself, such as user id and expiry, plus a **signature** that shows nobody changed it. Sessions are easy to cancel. JWTs need no lookup, but normally stay valid until they expire.",
        "**OAuth 2.0** lets an app use your data on another service without seeing your password. You log in at that service and agree to certain permissions. The app receives a one-time code and exchanges it for an **access token**. OAuth is about permission. **OpenID Connect** adds a standard way to learn who the user is, which is what \"Sign in with ...\" buttons use.",
        "**SQL injection** happens when user text is pasted into a query and read as SQL. The fix is a **parameterized query**, which sends the text separately as plain data. **XSS** (cross-site scripting) is the same mistake in HTML: user text runs as JavaScript in other people's browsers. The fix is to **escape** text when you put it into a page. Most template engines and React do this by default.",
        "**CSRF** (cross-site request forgery) uses the fact that browsers attach cookies automatically. A bad site makes your browser send a request, and your bank sees a logged-in user. Defences are a secret **CSRF token** in each form, and the cookie setting `SameSite`, which limits sending cookies on requests that come from other sites.",
      ],
      example: {
        title: "Injection, escaping and a signed token",
        language: "python",
        code: py`
import base64, hashlib, hmac, html, json, sqlite3

# 1. SQL injection: the attacker types text that changes the query.
db = sqlite3.connect(":memory:")
db.execute("CREATE TABLE users (name TEXT)")
db.executemany("INSERT INTO users VALUES (?)", [("ana",), ("bo",)])
typed = "nobody' OR '1'='1"
unsafe = "SELECT name FROM users WHERE name = '" + typed + "'"
print("query becomes:", unsafe)
print("pasted in:    ", db.execute(unsafe).fetchall())
print("as parameter: ", db.execute("SELECT name FROM users WHERE name = ?", (typed,)).fetchall())

# 2. XSS: escape user text before putting it into a page.
print("escaped:", html.escape("<script>steal()</script>"))

# 3. A signed token, the idea behind a JWT (use a tested library in real code).
SECRET = b"demo only: load real keys from a secret store"

def encode(claims):
    return base64.urlsafe_b64encode(json.dumps(claims).encode()).decode()

def signature(body):
    return hmac.new(SECRET, body.encode(), hashlib.sha256).hexdigest()

def check(token, now):
    body, _, given = token.partition(".")
    if not hmac.compare_digest(given, signature(body)):   # check this before reading the body
        return "rejected, bad signature"
    claims = json.loads(base64.urlsafe_b64decode(body))
    if now >= claims["expires"]:
        return "rejected, expired"
    return f"accepted, {claims['user']} is a {claims['role']}"

body = encode({"user": "bo", "role": "member", "expires": 900})
token = body + "." + signature(body)
print("anyone can read it:", base64.urlsafe_b64decode(body).decode())
print("at 100 s:", check(token, now=100))
print("at 901 s:", check(token, now=901))
forged = encode({"user": "bo", "role": "admin", "expires": 900}) + "." + signature(body)
print("role changed:", check(forged, now=100))
`,
        output: `query becomes: SELECT name FROM users WHERE name = 'nobody' OR '1'='1'
pasted in:     [('ana',), ('bo',)]
as parameter:  []
escaped: &lt;script&gt;steal()&lt;/script&gt;
anyone can read it: {"user": "bo", "role": "member", "expires": 900}
at 100 s: accepted, bo is a member
at 901 s: rejected, expired
role changed: rejected, bad signature`,
        notes: [
          "Pasting the text in adds `OR '1'='1'`, which is true for every row, so the query returns all users. As a parameter, the same text is just an odd name that matches nobody.",
          "`html.escape` turns `<` and `>` into harmless codes, so the browser shows the text and doesn't run it.",
          "The token's contents can be decoded without the key. Signed does not mean secret, so never put private data in it.",
          "The forged token claims the role `admin` but carries the old signature. Without the secret, the attacker can't make a matching one.",
          "The expired token is refused, but until 900 s it would be accepted even if the user had logged out. That is the main weakness of tokens.",
        ],
      },
      mistakes: [
        "Checking only that somebody is logged in. `GET /orders/42` must also check that order 42 belongs to this user. Forgetting it is one of the most common security holes.",
        "Keeping a login token in `localStorage`. Any script on the page can read it, so one XSS bug leaks it. A cookie marked `HttpOnly`, `Secure` and `SameSite` can't be read by scripts, but then you must think about CSRF.",
        "Trying to block injection by removing \"bad\" characters. There is always one you missed. Use parameters for SQL and escaping for HTML.",
      ],
      takeaways: [
        "Check identity and permission on the server, on every request.",
        "Hash passwords with a slow, salted function made for passwords.",
        "Sessions are easy to cancel; JWTs avoid a lookup but last until they expire.",
        "Injection and XSS have the same cause: data treated as code.",
      ],
    },
    keyConcepts: [
      { term: "Salt", definition: "A random value stored beside each password hash and mixed into it.", interviewSignificance: "Stops one guess being tested against every user at once. It does not need to be secret." },
      { term: "Refresh token", definition: "A longer-lived token used only to get new short-lived access tokens.", interviewSignificance: "The usual answer to \"how do you log out a JWT user\": keep access tokens short and cancel the refresh token." },
      { term: "PKCE", definition: "An OAuth step in which the app proves that it is the one that started the login, so a stolen code is useless.", interviewSignificance: "Recommended for OAuth logins, and essential for mobile and browser apps that can't keep a secret." },
      { term: "Content Security Policy", definition: "A response header that tells the browser which scripts may run.", interviewSignificance: "A second layer behind escaping, not a replacement for it." },
    ],
    mermaidDiagram: `sequenceDiagram
    participant U as User's browser
    participant A as App
    participant P as Login provider
    U->>A: Click "Sign in"
    A->>U: Redirect to provider
    U->>P: Log in and agree
    P->>U: Redirect back with one-time code
    U->>A: Code
    A->>P: Exchange code for tokens
    P->>A: Access token and ID token
    A->>U: Session cookie`,
    interviewQuestions: [
      {
        question: "Would you use server-side sessions or JWTs for a web application?",
        answer: "For a normal website with one backend I'd use sessions: a random id in an `HttpOnly`, `Secure` cookie, with the session stored in something like Redis. Logging out or banning a user takes effect at once, because I delete the record. The cost is one lookup per request, which is small. JWTs make sense when several services must check identity without calling a central store. The trade-off is cancelling: a stolen JWT works until it expires. So I'd keep access tokens short, perhaps 5 to 15 minutes, and use a refresh token that I can cancel. A JWT deny-list also works, but then every request needs a lookup again, and most of the advantage is gone.",
      },
      {
        question: "How would you store user passwords?",
        answer: "I'd store only a salted hash from a function designed for passwords, such as Argon2id, or bcrypt where that is what the platform supports. The library creates a random salt per user and saves it, along with the cost settings, inside the hash string. The cost setting is the trade-off. Slower hashing makes stolen hashes harder to crack, but every login also takes more CPU or memory, so I'd tune it on our own hardware to a fraction of a second and limit login attempts. When settings improve, I rehash at the user's next successful login. I'd also offer multi-factor login, or passkeys, since no hash helps when a user types their password into a fake site.",
      },
    ],
  },
  {
    id: "containers-kubernetes",
    title: "Containers and Kubernetes",
    category: "Security & cloud",
    summary: "What a container really is, and how Kubernetes keeps the right number of them running, sends them traffic and adds more under load.",
    guide: {
      level: "Intermediate",
      analogy: "A thermostat doesn't follow a list of steps. You set 21 degrees, and it keeps comparing the room with that number and correcting the difference. Kubernetes works the same way. You say \"three copies of this program\", and it keeps comparing and fixing, whatever goes wrong in between.",
      explain: [
        "A **container** is a normal process (or a few) that the operating system keeps apart from the others. It is not a small virtual machine: containers on one host share the host's **kernel**, the core of the operating system. That is why they start quickly and use little extra memory. It also means the wall between them is thinner than between virtual machines.",
        "On Linux, two kernel features do most of the work. **Namespaces** limit what a process can see: its own process list, network interfaces, host name and file system. **Cgroups** (control groups) limit what it can use, such as CPU time and memory. A process that goes over its CPU limit is slowed down. One that goes over its memory limit is usually killed, shown as `OOMKilled`.",
        "An **image** is the packaged file system a container starts from: your program, its libraries and settings. It is built in read-only **layers**, and images that share a layer store and download it once. A running container adds a thin writable layer on top, which disappears when the container is removed. Data you want to keep belongs in a **volume** or a database.",
        "**Kubernetes** runs containers across many machines, called **nodes**. Its smallest unit is a **Pod**: one or more containers that share a network address. You rarely create Pods yourself. A **Deployment** says which image to run and how many copies, and replaces old Pods step by step when you change the image. Pods come and go and their addresses change, so a **Service** gives a group of them one stable name and address.",
        "Kubernetes is built from **control loops**. You store the **desired state**, and controllers keep comparing it with what is running and fix the difference. **Probes** tell it how a container is doing. A failed **liveness probe** restarts the container. A failed **readiness probe** only stops the Service from sending it traffic. A **startup probe** gives slow starters time before the other two begin.",
        "The **Horizontal Pod Autoscaler** (HPA) changes the number of copies to match load. Its basic rule is: wanted copies = current copies × current metric / target metric, rounded up. For CPU, the metric is measured as a share of the CPU that each Pod **requests**, so the requests must be set and realistic.",
      ],
      example: {
        title: "A control loop that repairs and scales",
        language: "python",
        code: py`
import math

class Cluster:
    """One Deployment, its Pods, and the Service in front of them."""
    def __init__(self, wanted):
        self.wanted = wanted
        self.pods = {}                       # name -> "starting" or "ready"
        self.created = 0

    def reconcile(self):
        """Compare what we want with what exists, and fix the difference."""
        while len(self.pods) < self.wanted:
            self.created += 1
            self.pods[f"web-{self.created}"] = "starting"
        while len(self.pods) > self.wanted:
            self.pods.popitem()

    def probes_pass(self):
        self.pods = {name: "ready" for name in self.pods}

    def show(self, event):
        # A Service sends traffic only to Pods whose readiness probe passes.
        targets = [name for name, state in self.pods.items() if state == "ready"]
        print(f"{event:<26} pods={len(self.pods)}  traffic goes to: {', '.join(targets) or 'nobody'}")

def autoscale(current, cpu_percent, target_percent):
    return math.ceil(current * cpu_percent / target_percent)

cluster = Cluster(wanted=3)
cluster.reconcile()
cluster.show("Deployment created")
cluster.probes_pass()
cluster.show("readiness probes pass")

del cluster.pods["web-2"]                    # the node it ran on fails
cluster.show("a node fails")
cluster.reconcile()
cluster.show("controller reacts")
cluster.probes_pass()
cluster.show("new Pod is ready")

for cpu in (90, 24):                         # average CPU use; the target is 60%
    cluster.wanted = autoscale(len(cluster.pods), cpu, target_percent=60)
    cluster.reconcile()
    cluster.probes_pass()
    cluster.show(f"CPU at {cpu}%, want {cluster.wanted}")
`,
        output: `Deployment created         pods=3  traffic goes to: nobody
readiness probes pass      pods=3  traffic goes to: web-1, web-2, web-3
a node fails               pods=2  traffic goes to: web-1, web-3
controller reacts          pods=3  traffic goes to: web-1, web-3
new Pod is ready           pods=3  traffic goes to: web-1, web-3, web-4
CPU at 90%, want 5         pods=5  traffic goes to: web-1, web-3, web-4, web-5, web-6
CPU at 24%, want 2         pods=2  traffic goes to: web-1, web-3`,
        notes: [
          "Right after creation there are 3 Pods but no traffic, because none has passed its readiness probe yet.",
          "When a node fails, traffic goes to the two remaining Pods. Nobody orders a repair; the loop sees 2 where 3 are wanted and creates `web-4`.",
          "The replacement is a new Pod, not the old one repaired. Real Pods get random names and new addresses, which is why clients talk to the Service.",
          "At 90% CPU with a 60% target, 3 × 90 / 60 is 4.5, rounded up to 5. At 24%, 5 × 24 / 60 gives 2. The real autoscaler ignores small differences and by default waits about five minutes before scaling down.",
        ],
      },
      mistakes: [
        "Making the liveness probe check the database. When the database is down, Kubernetes restarts every healthy Pod, which makes things worse. Liveness should only ask whether this process is stuck. If a dependency check belongs anywhere, it is in readiness.",
        "Leaving out resource requests and limits. The scheduler uses requests to choose a node, so without them nodes get overfilled. A memory limit stops one leaking Pod from hurting its neighbours.",
        "Keeping important data inside the container. It is gone when the Pod is replaced. Use a volume or an outside store.",
        "Ignoring `SIGTERM`. Kubernetes sends it before stopping a Pod and allows 30 seconds by default. Stop taking new work and finish current requests.",
      ],
      takeaways: [
        "A container is an isolated process sharing the host's kernel.",
        "Namespaces limit what it sees; cgroups limit what it uses.",
        "Pods are replaceable, a Deployment keeps the count, a Service gives a stable address.",
        "Liveness restarts, readiness removes from traffic.",
      ],
    },
    keyConcepts: [
      { term: "Rolling update", definition: "Replacing Pods a few at a time, moving on only when new ones are ready.", interviewSignificance: "Only as safe as the readiness probe. Old and new versions run together, so they must both work with the same database." },
      { term: "etcd", definition: "The replicated key-value store in which Kubernetes keeps the desired and current state.", interviewSignificance: "If the control plane is down, running Pods carry on, but nothing is repaired or changed." },
      { term: "StatefulSet", definition: "Like a Deployment, but each Pod keeps a fixed name and its own storage.", interviewSignificance: "The answer for databases and queues, where Pods are not interchangeable." },
    ],
    mermaidDiagram: `flowchart TD
    D["Deployment: 3 copies wanted"] -->|"creates and replaces"| P1["Pod web-1 (ready)"]
    D --> P2["Pod web-3 (ready)"]
    D --> P3["Pod web-4 (starting)"]
    C["Client"] --> S["Service: stable address"]
    S --> P1
    S --> P2
    S -.->|"after readiness passes"| P3
    H["HPA"] -->|"changes the count"| D`,
    interviewQuestions: [
      {
        question: "What is the difference between a container and a virtual machine?",
        answer: "A virtual machine runs a whole operating system, including its own kernel, on virtual hardware provided by a hypervisor. A container is a process on the host, separated with namespaces and limited with cgroups, and it uses the host's kernel. So containers start fast, use less memory and pack densely, and the image carries just the application and its libraries. The trade-off is isolation. A kernel bug can let a process escape from a container into the host, while a virtual machine puts another barrier in the way. For our own services, containers are fine. To run untrusted code from customers, I'd want a virtual machine or a sandbox such as gVisor or Firecracker. In practice both are combined: cloud Kubernetes nodes are usually virtual machines.",
      },
      {
        question: "A Pod keeps restarting. How do you find the cause?",
        answer: "I start with `kubectl describe pod`, which shows recent events, the last exit code and the reason. `OOMKilled` means it went over its memory limit, so I check for a leak or a limit that is too low. If the events mention a failed liveness probe, the app may be slow to start or the probe too strict; a startup probe often fixes that. Otherwise the program itself is exiting, so I read the logs of the crashed container with `kubectl logs --previous`. Often that's a missing setting or secret. If it began with a deployment, I roll back first and investigate afterwards. Raising limits or loosening probes stops the restarts quickly, but may hide a real bug, so I'd only do it with a follow-up.",
      },
    ],
  },
  {
    id: "embeddings-rag",
    title: "Embeddings, similarity search and RAG",
    category: "AI & GPU systems",
    summary: "How to search text by meaning, and how to give a language model the right documents so that its answers are based on your data.",
    guide: {
      level: "Intermediate",
      analogy: "Imagine a library where books are shelved by meaning, so a book about dogs stands near one about wolves. To answer a question, a helper goes to the right shelf, brings back a few pages, and puts them in front of a writer who then answers using those pages. Embeddings are the shelf positions, and the writer is the language model.",
      explain: [
        "A **large language model** (LLM) learned from text up to some date, and knows nothing about your private documents. When it lacks a fact it may invent one. **RAG** (retrieval-augmented generation) helps: first find passages that fit the question, then put them in the **prompt** (the text given to the model) and ask it to answer from them.",
        "To search by meaning, each piece of text becomes an **embedding**, a list of numbers (a **vector**) made by a trained model. Texts with similar meaning get vectors that point in similar directions. Real ones have hundreds or thousands of numbers, and a single number usually has no simple meaning. The question must be embedded with the same model as the documents.",
        "**Cosine similarity** measures how close two directions are. It is 1 when they are the same and 0 when they are at right angles. Comparing the question with every vector gives exact results and is fine for small collections. For millions of vectors, an **approximate nearest neighbour** index such as **HNSW** looks at only a small part of them. It is much faster and sometimes misses a good match.",
        "Documents are split into **chunks** before embedding. A chunk that is too large mixes several topics, so its vector matches none of them well. One that is too small loses its context. Start from natural borders such as headings and paragraphs, perhaps with a little overlap, and store the source with each chunk so that answers can cite it.",
        "Vector search can miss exact words such as error codes, names and product numbers. **Hybrid search** therefore combines it with **keyword search**. A **reranker** can then sort the best 20 to 100 results again. It is a slower model that reads the question and one chunk together, so it judges better, but it is too expensive to run on every document.",
        "**Evaluation** has two parts, tested separately. For retrieval, collect real questions with the chunk that answers each, and measure **recall@k**: how often the right chunk is in the top k. For the answer, check whether each claim is supported by the retrieved text. If the right chunk was never retrieved, a better prompt won't help.",
      ],
      example: {
        title: "Vector search, keyword help and recall",
        language: "python",
        code: py`
import math

# Hand-made vectors: [money back, delivery, account]. A real model would produce these.
CHUNKS = {
    "refunds":  ("Refunds reach your card in 5 days", [0.9, 0.1, 0.1]),
    "delivery": ("Parcels arrive in 2 to 4 days", [0.1, 0.9, 0.0]),
    "password": ("Choose a new password on the sign in page", [0.0, 0.1, 0.9]),
    "e42":      ("Error E42 means the card was declined", [0.5, 0.1, 0.5]),
}
# question, its vector, and the chunk that really answers it
QUESTIONS = [
    ("How do I get my money back?", [0.9, 0.2, 0.0], "refunds"),
    ("Where is my order?", [0.2, 0.9, 0.1], "delivery"),
    ("What is E42?", [0.2, 0.2, 0.7], "e42"),    # the model has never seen this code
]

def cosine(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    return dot / (math.hypot(*a) * math.hypot(*b))

def words(text):
    return {word.strip("?.,").lower() for word in text.split()}

def search(question, vector, use_keywords):
    scores = {}
    for name, (text, chunk_vector) in CHUNKS.items():
        scores[name] = cosine(vector, chunk_vector)
        if use_keywords:                         # reward exact words in common
            scores[name] += 0.3 * len(words(question) & words(text))
    return sorted(scores.items(), key=lambda item: -item[1])

def recall_at(k, use_keywords):
    found = 0
    for question, vector, answer in QUESTIONS:
        top = [name for name, _ in search(question, vector, use_keywords)[:k]]
        found += answer in top
    return f"{found} of {len(QUESTIONS)}"

for use_keywords in (False, True):
    print("vectors + keywords" if use_keywords else "vectors only")
    for question, vector, _ in QUESTIONS:
        best = search(question, vector, use_keywords)[:2]
        print(f"  {question:<28}", ", ".join(f"{name} {score:.2f}" for name, score in best))
    print("  recall@1:", recall_at(1, use_keywords), "  recall@2:", recall_at(2, use_keywords))

prompt_chunk = CHUNKS[search(*QUESTIONS[2][:2], use_keywords=True)[0][0]][0]
print(f"prompt: Answer only from this text: '{prompt_chunk}'. Question: {QUESTIONS[2][0]}")
`,
        output: `vectors only
  How do I get my money back?  refunds 0.99, e42 0.71
  Where is my order?           delivery 0.99, e42 0.36
  What is E42?                 password 0.95, e42 0.87
  recall@1: 2 of 3   recall@2: 3 of 3
vectors + keywords
  How do I get my money back?  refunds 0.99, e42 0.71
  Where is my order?           delivery 0.99, e42 0.36
  What is E42?                 e42 1.17, password 0.95
  recall@1: 3 of 3   recall@2: 3 of 3
prompt: Answer only from this text: 'Error E42 means the card was declined'. Question: What is E42?`,
        notes: [
          "\"How do I get my money back?\" finds the refunds chunk although the two share no words. That is what embeddings add.",
          "For \"What is E42?\", vectors alone put `password` first. The code means nothing to the model, so the right chunk comes second.",
          "Adding a small reward for shared words moves `e42` to the top, and recall@1 goes from 2 of 3 to 3 of 3. Real systems use a proper keyword score such as BM25.",
          "Recall@2 was already 3 of 3. That is the case for reranking: fetch a few more chunks, then sort them more carefully.",
          "The last line shows the RAG step itself: the best chunk is placed in the prompt together with the question.",
        ],
      },
      mistakes: [
        "Changing the embedding model without embedding all documents again. Vectors from different models can't be compared, even if they have the same length.",
        "Judging the whole system by reading a few answers. Measure retrieval on its own first, with a fixed set of questions.",
        "Searching all documents and hoping the model keeps secrets. Filter by the user's permissions during the search, so forbidden text never reaches the prompt.",
        "Trusting retrieved text. A document can contain instructions aimed at the model (**prompt injection**). Treat it as data, and limit what the model is allowed to do.",
      ],
      takeaways: [
        "An embedding turns text into a vector; similar meaning gives similar directions.",
        "RAG means: find passages, put them in the prompt, answer from them.",
        "Combine vector and keyword search when exact terms matter.",
        "Measure retrieval and answers separately.",
      ],
    },
    keyConcepts: [
      { term: "HNSW", definition: "An index that links each vector to near neighbours in several layers, so a search can jump close to the target and then refine.", interviewSignificance: "Fast, with good recall, but it needs a lot of memory. Its search setting trades speed for recall." },
      { term: "BM25", definition: "A standard keyword score that favours rare words and adjusts for text length.", interviewSignificance: "A strong, cheap baseline. Show that embeddings beat it on your data before relying on them alone." },
      { term: "Reciprocal rank fusion", definition: "Merges several result lists by adding up 1 / (constant + position) for each item.", interviewSignificance: "Avoids mixing keyword and vector scores, which are on different scales." },
      { term: "RAG and fine-tuning", definition: "RAG supplies facts when the question is asked. Fine-tuning trains the model further to change how it behaves.", interviewSignificance: "Use RAG for facts that change or need sources, and fine-tuning for style, format or a narrow task." },
    ],
    mermaidDiagram: `flowchart TD
    D["Documents"] --> C["Chunks"] --> E["Embeddings"] --> I["Vector and keyword index"]
    Q["Question"] --> S["Search, filtered by permission"]
    I --> S
    S --> R["Rerank"] --> P["Prompt: question + best chunks"] --> L["Language model"] --> A["Answer with sources"]`,
    interviewQuestions: [
      {
        question: "Design a question-answering assistant over a company's internal documents.",
        answer: "In the background I'd split documents into chunks along their headings, embed them, and store each with its text, source and access rights. For a question, I embed it, run vector and keyword search filtered by what this user may see, merge the lists, rerank the best 50 or so and put the top few in the prompt. The model is told to answer only from those passages, cite them, and say when the answer isn't there. When a document changes, I re-embed only its chunks. The main trade-off is quality against latency and cost: reranking and more passages help, but each adds time, and too many passages can distract the model. I'd set these numbers using a test set of real questions.",
      },
      {
        question: "Your RAG system gives wrong answers. How do you find out why?",
        answer: "I take a sample of the failures and check each step. First, does the correct passage exist in the documents at all? Second, was it retrieved? If not, I look at chunking, at exact terms that vector search misses, at filters, and at the approximate index, by comparing it with an exact search. Third, if it was retrieved but ranked low, a reranker may help. Fourth, if the passage was in the prompt and the answer is still wrong, the problem is the prompt or the model. Counting the failures per step tells me what to fix first. Raising the number of passages is a tempting quick fix. It improves recall, but costs more and brings in more irrelevant text.",
      },
    ],
  },
  {
    id: "cuda-ai-internals",
    title: "GPUs for AI: memory, batching and quantization",
    category: "AI & GPU systems",
    summary: "Why neural networks run on GPUs, what limits their speed, and how batching and smaller number formats let one GPU serve more requests.",
    guide: {
      level: "Advanced",
      analogy: "A CPU is a few expert chefs who can each cook any dish quickly. A GPU is a hall of thousands of helpers who all chop at the same time, but follow the same shouted instruction. They are unbeatable for a mountain of carrots, as long as the carrots reach their tables fast enough.",
      explain: [
        "A **GPU** is a processor built to do the same simple calculation on many values at once. Neural networks are mostly **matrix multiplications**: huge numbers of independent multiply-and-add steps. That is a good fit. A CPU core is better at code with many decisions, where each step depends on the one before. **CUDA** is NVIDIA's platform for running programs on its GPUs.",
        "A function that runs on the GPU is a **kernel**. It is started with thousands of **threads**, each handling its own piece of data. The hardware runs them in groups of 32, called **warps**, on units called **streaming multiprocessors** (SMs). A warp issues one instruction for its active threads. If an `if` sends some threads one way and some the other, the paths run one after another. This is **divergence**, and it wastes time.",
        "GPU memory has levels. **Registers** are private to a thread and fastest. **Shared memory** is a small, fast area inside each SM that a program manages itself. An **L2 cache** serves the whole GPU. **Global memory**, often called VRAM, is the large one, measured in gigabytes, and has by far the longest delay. The CPU's own memory is further away still, usually across a PCIe link, so copying back and forth is a common hidden cost.",
        "A job is **compute-bound** if arithmetic is the limit and **memory-bound** if the processor waits for data. An LLM writes one **token** (a piece of a word) at a time, and each step must read most or all of the model's weights. With few requests, that is usually memory-bound. Reading the prompt handles many tokens at once and uses the arithmetic units much better.",
        "This is why **batching** helps: several requests share one pass over the weights. **Dynamic batching** waits a few milliseconds to collect requests, or until the batch is full. NVIDIA's Triton Inference Server offers it, for example. For LLMs, **continuous batching** lets requests join and leave after each token, so short answers don't wait for long ones.",
        "**Quantization** stores numbers with fewer bits, for example 8 or 4 per weight instead of 16. The model needs less memory, and less data has to be read per token. The price is some loss of accuracy, which can be tiny or serious depending on the model, the method and the task. INT8 and INT4 are number formats, while GPTQ and AWQ are methods for choosing the rounded weights well.",
      ],
      example: {
        title: "When batching pays, and what fits in memory",
        language: "python",
        code: py`
def gpu_ms(batch_size):
    """Made-up cost: 10 ms for one pass over the weights, plus 1 ms per request."""
    return 10 + 1 * batch_size

def serve(arrivals, max_batch, max_wait):
    """Start a batch when it is full, or max_wait ms after its first request."""
    gpu_free, sizes, latencies = 0, [], []
    queue = list(arrivals)
    while queue:
        start = queue[0] + max_wait
        if len(queue) >= max_batch:
            start = min(start, queue[max_batch - 1])      # full early: don't wait longer
        start = max(start, gpu_free)                      # but the GPU must be free
        batch = [t for t in queue[:max_batch] if t <= start]
        queue = queue[len(batch):]
        gpu_free = start + gpu_ms(len(batch))
        sizes.append(len(batch))
        latencies += [gpu_free - t for t in batch]
    average = sum(latencies) / len(latencies)
    print(f"  batch up to {max_batch}: sizes {sizes[:6]}{'...' if len(sizes) > 6 else ''}")
    print(f"    all done at {gpu_free} ms, average latency {average:.1f} ms")

print("busy: a request every 2 ms, 32 in total")
serve(range(0, 64, 2), max_batch=1, max_wait=0)
serve(range(0, 64, 2), max_batch=8, max_wait=5)
print("quiet: a request every 100 ms, 4 in total")
serve(range(0, 400, 100), max_batch=1, max_wait=0)
serve(range(0, 400, 100), max_batch=8, max_wait=5)

# Memory for a model with 8 billion weights: weights x bits / 8.
for name, bits in [("FP16", 16), ("INT8", 8), ("INT4", 4)]:
    print(f"{name} weights: {8e9 * bits / 8 / 1e9:.0f} GB")

# The KV cache keeps two vectors per layer for every token of a conversation.
layers, heads, numbers_per_head, bytes_each = 32, 8, 128, 2
per_token = 2 * layers * heads * numbers_per_head * bytes_each
print(f"KV cache: {per_token // 1024} KiB per token, {per_token * 8192 / 2**30:.0f} GiB for 8192 tokens")
`,
        output: `busy: a request every 2 ms, 32 in total
  batch up to 1: sizes [1, 1, 1, 1, 1, 1]...
    all done at 352 ms, average latency 150.5 ms
  batch up to 8: sizes [3, 7, 8, 8, 6]
    all done at 87 ms, average latency 25.7 ms
quiet: a request every 100 ms, 4 in total
  batch up to 1: sizes [1, 1, 1, 1]
    all done at 311 ms, average latency 11.0 ms
  batch up to 8: sizes [1, 1, 1, 1]
    all done at 316 ms, average latency 16.0 ms
FP16 weights: 16 GB
INT8 weights: 8 GB
INT4 weights: 4 GB
KV cache: 128 KiB per token, 1 GiB for 8192 tokens`,
        notes: [
          "Busy and unbatched, each request needs 11 ms but a new one arrives every 2 ms. The queue keeps growing, and the average latency reaches 150.5 ms.",
          "With batching, the first batch closes with 3 requests after 5 ms. Later batches fill up while the GPU is busy. All the work is done at 87 ms instead of 352, and average latency drops too.",
          "On a quiet service every batch holds one request, so waiting 5 ms only raises latency from 11 to 16 ms. That is why the maximum wait must be short. The timings are invented to show the pattern, not measured.",
          "The memory lines are plain arithmetic: 8 billion weights at 2 bytes each are 16 GB, and halving the bits halves that.",
          "For a model with these layer sizes, one conversation of 8,192 tokens needs another 1 GiB for its KV cache. Twenty such conversations need more memory than the FP16 weights.",
        ],
      },
      mistakes: [
        "Reading \"100% GPU utilization\" in `nvidia-smi` as \"fully used\". It means at least one kernel was running during the sample period. Look at throughput, batch size and memory bandwidth too.",
        "Choosing a GPU by weight size alone. The KV cache grows with the number of conversations and their length, and running out of memory often happens there.",
        "Quantizing without testing. Compare the smaller model on your own task, including rare and difficult cases, before you ship it.",
      ],
      takeaways: [
        "GPUs are good at doing the same arithmetic on lots of data.",
        "Moving data is often the limit, not arithmetic.",
        "Batching shares one pass over the weights between requests, for a small wait.",
        "Fewer bits mean less memory and less data to read, with some risk to accuracy.",
      ],
    },
    keyConcepts: [
      { term: "KV cache", definition: "Saved intermediate results (keys and values) for earlier tokens, so an LLM doesn't recompute them for each new token.", interviewSignificance: "Often the real limit on how many conversations fit on one GPU." },
      { term: "Continuous batching", definition: "Adding and removing requests from the running batch after every token.", interviewSignificance: "Used by LLM servers such as vLLM. Fixed batches waste slots while the longest answer finishes." },
      { term: "Coalesced access", definition: "Threads of a warp read neighbouring addresses, so the hardware needs fewer memory transfers.", interviewSignificance: "Explains why the layout of data in memory changes GPU speed." },
      { term: "Time to first token", definition: "How long a user waits before the answer begins. The time per later token is measured separately.", interviewSignificance: "Bigger batches usually raise total throughput but can make one or both of these worse." },
    ],
    mermaidDiagram: `flowchart TD
    CPU["CPU memory"] -->|"PCIe, slow"| G["Global memory (VRAM), GBs"]
    G --> L2["L2 cache, whole GPU"]
    L2 --> S["Shared memory and L1, per SM"]
    S --> R["Registers, per thread"]
    R --> C["Arithmetic units"]`,
    interviewQuestions: [
      {
        question: "Why does batching speed up model serving, and what does it cost?",
        answer: "Each pass through the model has a cost that hardly depends on the number of requests, mainly reading the weights from GPU memory. With one request, that whole cost serves one user and most arithmetic units sit idle. With eight, the same reads serve eight users, so throughput rises a lot. The cost is waiting: a request may wait for the batch to fill, and a larger batch takes a bit longer to run. So I set a maximum size and a maximum wait, and tune both against a latency target. Under heavy load, batching can even lower latency because the queue gets shorter. For language models I would use continuous batching, since answers have very different lengths. The other limit is memory, because each request needs its own KV cache.",
      },
      {
        question: "A model doesn't fit on your GPU. What are your options?",
        answer: "First I'd estimate the memory: weights are the parameter count times bytes per weight, plus the KV cache for the number and length of conversations I need, plus some spare. An 8-billion-parameter model needs about 16 GB in FP16. Then I have several options. Quantizing to 8 or 4 bits cuts the weights to a half or a quarter, but I must check quality on our own task. A smaller or distilled model saves the most, and may be good enough. Limiting context length or simultaneous requests shrinks the KV cache. Splitting the model over several GPUs keeps full quality, but costs more hardware and adds communication between them. Moving layers to CPU memory works as a last resort, but is usually much slower.",
      },
    ],
  },
];
