import type { Flashcard, FlashcardCategory } from "../cs_fundamentals";

// Ids are fc-<os|net|go|rust>-<topic> and must stay stable (saved review state is keyed by id).
// Each list runs from basic to advanced.
type CardSpec = Omit<Flashcard, "category">;

const operatingSystems: CardSpec[] = [
  {
    id: "fc-os-process-vs-thread",
    difficulty: "Easy",
    question: "What is the difference between a process and a thread?",
    answer: "A process is a running program with its own virtual address space and open files. Threads run inside a process and share its memory and files, but each has its own stack and registers. Sharing makes threads cheap to communicate between, and also easy to corrupt.",
    explanation: "One process crashing normally leaves others alone, while a segfault in one thread kills every thread in its process. That isolation is why browsers run separate sites in separate processes.",
  },
  {
    id: "fc-os-user-vs-kernel-mode",
    difficulty: "Easy",
    question: "What is the difference between user mode and kernel mode, and how does a program cross between them?",
    answer: "They are CPU privilege levels. In user mode, code cannot touch hardware or another process's memory. In kernel mode it can. A program crosses over with a **system call**, such as `read` or `write`: the CPU jumps to a fixed kernel entry point, does the work, then returns.",
    explanation: "Each crossing costs time, so programs batch work. Buffered I/O is the usual example: it turns thousands of tiny writes into a few large `write` calls.",
  },
  {
    id: "fc-os-virtual-memory",
    difficulty: "Easy",
    question: "What is virtual memory, and what does it give a process?",
    answer: "Each process sees its own private range of addresses. The CPU translates them to physical memory through page tables, usually in 4 KB pages. This isolates processes from each other, lets them share pages such as libraries, and lets the kernel hand out physical memory only when it is used.",
    explanation: "This is why a process can show a huge virtual size (VSZ) while using little real memory (RSS). When you investigate memory use, look at RSS, not VSZ.",
  },
  {
    id: "fc-os-file-descriptor",
    difficulty: "Easy",
    question: "What is a file descriptor, and what causes the error \"too many open files\"?",
    answer: "A file descriptor is a small integer a process uses to refer to something open: a file, a socket or a pipe. Each process has a limit on how many it can hold. The error means the limit was reached, either because it is too low or because the program never closes what it opens.",
    explanation: "Sockets count too, so leaked HTTP response bodies are a common cause. On Linux, list `/proc/<pid>/fd` to see what is open before you raise the limit with `ulimit -n`.",
  },
  {
    id: "fc-os-mutex-vs-semaphore",
    difficulty: "Easy",
    question: "When would you use a semaphore instead of a mutex?",
    answer: "Use a mutex when only one thread at a time may enter a section, and the thread that locks it also unlocks it. Use a counting semaphore when up to N threads may proceed at once, such as limiting a service to 10 concurrent downloads.",
    explanation: "A semaphore set to 1 looks like a mutex but has no owner, so any thread can release it. That suits signalling between threads and is risky for protecting data.",
  },
  {
    id: "fc-os-sigterm-vs-sigkill",
    difficulty: "Easy",
    question: "What is the difference between SIGTERM and SIGKILL?",
    answer: "SIGTERM asks a process to stop. The program can catch it, finish its current work and clean up. SIGKILL cannot be caught, blocked or ignored: the kernel ends the process with no cleanup. Send SIGTERM first, and SIGKILL only if the process doesn't exit in time.",
    explanation: "Container trap: on Linux, a program running as PID 1 has no default SIGTERM action. If it installs no handler, the signal is ignored and the container waits until it is killed.",
  },
  {
    id: "fc-os-free-memory-page-cache",
    difficulty: "Easy",
    question: "A Linux server shows almost no \"free\" memory. Is that a problem?",
    answer: "Usually not. Linux uses spare RAM as the **page cache**, which keeps recently used file data in memory so later reads skip the disk. Clean cached pages can be dropped at once when programs need memory. Look at the \"available\" column in `free`, not \"free\".",
    explanation: "Real memory pressure looks different: available memory is low, the machine swaps, or the kernel's out-of-memory killer ends processes and logs it in `dmesg`.",
  },
  {
    id: "fc-os-deadlock-conditions",
    difficulty: "Medium",
    question: "What four conditions must all hold for a deadlock, and which is easiest to break in practice?",
    answer: "Mutual exclusion (only one holder), hold and wait, no preemption (locks can't be taken away), and circular wait. Breaking any one prevents deadlock. Circular wait is usually easiest: make every thread take locks in the same global order, for example by account id.",
    explanation: "The classic case is two transfers, A to B and B to A, each locking its source account first. Sorting the two ids before locking fixes it.",
  },
  {
    id: "fc-os-condvar-while-loop",
    difficulty: "Medium",
    question: "Why must you wait on a condition variable inside a `while` loop instead of an `if`?",
    answer: "Waking up doesn't prove the condition is true. Another thread may have run first and taken the item, and the wait can also return with no signal at all (a **spurious wakeup**). The loop checks the condition again while holding the lock, and goes back to waiting if it is false.",
    explanation: "With `if`, two consumers can wake for one item and the second pops from an empty queue. The wait releases the mutex while sleeping and takes it back before returning.",
    codeSnippet: `pthread_mutex_lock(&m);
while (queue_empty(&q))
    pthread_cond_wait(&not_empty, &m);
item = queue_pop(&q);
pthread_mutex_unlock(&m);`,
  },
  {
    id: "fc-os-zombie-process",
    difficulty: "Medium",
    question: "What is a zombie process, and why doesn't `kill -9` remove it?",
    answer: "A zombie has already exited, but its parent hasn't called `wait` to collect its exit status. Only its process table entry remains, so there is nothing left to kill. It disappears when the parent waits for it, or when the parent dies and init (or a subreaper) collects it.",
    explanation: "A few zombies are harmless because they hold no memory, but thousands can use up all process ids. In containers, a tiny init such as `tini` as PID 1 collects them.",
  },
  {
    id: "fc-os-fork-copy-on-write",
    difficulty: "Medium",
    question: "Why is `fork()` fast even when the parent process uses gigabytes of memory?",
    answer: "The kernel doesn't copy the memory. Parent and child share the same physical pages, marked read-only. When either one writes to a page, the CPU faults and the kernel copies just that page. This is **copy-on-write**. Page tables still have to be copied, so a fork isn't free.",
    explanation: "Redis relies on this for background snapshots: the child saves a frozen view while the parent keeps serving. Heavy writes during the snapshot force many page copies, so memory use climbs.",
  },
  {
    id: "fc-os-context-switch-cost",
    difficulty: "Medium",
    question: "Why is a context switch expensive beyond saving and restoring registers?",
    answer: "The indirect cost is usually larger. The new thread finds caches full of someone else's data, so its first memory accesses are slow. Switching to a different process also changes the address space, which can cause misses in the TLB, the CPU's cache of address translations.",
    explanation: "This is why running far more CPU-busy threads than cores makes a program slower, and why a thread pool for CPU work is sized near the core count.",
  },
  {
    id: "fc-os-minor-vs-major-page-fault",
    difficulty: "Medium",
    question: "What is the difference between a minor and a major page fault?",
    answer: "Both happen when a process touches a page that isn't mapped in its page table yet. In a **minor** fault, no disk read is needed: the kernel maps a page already in memory or a fresh zeroed one. In a **major** fault, the data must be read from disk, which is far slower.",
    explanation: "Minor faults are routine: the first write to each newly allocated page causes one. A steady stream of major faults suggests swapping, or a working set larger than RAM.",
  },
  {
    id: "fc-os-write-vs-fsync",
    difficulty: "Medium",
    question: "`write()` returned success. Can the data still be lost if the power fails?",
    answer: "Yes. By default `write` only copies data into the kernel's page cache, and the kernel writes it to disk later. Call `fsync` on the file to wait until it reaches the storage device. For a newly created file, also `fsync` its directory so the name itself survives.",
    explanation: "A process crash alone doesn't lose the data, because the page cache belongs to the kernel. Databases sync their log at commit, and batch many commits into one sync because it is slow.",
  },
  {
    id: "fc-os-deleted-file-still-open",
    difficulty: "Medium",
    question: "You delete a 50 GB log file, but `df` shows the disk is still full. Why?",
    answer: "A process still has the file open. Deleting removes only the name. The kernel frees the blocks when no names and no open file descriptors are left. Restart that process or make it reopen its log, and the space comes back.",
    explanation: "`du` won't find it, because `du` walks file names. `lsof +L1` lists open files that have no name left. Log rotation tools avoid this by signalling the program to reopen its log.",
  },
  {
    id: "fc-os-cgroup-cpu-throttling",
    difficulty: "Hard",
    question: "A container has a 2 CPU limit and low average CPU use, yet requests stall for tens of milliseconds. What could cause this?",
    answer: "**CPU quota throttling**. The limit is a budget per period: 2 CPUs means 200 ms of CPU time in each 100 ms period. If 8 threads run at once, they spend it in 25 ms, and then the whole container is paused for the remaining 75 ms.",
    explanation: "Averages hide this. Check `nr_throttled` in the cgroup's `cpu.stat`. In cgroup v2 the quota is in `cpu.max`. Raise the limit, or run fewer threads by matching the runtime's thread count to it.",
  },
  {
    id: "fc-os-epoll-edge-vs-level",
    difficulty: "Hard",
    question: "In `epoll`, what is the difference between level-triggered and edge-triggered mode, and what bug does edge-triggered invite?",
    answer: "Level-triggered (the default) reports a socket every time you ask while it still has unread data. Edge-triggered reports only when new data arrives. If you read just part of the data in edge-triggered mode, the rest can sit there with no further event, and the connection hangs.",
    explanation: "With edge-triggered mode, make the socket non-blocking and keep reading until you get `EAGAIN`. Nginx and Go's network poller use edge-triggered mode to cut repeated wakeups.",
  },
  {
    id: "fc-os-false-sharing",
    difficulty: "Hard",
    question: "Two threads update two different counters with no lock and no shared variable, yet adding threads barely helps. What might be wrong?",
    answer: "**False sharing**. CPUs keep memory consistent in whole cache lines, usually 64 bytes. If both counters sit on the same line, each write takes the line away from the other core, so it bounces between them. Pad or align the counters so each has its own line.",
    explanation: "The program is still correct, only slow, so tests never catch it. It often shows up in arrays of per-thread counters. `perf c2c` on Linux can find the contended lines.",
  },
];

const computerNetworks: CardSpec[] = [
  {
    id: "fc-net-tcp-vs-udp",
    difficulty: "Easy",
    question: "What does TCP give you that UDP doesn't, and when would you still choose UDP?",
    answer: "TCP delivers bytes in order, resends lost ones, and slows down when the receiver or network can't keep up. UDP just sends separate packets that may be lost or reordered. Choose UDP when late data is useless, as in live voice or games, or when you build your own reliability on top.",
    explanation: "TCP is a stream with no message boundaries, so one `send` may arrive as several reads. DNS typically uses UDP for small lookups, and QUIC builds reliable streams on it.",
  },
  {
    id: "fc-net-tcp-four-tuple",
    difficulty: "Easy",
    question: "How can one server port, such as 443, handle thousands of connections at once?",
    answer: "A TCP connection is identified by four values: source IP, source port, destination IP and destination port. All clients share the server's address and port, but each has a different source IP or source port, so every connection is distinct.",
    explanation: "The 65,535 port limit therefore isn't a limit on server connections. It does limit a proxy or client that opens many connections from one IP to the same destination.",
  },
  {
    id: "fc-net-refused-vs-timeout",
    difficulty: "Easy",
    question: "What does \"connection refused\" tell you that \"connection timed out\" doesn't?",
    answer: "Refused means a reply came back rejecting the connection. Usually the host is up but nothing listens on that port. Timed out means no reply came at all: packets are being dropped by a firewall, the address is wrong, or the host is down.",
    explanation: "This narrows debugging quickly. For refused, check that the service is running, and that it listens on the right interface and not only `127.0.0.1`. For a timeout, check firewall rules, security groups and routes.",
  },
  {
    id: "fc-net-dns-ttl",
    difficulty: "Easy",
    question: "You change a DNS record, but some users still reach the old server. Why?",
    answer: "Resolvers, operating systems and applications cache DNS answers. The record's **TTL** (time to live) says how many seconds they may keep it. Until each cached copy expires, those clients use the old address. Lower the TTL well before a planned move.",
    explanation: "Lowering the TTL at the moment of the change is too late, because old copies carry the old TTL. Some clients also cache for longer than allowed, so keep the old server running for a while.",
  },
  {
    id: "fc-net-idempotent-methods",
    difficulty: "Easy",
    question: "What does it mean for an HTTP method to be idempotent, and which common methods are?",
    answer: "Repeating the same request has the same intended effect on the server as sending it once. GET, HEAD, PUT and DELETE are idempotent. POST isn't, and PATCH isn't guaranteed to be. This matters because clients and proxies can safely retry idempotent requests after a network failure.",
    explanation: "It is about the server's state, not the response. A second DELETE may return 404 and still be idempotent, because the resource is gone either way.",
  },
  {
    id: "fc-net-401-vs-403",
    difficulty: "Easy",
    question: "When should an API return 401 and when 403?",
    answer: "Return 401 when the request has no valid credentials: the token is missing, expired or wrong. Logging in again may help. Return 403 when you know who the caller is, but they aren't allowed to do this. Logging in again as the same user won't help.",
    explanation: "The name of 401, \"Unauthorized\", is misleading because it means unauthenticated. Some APIs return 404 instead of 403 so that callers can't learn which private resources exist.",
  },
  {
    id: "fc-net-502-vs-504",
    difficulty: "Easy",
    question: "Your load balancer returns 502 or 504. What does each one suggest?",
    answer: "Both mean the proxy couldn't get a good answer from the server behind it. **502 Bad Gateway** means it got an invalid response, or the connection was refused or dropped. **504 Gateway Timeout** means the server didn't answer within the proxy's time limit.",
    explanation: "For 502, look for crashed or restarting servers. For 504, look for slow queries or overload. After a 504 the server may still finish the work, so a blind retry can do it twice.",
  },
  {
    id: "fc-net-connection-reuse",
    difficulty: "Medium",
    question: "Why does reusing HTTP connections speed up a service that calls the same API often?",
    answer: "A new HTTPS connection needs a TCP handshake and then a TLS handshake: two round trips with TLS 1.3 before the request is even sent. A new connection also starts with a small sending window. A kept-alive connection skips all of that.",
    explanation: "On a 50 ms path that saves about 100 ms per call. The usual bug is creating a new HTTP client per request. The usual gotcha is an idle connection the server has already closed.",
  },
  {
    id: "fc-net-tls13-handshake",
    difficulty: "Medium",
    question: "What does the TLS 1.3 handshake achieve, and how did it get faster than TLS 1.2?",
    answer: "The two sides agree on shared secret keys, and the server proves its identity with a certificate. In TLS 1.3 the client sends its key share in the first message, so a full handshake takes one round trip instead of two.",
    explanation: "TLS 1.3 also requires forward secrecy when certificates are used: stealing the server's private key later doesn't decrypt recorded traffic. The certificate only proves identity. It doesn't encrypt the data.",
  },
  {
    id: "fc-net-l4-vs-l7-load-balancer",
    difficulty: "Medium",
    question: "What is the difference between a layer 4 and a layer 7 load balancer?",
    answer: "Layer 4 picks a server from IP addresses and ports, without reading the request. It is fast and works for any TCP or UDP protocol. Layer 7 understands HTTP, so it can route by path or header, retry requests and end TLS, at the cost of more work per request.",
    explanation: "A layer 4 balancer balances connections, not requests. With gRPC, which sends many requests over one long HTTP/2 connection, all of a client's calls can land on one server.",
  },
  {
    id: "fc-net-flow-vs-congestion-control",
    difficulty: "Medium",
    question: "TCP has flow control and congestion control. What does each one protect?",
    answer: "Flow control protects the **receiver**: it advertises how much buffer space it has left, and the sender stays within that. Congestion control protects the **network**: the sender estimates how much the path can carry from signs such as packet loss or rising delay, and adjusts.",
    explanation: "The sender uses the smaller of the two windows. A receiver that reads slowly shrinks its window to zero and stalls the sender, which is how backpressure works over TCP.",
  },
  {
    id: "fc-net-time-wait",
    difficulty: "Medium",
    question: "What is TCP's TIME_WAIT state, and when does it cause trouble?",
    answer: "The side that closes a connection first keeps it in TIME_WAIT for a while (60 seconds on Linux). This lets late packets die out and lets the last ACK be resent if needed. A client that opens and closes many short connections to one destination can run out of source ports.",
    explanation: "The fix is to reuse connections, not to fight the state. TIME_WAIT is normal in small numbers. Many sockets in CLOSE_WAIT are different: your own program forgot to close them.",
  },
  {
    id: "fc-net-http2-multiplexing",
    difficulty: "Medium",
    question: "What problem does HTTP/2 multiplexing solve compared with HTTP/1.1?",
    answer: "On an HTTP/1.1 connection, responses come back one at a time and in order, so a slow one blocks those behind it. Browsers worked around this by opening about six connections per host. HTTP/2 splits messages into frames, so many requests and responses interleave on one connection.",
    explanation: "Old tricks such as joining files or spreading them over several hostnames help much less with HTTP/2. HTTP/2 also compresses headers, which matters when cookies repeat on every request.",
  },
  {
    id: "fc-net-sse-vs-websocket",
    difficulty: "Medium",
    question: "When would you choose Server-Sent Events over WebSockets?",
    answer: "Choose Server-Sent Events (SSE) when only the server pushes data, as in notifications, live scores or streamed model output. SSE is an ordinary HTTP response that stays open, and browsers reconnect by themselves. Choose WebSockets when both sides send messages often, as in chat or shared editing.",
    explanation: "SSE carries only text. Over HTTP/1.1 each open stream uses one of the browser's roughly six connections per host, so several tabs can block each other. HTTP/2 avoids that.",
  },
  {
    id: "fc-net-cors",
    difficulty: "Medium",
    question: "What does CORS do, and why does the same request work in `curl` but fail in the browser?",
    answer: "By default, browsers stop a page's scripts from reading responses from another origin. **CORS** headers let a server say which origins may read them. The browser enforces the rule, so `curl` isn't affected. For riskier requests, the browser first asks permission with an OPTIONS request, called a preflight.",
    explanation: "CORS isn't access control for your API: anyone can still call it outside a browser. A simple cross-origin POST can also reach the server even when the script can't read the reply.",
  },
  {
    id: "fc-net-nagle-delayed-ack",
    difficulty: "Hard",
    question: "Small request and response messages over TCP take an extra 40 ms or so. Which two TCP features may be interacting?",
    answer: "**Nagle's algorithm** holds back a small packet while earlier data is unacknowledged. **Delayed ACK** makes the receiver wait briefly before acknowledging. If a sender does write, write, read, the second write waits for an ACK that the receiver is delaying.",
    explanation: "Send the message in a single write, or set `TCP_NODELAY` to turn Nagle's algorithm off. Many libraries already do: Go enables `TCP_NODELAY` on TCP connections by default.",
  },
  {
    id: "fc-net-quic-head-of-line",
    difficulty: "Hard",
    question: "HTTP/2 already multiplexes requests. Why does HTTP/3 move from TCP to QUIC?",
    answer: "TCP delivers bytes strictly in order, so one lost packet holds back every HTTP/2 stream on the connection, even unrelated ones. QUIC runs over UDP and tracks each stream separately, so a loss delays only the streams whose data was in that packet.",
    explanation: "QUIC also merges the transport and TLS 1.3 handshakes into one round trip, and its connection ids let a session survive a change from Wi-Fi to mobile. The gain shows mostly on lossy networks.",
  },
  {
    id: "fc-net-tls-zero-rtt-replay",
    difficulty: "Hard",
    question: "What is the danger of TLS 1.3 0-RTT data, and which requests should use it?",
    answer: "A returning client can send its request along with its first TLS message, saving a round trip. But an attacker who records that early data can send it again, and TLS itself doesn't guarantee the server will notice. Allow it only for requests that are safe to repeat, such as simple GETs.",
    explanation: "A replayed \"transfer money\" POST would be a real loss. A proxy that accepts early data can mark it with the `Early-Data: 1` header, and the server can answer 425 Too Early.",
  },
];

const goInternals: CardSpec[] = [
  {
    id: "fc-go-goroutine-vs-thread",
    difficulty: "Easy",
    question: "Why can a Go program run 100,000 goroutines when 100,000 OS threads would be a struggle?",
    answer: "A goroutine starts with a small stack, normally 2 KB, that grows when needed. The Go runtime schedules many goroutines onto a few OS threads, and switching between them happens in user space without a system call. OS threads reserve larger stacks and are switched by the kernel.",
    explanation: "Cheap isn't free. 100,000 idle goroutines still take around 200 MB of stack, and each may hold a connection or memory. Limit how many run at once when they use a scarce resource.",
  },
  {
    id: "fc-go-nil-map",
    difficulty: "Easy",
    question: "What happens when you read from, delete from and write to a nil map in Go?",
    answer: "Reading returns the zero value, and `delete` does nothing. Writing panics with \"assignment to entry in nil map\". Create the map first with `make(map[K]V)` or a literal.",
    explanation: "It often appears in a struct whose map field was never initialised. Nil slices behave differently: `append` works on a nil slice because it allocates a new array and returns it.",
  },
  {
    id: "fc-go-defer-evaluation",
    difficulty: "Easy",
    question: "When are the arguments of a deferred call evaluated, and in what order do deferred calls run?",
    answer: "Arguments are evaluated immediately, at the `defer` statement. The calls run when the surrounding function returns, last in, first out. To use a variable's final value, defer a closure that reads it.",
    explanation: "Deferred calls run when the function ends, not the loop iteration. Deferring `f.Close()` in a loop over thousands of files keeps them all open, so move the loop body into its own function.",
    codeSnippet: `x := 1
defer fmt.Println("arg", x)                  // prints 1
defer func() { fmt.Println("closure", x) }() // prints 2, runs first
x = 2`,
  },
  {
    id: "fc-go-loop-variable-1-22",
    difficulty: "Easy",
    question: "What changed about `for` loop variables in Go 1.22?",
    answer: "Each iteration now gets its own copy of the loop variable. Before, all iterations shared one variable, so closures or goroutines started in the loop often all saw the last value. The new behaviour applies when `go.mod` declares `go 1.22` or later.",
    explanation: "Because it depends on `go.mod`, a new compiler still builds an older module with the old meaning. The old workaround, writing `i := i` inside the loop, is harmless but no longer needed.",
  },
  {
    id: "fc-go-closed-channel",
    difficulty: "Easy",
    question: "What happens when you receive from, send to, or close an already closed channel?",
    answer: "Receiving never blocks: you get any buffered values first, then zero values with `ok` set to false. Sending panics. Closing it again panics too. So let the sender close the channel, and only when no one else will send.",
    explanation: "Because every receiver sees the close, closing a channel is a neat way to tell many goroutines to stop. `ctx.Done()` works this way. You don't have to close a channel for it to be garbage collected.",
  },
  {
    id: "fc-go-append-aliasing",
    difficulty: "Medium",
    question: "Why can `append` to one slice change the contents of another slice?",
    answer: "A slice is a pointer, a length and a capacity over a shared array. If `append` finds spare capacity, it writes into that same array, so another slice over it sees the change. If there is no room, it copies to a new array and the two slices separate.",
    explanation: "To force a copy, limit the capacity with a full slice expression, `a[:2:2]`, or use `slices.Clone`. The bug is hard to spot because it depends on capacity, not length.",
    codeSnippet: `a := []int{1, 2, 3, 4}
b := append(a[:2], 99)
fmt.Println(a) // [1 2 99 4]
fmt.Println(b) // [1 2 99]`,
  },
  {
    id: "fc-go-typed-nil-interface",
    difficulty: "Medium",
    question: "A Go function returns a nil `*MyErr` as an `error`. Why is `err != nil` true?",
    answer: "An interface value holds two things: a type and a value. It equals nil only when both are empty. Here the type is `*MyErr` and only the value is nil, so the interface itself isn't nil. Return a plain `nil` when there is no error.",
    explanation: "The usual cause is declaring `var e *MyErr` at the top of a function and returning `e` at the end. Declare it as `var err error` instead.",
    codeSnippet: `func find() error {
    var e *MyErr // nil pointer
    return e     // non-nil interface
}`,
  },
  {
    id: "fc-go-concurrent-map",
    difficulty: "Medium",
    question: "What happens if two goroutines write to the same Go map without a lock, and can `recover` save you?",
    answer: "It is a data race. The runtime often notices and stops the whole program with \"fatal error: concurrent map writes\". That is a fatal error, not a panic, so `recover` can't catch it. Protect the map with a mutex, or use `sync.Map` for suitable workloads.",
    explanation: "Detection is best effort, so a program that doesn't crash may still be corrupting data. Run tests with `go test -race`. `sync.Map` suits keys written once and read often, or goroutines using separate keys.",
  },
  {
    id: "fc-go-escape-analysis",
    difficulty: "Medium",
    question: "How does Go decide whether a variable lives on the stack or the heap?",
    answer: "The compiler runs **escape analysis**. If it can prove a value isn't used after its function returns, the value can stay on the stack, which costs almost nothing to free. If a pointer outlives the function, as with `return &t`, the value moves to the heap and the garbage collector must track it.",
    explanation: "`new` or `&` alone doesn't decide it. Run `go build -gcflags=-m` to see lines such as \"moved to heap: t\". Returning small structs by value often avoids the allocation.",
  },
  {
    id: "fc-go-goroutine-leak",
    difficulty: "Medium",
    question: "A handler starts a goroutine that sends its result on an unbuffered channel, but the handler times out and returns. What goes wrong?",
    answer: "Nobody will ever receive, so the goroutine blocks on the send forever. The runtime doesn't clean up blocked goroutines, so each timeout leaks one plus everything it references. Give the channel a buffer of 1, or also `select` on `ctx.Done()`.",
    explanation: "Leaks show up as a steadily rising goroutine count. The goroutine profile in `pprof` groups them by stack, so the blocked line stands out.",
  },
  {
    id: "fc-go-timers-1-23",
    difficulty: "Medium",
    question: "What did Go 1.23 change about `time.Timer`, `time.Ticker` and `time.After`?",
    answer: "Timers and tickers that nothing references can now be garbage collected even if they haven't fired or been stopped, so `time.After` in a loop no longer piles up memory. Also, after `Stop` or `Reset` returns, no stale tick from the old setting can be received.",
    explanation: "It applies when `go.mod` declares `go 1.23` or later. Before that, a `time.After(time.Hour)` in a busy `select` loop kept every timer alive for an hour, a well-known memory leak.",
  },
  {
    id: "fc-go-gmp-scheduler",
    difficulty: "Hard",
    question: "In Go's scheduler, what are G, M and P, and what happens when a P runs out of work?",
    answer: "G is a goroutine, M is an OS thread, and P is a processor slot that an M must hold to run Go code. There are `GOMAXPROCS` Ps, each with its own run queue. A P with nothing to do checks the global queue and network poller, then steals about half of another P's queue.",
    explanation: "Local queues avoid one contended global lock, and stealing keeps cores busy. Since Go 1.14 the runtime can also interrupt a goroutine that has run for about 10 ms, so a tight loop can't hog a P.",
  },
  {
    id: "fc-go-gogc-vs-gomemlimit",
    difficulty: "Hard",
    question: "How do `GOGC` and `GOMEMLIMIT` work together to control Go's garbage collector?",
    answer: "`GOGC` (default 100) sets how much the heap may grow before the next collection: 100 means roughly double the live data. `GOMEMLIMIT`, added in Go 1.19, is a soft cap on the runtime's total memory. As usage nears it, the collector runs more often, whatever `GOGC` says.",
    explanation: "In a container, set the limit a little below the container's memory limit to avoid being killed. If live data alone nears the limit, the program spends much of its CPU collecting instead of failing fast.",
  },
  {
    id: "fc-go-gomaxprocs-container",
    difficulty: "Hard",
    question: "A Go service limited to 2 CPUs runs on a 64-core machine. What did `GOMAXPROCS` default to before Go 1.25, and why was that bad?",
    answer: "It defaulted to 64, the number of cores the process could see, ignoring the container's CPU limit. Up to 64 threads could then burn the CPU quota in the first few milliseconds of each period, and the container was paused until the next one. Go 1.25 on Linux reads the cgroup limit.",
    explanation: "On older versions, set `GOMAXPROCS` yourself or use the `automaxprocs` library. The new default needs `go 1.25` in `go.mod`, and follows the CPU **limit**, not the request.",
  },
];

const rustInternals: CardSpec[] = [
  {
    id: "fc-rust-ownership-move",
    difficulty: "Easy",
    question: "In Rust, what happens to `s` after `let t = s;` when `s` is a `String`?",
    answer: "Ownership moves to `t`, and the compiler rejects any later use of `s`. Each value has one owner, and its memory is freed when that owner goes out of scope. A move copies only the pointer, length and capacity, not the text on the heap.",
    explanation: "One owner means one free, so there is no double free and no garbage collector. Types that implement `Copy`, such as `i32`, are duplicated instead, so the original stays usable. Use `.clone()` for a second `String`.",
  },
  {
    id: "fc-rust-borrowing-rules",
    difficulty: "Easy",
    question: "What are Rust's borrowing rules, and what kind of bug do they stop?",
    answer: "At any moment you can have either many shared references (`&T`) or exactly one mutable reference (`&mut T`) to a value, never both. References must also never outlive the value. This stops data races, and stops you changing a collection while something points into it.",
    explanation: "Example: holding `&v[0]` while calling `v.push(2)` doesn't compile, because the push may move the buffer and leave the reference dangling. A borrow ends at its last use, not at the end of the block.",
  },
  {
    id: "fc-rust-str-vs-string",
    difficulty: "Easy",
    question: "What is the difference between `String` and `&str`, and which should a function take as a parameter?",
    answer: "`String` owns text on the heap and can grow. `&str` is a borrowed view of text stored elsewhere: just a pointer and a length. Take `&str` when you only read the text. Take `String` when the function needs to keep it.",
    explanation: "`&String` converts to `&str` automatically, so a `&str` parameter accepts both owned strings and literals. The length is in bytes, not characters, because both types hold UTF-8.",
  },
  {
    id: "fc-rust-question-mark",
    difficulty: "Easy",
    question: "What does the `?` operator do on a `Result` in Rust?",
    answer: "If the result is `Ok`, `?` unwraps the value and carries on. If it is `Err`, it returns early from the function with that error, converting it to the function's error type through the `From` trait. The function must return a compatible type, such as `Result`.",
    explanation: "`?` passes the failure to the caller, while `unwrap()` panics. If the compiler says `?` couldn't convert the error, implement `From` for your error type. It also works on `Option`, returning `None` early.",
  },
  {
    id: "fc-rust-lifetimes",
    difficulty: "Medium",
    question: "What does a lifetime annotation such as `'a` do? Does it keep a value alive longer?",
    answer: "No. It changes nothing at run time. It describes how references relate, so the compiler can check them. In `fn longest<'a>(x: &'a str, y: &'a str) -> &'a str`, it says the result may point into either argument, so it is valid only while both are.",
    explanation: "Most signatures need no annotations because the compiler fills in the common cases. When a borrow won't live long enough, adding `'static` is rarely the fix. Return an owned value instead.",
  },
  {
    id: "fc-rust-refcell",
    difficulty: "Medium",
    question: "What does `RefCell<T>` do, and what is the price?",
    answer: "It lets you change a value through a shared reference by moving the borrow check from compile time to run time. If you call `borrow_mut()` while another borrow is still active, the program panics instead of failing to compile. It works within a single thread only.",
    explanation: "`Rc<RefCell<T>>` is the usual pattern for shared, changeable data in one thread. Across threads, use `Arc<Mutex<T>>`. If a panic isn't acceptable, `try_borrow_mut()` returns an error instead.",
  },
  {
    id: "fc-rust-send-vs-sync",
    difficulty: "Medium",
    question: "What do the `Send` and `Sync` traits mean in Rust?",
    answer: "`Send` means a value can be moved to another thread. `Sync` means it can be shared between threads by reference: `T` is `Sync` exactly when `&T` is `Send`. The compiler works them out from a type's fields and rejects unsafe sharing at compile time.",
    explanation: "`Rc` is neither, because its count isn't atomic. `RefCell<i32>` is `Send` but not `Sync`. That is why wrapping a `RefCell` in `Arc` doesn't let you share it: `Arc<T>` needs `T` to be both.",
  },
  {
    id: "fc-rust-generics-vs-dyn",
    difficulty: "Medium",
    question: "When would you use `dyn Trait` instead of a generic `T: Trait`?",
    answer: "With generics, the compiler makes a separate copy of the function for each type, so calls are direct and can be inlined, but the binary grows. `dyn Trait` keeps one copy and finds the method at run time through a table of function pointers. Use it for mixed types in one collection.",
    explanation: "A `Vec<Box<dyn Shape>>` can hold circles and squares together, while a `Vec<T>` holds one type. A `&dyn Trait` is two pointers wide: one to the data and one to the method table (vtable).",
  },
  {
    id: "fc-rust-integer-overflow",
    difficulty: "Medium",
    question: "What happens in Rust when a `u8` holding 255 has 1 added to it?",
    answer: "In a default debug build it panics. In a default release build the check is off and it wraps to 0. Say what you want instead: `checked_add` returns `None`, `saturating_add` stays at 255, and `wrapping_add` always wraps.",
    explanation: "Tests normally run in debug mode, so production can behave differently from what you tested. Wrapping is defined behaviour, not undefined as in signed C arithmetic. `overflow-checks = true` keeps the panic in release builds.",
  },
  {
    id: "fc-rust-lazy-futures",
    difficulty: "Medium",
    question: "You call an `async fn` in Rust but nothing happens. Why?",
    answer: "Calling it only builds a **future**, a value describing the work. Nothing runs until something polls it, normally through `.await` or by handing it to a runtime such as Tokio. A future that is dropped without being polled never runs any of its code.",
    explanation: "This differs from JavaScript, where calling an async function starts it at once. Awaiting two futures one after another therefore runs them in sequence. Use `join!` to run them concurrently.",
  },
  {
    id: "fc-rust-mutex-guard-across-await",
    difficulty: "Hard",
    question: "Why is it a problem to hold a `std::sync::MutexGuard` across an `.await`?",
    answer: "The task may pause at the `.await` with the lock still held. Other tasks that need the lock then block their whole thread, which can deadlock the runtime. The guard also isn't `Send`, so the future can't be spawned on a multi-threaded runtime. Release the guard before awaiting.",
    explanation: "Put the locked work in its own block, copy out what you need, then await. Use Tokio's async `Mutex` only when you truly must hold a lock while awaiting, because it is slower.",
  },
  {
    id: "fc-rust-pin",
    difficulty: "Hard",
    question: "What problem does `Pin` solve in Rust?",
    answer: "Rust normally may move any value in memory. The future of an `async fn` can hold a reference to one of its own local variables, and moving it would leave that reference dangling. `Pin<P>` promises the pointed-to value won't move again, which makes polling such a future safe.",
    explanation: "Types that don't care about being moved are `Unpin`, which covers most types, and `Pin` has no practical effect on them. You mostly meet it as `Box::pin(fut)` or the `pin!` macro.",
  },
];

const withCategory = (category: FlashcardCategory, cards: CardSpec[]): Flashcard[] =>
  cards.map((card) => ({ ...card, category }));

export const SYSTEMS_FLASHCARDS: Flashcard[] = [
  ...withCategory("Operating Systems", operatingSystems),
  ...withCategory("Computer Networks", computerNetworks),
  ...withCategory("Go Internals", goInternals),
  ...withCategory("Rust Internals", rustInternals),
];
