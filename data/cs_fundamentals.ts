import { PYTHON_FOUNDATIONS_FLASHCARDS } from "./flashcards/python";
import { PYTHON_INTERNALS_FLASHCARDS } from "./flashcards/python-internals";
import { DSA_PATTERN_FLASHCARDS } from "./flashcards/dsa";
import { SYSTEMS_FLASHCARDS } from "./flashcards/systems";
import { BACKEND_FLASHCARDS } from "./flashcards/backend";

export type FlashcardCategory =
  | "Operating Systems"
  | "Computer Networks"
  | "Go Internals"
  | "Rust Internals"
  | "Python Internals"
  | "Python Foundations"
  | "DSA Patterns"
  | "Databases"
  | "System Design"
  | "AI & GPU Systems"
  | "Security & K8s";

// Card ids are persisted as keys of saved SM-2 review state: never rename or renumber them.
export interface Flashcard {
  id: string;
  category: FlashcardCategory;
  question: string;
  answer: string;
  explanation: string;
  codeSnippet?: string;
  difficulty: "Easy" | "Medium" | "Hard";
}

export const FLASHCARDS: Flashcard[] = [
  {
    id: "fc-1",
    category: "Go Internals",
    question: "What is the difference between an unbuffered and buffered channel in Go, and what happens under the hood?",
    answer: "An unbuffered channel (`make(chan T)`) holds nothing: a send waits until a receiver is ready, so the two goroutines meet. A buffered channel (`make(chan T, n)`) has room for n values: a send waits only when the buffer is full, and a receive waits only when it is empty.",
    explanation: "Both are an `hchan` struct protected by a lock. A goroutine that has to wait joins the channel's queue and is parked, and its OS thread goes on to run other goroutines. If a receiver is already waiting, the value is copied straight to it.",
    difficulty: "Medium",
  },
  {
    id: "fc-2",
    category: "Go Internals",
    question: "How does the Go runtime handle a Goroutine making a blocking OS syscall (e.g. reading a local file)?",
    answer: "The logical processor (P) stays with the thread (M) at first, so short calls are cheap. If the call lasts longer than about 20 microseconds, the runtime's `sysmon` thread can take the P and hand it to another thread, which keeps running other goroutines. When the call returns, the goroutine tries to get a P back, or joins the global run queue.",
    explanation: "One blocked file read therefore doesn't freeze the program. Network I/O usually takes a different path: the goroutine is parked on the netpoller (epoll on Linux) and no thread is blocked at all.",
    difficulty: "Hard",
  },
  {
    id: "fc-3",
    category: "Rust Internals",
    question: "What is the difference between `Rc<T>` and `Arc<T>` in Rust, and why isn't `Arc` used everywhere?",
    answer: "`Rc<T>` counts references with plain integers, so it only works within one thread. `Arc<T>` uses atomic updates, so it can be shared across threads if `T` is itself `Send + Sync`. Atomic updates cost more than plain ones, mostly when several cores update the same count.",
    explanation: "The compiler enforces the choice: sending an `Rc` to another thread doesn't compile. Neither type makes the contents mutable, so shared mutable state is usually `Arc<Mutex<T>>`.",
    difficulty: "Medium",
  },
  {
    id: "fc-4",
    category: "Operating Systems",
    question: "Explain what happens when an application calls `mmap()` to read a 10GB file on Linux.",
    answer: "`mmap()` only creates a virtual memory area (VMA) in the process's address space, so it returns quickly and loads almost nothing. When the program touches an address, a page fault makes the kernel read that page into the page cache (usually reading ahead a few more) and fill in the page table entry.",
    explanation: "Startup is fast and the kernel decides what stays in memory. LMDB is built this way. The catch is that any memory access may block on disk, and an I/O error arrives as a signal instead of a return value.",
    difficulty: "Hard",
  },
  {
    id: "fc-5",
    category: "Computer Networks",
    question: "Explain the TCP 3-Way Handshake and what the SYN Flood attack is.",
    answer: "1. Client -> Server: SYN (seq = x)\n2. Server -> Client: SYN-ACK (seq = y, ack = x + 1)\n3. Client -> Server: ACK (ack = y + 1)\n\nSYN Flood: Attacker sends massive SYN packets with spoofed IPs. The server allocates TCB state in its SYN backlog queue and waits for ACK (half-open connection), so the queue fills up and real clients are dropped. Mitigated via SYN Cookies (encoding state in initial sequence number without memory allocation).",
    explanation: "SYN Cookies allow stateless connection establishment until the final ACK arrives.",
    difficulty: "Medium",
  },
  {
    id: "fc-6",
    category: "AI & GPU Systems",
    question: "What is Late Interaction in ColBERT retrieval vs traditional Dense Vector (bi-encoder) retrieval?",
    answer: "A bi-encoder squeezes a whole document into one vector, which loses detail. ColBERT keeps one vector per token for the query and the document. For each query token it takes the best-matching document token, then adds up those scores (MaxSim).",
    explanation: "It is usually more accurate than a single-vector bi-encoder and much cheaper than a cross-encoder. The price is a larger index, because every token has a vector.",
    difficulty: "Hard",
  },
  {
    id: "fc-7",
    category: "Python Internals",
    question: "What is the Global Interpreter Lock (GIL) in CPython, and why doesn't multithreading speed up CPU-bound code?",
    answer: "The GIL is a lock that lets only one thread run Python bytecode at a time in standard CPython. Threads doing CPU work take turns, so they add switching cost but no parallelism. Use multiple processes, native code that releases the GIL, or the separate free-threaded build.",
    explanation: "Threads still help with I/O, because the GIL is released while waiting. The free-threaded build was experimental in Python 3.13 and has been officially supported, but optional, since 3.14.",
    difficulty: "Medium",
  },
  {
    id: "fc-8",
    category: "Security & K8s",
    question: "How does Kubernetes Horizontal Pod Autoscaler (HPA) scale pods based on custom metrics like Kafka Consumer Lag?",
    answer: "Out of the box, HPA scales on CPU and memory from metrics-server. For Kafka lag, a tool such as KEDA publishes the lag through the External Metrics API. HPA then computes `desiredReplicas = ceil(currentReplicas * currentMetric / targetMetric)`.",
    explanation: "Lag shows the backlog directly, often before CPU use rises. Replicas beyond the number of partitions sit idle, because each partition is read by only one consumer in a group.",
    difficulty: "Hard",
  },
  ...PYTHON_FOUNDATIONS_FLASHCARDS,
  ...PYTHON_INTERNALS_FLASHCARDS,
  ...DSA_PATTERN_FLASHCARDS,
  ...SYSTEMS_FLASHCARDS,
  ...BACKEND_FLASHCARDS,
];
