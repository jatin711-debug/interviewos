import type { CSModule } from "./types";

const py = (strings: TemplateStringsArray, ...values: unknown[]) => String.raw(strings, ...values).replace(/^\n/, "");

export const OS_GUIDES: CSModule[] = [
  {
    id: "processes-threads-scheduling",
    title: "Processes, threads and scheduling",
    category: "Operating systems",
    summary: "How one computer runs many programs at once: what a process and a thread are, and how the operating system decides which one gets the CPU next.",
    guide: {
      level: "Beginner",
      analogy: "Think of a restaurant kitchen. Each restaurant (a process) has its own kitchen and its own ingredients. The cooks inside one kitchen (threads) share the same ingredients, so they work together easily, but they can also get in each other's way. The scheduler is the manager deciding which cook gets the stove next.",
      explain: [
        "A **process** is a running program. The **operating system** (OS) gives each process its own private memory, plus a list of the files and network connections it has open. One process cannot read or damage another one's memory by accident, so a crash in one program normally leaves the others running.",
        "A **thread** is one line of execution inside a process. Every process starts with one thread and can create more. Each thread has its own **stack**, which holds its function calls and local variables. All threads of a process share the **heap**, which is the memory used for longer-lived objects. Sharing makes threads quick to talk to each other, and also makes mistakes between them possible.",
        "A **CPU core** runs one thread at a time (some cores can run two, called hyper-threading). A laptop has a handful of cores and hundreds of threads, so the threads must take turns. The part of the OS that picks who runs next is the **scheduler**.",
        "At any moment a thread is in one of three states. It is **running** on a core, **ready** and waiting for a core, or **blocked**, which means it is waiting for something such as a disk read or a network reply. A blocked thread uses no CPU time. That is why a server can hold many waiting threads while its CPU is almost idle.",
        "Stopping one thread and starting another is a **context switch**. The OS saves the first thread's registers (the small storage slots inside the CPU) and loads the second one's. The switch costs time itself, and the new thread often starts slowly because the CPU's caches still hold the old thread's data.",
        "Most schedulers are **preemptive**: they can interrupt a thread that has run long enough. The simplest such policy is **round robin**, where each ready thread gets a short **time slice** and then goes to the back of the queue. A short slice makes programs feel responsive but causes more context switches. Linux uses a more careful policy that also tracks how much CPU time each thread has already had.",
      ],
      example: {
        title: "Two schedulers sharing one CPU",
        language: "python",
        code: py`
from collections import deque

def simulate(jobs, slice_ms):
    """Share one CPU between jobs that are all ready at time 0."""
    ready = deque(jobs.items())              # (name, CPU time still needed)
    clock, timeline = 0, ""
    first_run, finished = {}, {}
    while ready:
        name, left = ready.popleft()
        first_run.setdefault(name, clock)
        used = min(slice_ms, left)           # run until the slice ends or the job is done
        clock += used
        timeline += name * used              # one letter per millisecond
        if left > used:
            ready.append((name, left - used))   # preempted: back of the queue
        else:
            finished[name] = clock
    return timeline, first_run, finished

jobs = {"A": 8, "B": 3, "C": 2}              # one long job arrives before two short ones

for label, slice_ms in [("Run each job to the end", 100), ("Round robin, 2 ms slices", 2)]:
    timeline, first_run, finished = simulate(jobs, slice_ms)
    switches = sum(a != b for a, b in zip(timeline, timeline[1:]))
    print(label)
    print("  timeline: ", timeline)
    print("  first run:", first_run)
    print("  finished: ", finished)
    print("  switches: ", switches)
`,
        output: `Run each job to the end
  timeline:  AAAAAAAABBBCC
  first run: {'A': 0, 'B': 8, 'C': 11}
  finished:  {'A': 8, 'B': 11, 'C': 13}
  switches:  2
Round robin, 2 ms slices
  timeline:  AABBCCAABAAAA
  first run: {'A': 0, 'B': 2, 'C': 4}
  finished:  {'C': 6, 'B': 9, 'A': 13}
  switches:  5`,
        notes: [
          "The timeline prints one letter per millisecond, so `AABB` means A ran for 2 ms and then B ran for 2 ms.",
          "Without preemption, C needs only 2 ms of work but waits 11 ms to start, because it is stuck behind the long job.",
          "With round robin, C starts at 4 ms and is done at 6 ms. B also finishes earlier, at 9 ms instead of 11.",
          "The gain is not free. A finishes at 13 ms instead of 8, and there are 5 switches instead of 2. The simulation treats a switch as costing nothing; on a real CPU, each one takes time away from useful work.",
        ],
      },
      mistakes: [
        "Adding threads to speed up work that is limited by the CPU. Once every core is busy, extra threads only add context switches. Use about as many busy threads as there are cores.",
        "Thinking that more threads always means more parallel work. In standard CPython builds, a lock called the GIL lets only one thread run Python code at a time, so CPU-heavy Python code usually uses several processes instead.",
        "Creating a new thread for every request with no upper limit. Each thread needs memory for its stack. Use a **thread pool**, which is a fixed group of threads that take jobs from a queue.",
      ],
      takeaways: [
        "A process owns memory; threads run inside it and share that memory.",
        "A blocked thread uses no CPU time.",
        "Short time slices improve response time and cost more context switches.",
        "Threads help most when the work spends its time waiting; CPU-heavy work needs more cores.",
      ],
    },
    keyConcepts: [
      { term: "Context switch", definition: "Saving one thread's CPU state and loading another's, so a core can change what it runs.", interviewSignificance: "Explains why thousands of busy threads can be slower than a small pool." },
      { term: "I/O-bound and CPU-bound", definition: "I/O-bound work mostly waits for disks or networks. CPU-bound work mostly calculates.", interviewSignificance: "Say which one you have before choosing threads, processes or an event loop." },
      { term: "fork and copy-on-write", definition: "On Linux, `fork` makes a copy of a process. Parent and child share the same physical memory until one of them writes to it; only then is that piece copied.", interviewSignificance: "Explains why starting a child of a large process does not immediately double memory use." },
      { term: "Starvation", definition: "A ready thread that never gets a turn because others are always chosen first.", interviewSignificance: "The usual weakness of strict priority scheduling. Raising a thread's priority as it waits is one fix." },
    ],
    mermaidDiagram: `flowchart LR
    N["New"] --> R["Ready"]
    R -->|"scheduler picks it"| X["Running"]
    X -->|"time slice ends"| R
    X -->|"waits for disk or network"| B["Blocked"]
    B -->|"data arrives"| R
    X --> E["Finished"]`,
    interviewQuestions: [
      {
        question: "What is the difference between a process and a thread, and when would you pick each?",
        answer: "A process has its own private memory. Threads live inside a process and share its heap and open files, while each keeps its own stack. Threads are cheaper to create and can pass data just by sharing an object, but shared data needs locks, and one bad memory access can bring down the whole process. Processes are isolated, so a crash stays contained, but they must exchange data through pipes, sockets or shared memory, which costs more. I would use threads for work that shares a lot of state or mostly waits on I/O, and processes when I want isolation, or for CPU-heavy work in standard Python, where the GIL stops threads from running Python code in parallel.",
      },
      {
        question: "A server has 8 cores. How many worker threads should it run?",
        answer: "It depends on what the workers do. If they only calculate, about 8 is right, because more threads than cores just adds context switches. If they mostly wait, more threads are useful, since a waiting thread leaves its core free. A common starting estimate is cores multiplied by (1 + wait time / compute time). If each request waits 90 ms on a database and computes for 10 ms, that gives 8 × 10, or 80. I would treat this as a first guess and then load test, because the real limit might be the database's connection count, not the CPU. A bigger pool gives more throughput up to that point, and after it only longer queues and more memory use.",
      },
    ],
  },
  {
    id: "os-memory-mmap",
    title: "Virtual memory, paging and mmap",
    category: "Operating systems",
    summary: "How the operating system gives every program its own view of memory, keeps recently used file data in RAM, and lets a program read a file as if it were an array.",
    guide: {
      level: "Intermediate",
      analogy: "Imagine a reader at a small desk in a huge library. The catalogue lists every page of every book, but only a few pages fit on the desk. When the reader needs a page that is not there, a librarian fetches it, and puts an old page back to make room. The catalogue is virtual memory, and the desk is RAM.",
      explain: [
        "Programs do not use real memory addresses. Each process sees **virtual memory**, a private range of addresses that looks like it belongs to that process alone. The CPU and the OS translate each virtual address into a **physical address** in RAM. This keeps processes apart, and lets them ask for more memory than they are using right now.",
        "Translation works in fixed-size blocks. A block of virtual memory is a **page**, commonly 4 KB on Linux servers. The matching block of RAM is a **frame**. The **page table** records which frame holds each page. Looking it up takes several memory reads, so the CPU keeps recent translations in a small cache called the **TLB** (translation lookaside buffer).",
        "A page can be valid but not in RAM yet. Touching it causes a **page fault**: the CPU stops the program and asks the OS to sort it out. In a **minor fault** no disk read is needed. For example, the OS just hands over a fresh zeroed frame, or links to file data that is already in RAM. A **major fault** has to read from disk, which is far slower than a RAM access.",
        "The OS uses spare RAM as the **page cache**, which holds recently used file data. An ordinary `read()` copies bytes from the page cache into your program's buffer. `write()` normally copies into the page cache and returns; the disk is updated later. When RAM runs short, the OS **evicts** pages, preferring ones that have not been used lately. Changed pages must be written to disk first.",
        "**mmap** (memory map) connects a file to a range of virtual addresses. Nothing is loaded at first. When you touch a byte, a page fault brings its page in, and after that it is an ordinary memory access with no `read()` call and no second copy. Several processes can map the same file and share one copy in RAM.",
        "The price of `mmap` is control. Any access to mapped memory may stop the thread for a disk read, and the program cannot easily see when that will happen or do other work meanwhile. A disk error arrives as a signal instead of a return value. LMDB is built on `mmap`, while many databases, such as PostgreSQL, manage their own buffer of data pages and use normal reads and writes.",
      ],
      example: {
        title: "Counting page faults with too little memory",
        language: "python",
        code: py`
from collections import OrderedDict

PAGE_SIZE = 4096

class Memory:
    """A few frames of RAM. The least recently used page is evicted first."""
    def __init__(self, frames):
        self.frames = frames
        self.loaded = OrderedDict()              # page numbers, oldest use first
        self.faults = 0

    def read(self, address):
        page, offset = divmod(address, PAGE_SIZE)   # which page, and where inside it
        where = f"page {page}, byte {offset}"
        if page in self.loaded:
            self.loaded.move_to_end(page)        # now the most recently used
            return f"{where}: already in RAM"
        self.faults += 1
        evicted = ""
        if len(self.loaded) == self.frames:      # no free frame left
            old, _ = self.loaded.popitem(last=False)
            evicted = f", evicts page {old}"
        self.loaded[page] = True
        return f"{where}: page fault{evicted}"

memory = Memory(frames=2)
for address in [0, 100, 4096, 8200, 50]:
    print(f"read {address:>4} ->", memory.read(address))

# Loop over the same 4 pages 100 times, with enough RAM and then one frame short.
for frames in (4, 3):
    memory = Memory(frames)
    for _ in range(100):
        for page in range(4):
            memory.read(page * PAGE_SIZE)
    print(f"{frames} frames: {memory.faults} faults in 400 reads")
`,
        output: `read    0 -> page 0, byte 0: page fault
read  100 -> page 0, byte 100: already in RAM
read 4096 -> page 1, byte 0: page fault
read 8200 -> page 2, byte 8: page fault, evicts page 0
read   50 -> page 0, byte 50: page fault, evicts page 1
4 frames: 4 faults in 400 reads
3 frames: 400 faults in 400 reads`,
        notes: [
          "Address 100 is on the same page as address 0, so the second read needs no fault. Loading works in whole pages, which is why reading nearby data is cheap.",
          "Address 8200 is byte 8 of page 2. Both frames are full, so page 0, the one used longest ago, is evicted. The next read needs page 0 again and faults.",
          "With 4 frames, the loop faults 4 times in total. With 3 frames it faults on all 400 reads, because each page is evicted just before it is needed again.",
          "The set of pages a program is actively using is its **working set**. Losing one frame of it can turn fast code into constant disk reads, which is called **thrashing**. Real systems use cheaper approximations of least recently used, but the effect is the same.",
        ],
      },
      mistakes: [
        "Saying `mmap` is always faster than `read()`. It avoids a copy and a system call per read, but page faults have their own cost. For one pass over a large file, plain reads with a decent buffer are often just as good. Measure your own case.",
        "Assuming data is safe on disk once `write()` returns, or once mapped memory has been changed. It may only be in the page cache. Use `fsync` for files and `msync` for mappings, and check for errors.",
        "Reading low \"free\" memory on Linux as a leak. RAM used by the page cache can be taken back when programs need it, so look at the \"available\" figure instead.",
      ],
      takeaways: [
        "Each process sees private virtual addresses, translated to RAM one page at a time.",
        "A minor fault is fixed without the disk; a major fault waits for it.",
        "Spare RAM holds file data in the page cache.",
        "Performance drops sharply once the working set no longer fits in RAM.",
      ],
    },
    keyConcepts: [
      { term: "TLB", definition: "A small cache inside the CPU that remembers recent virtual-to-physical translations.", interviewSignificance: "Jumping randomly around a large data set misses the TLB often, which adds a table lookup to many accesses. Larger pages (huge pages) reduce this." },
      { term: "Minor and major faults", definition: "A minor fault is resolved from RAM. A major fault needs data from disk or swap.", interviewSignificance: "A rise in major faults is a good clue when a data-heavy service suddenly gets slow." },
      { term: "Dirty page", definition: "A page changed in RAM but not yet written to disk.", interviewSignificance: "The reason `fsync` exists, and why databases write a log before reporting a commit." },
    ],
    mermaidDiagram: `flowchart TD
    A["Program reads an address"] --> B{"Translation in TLB?"}
    B -->|"yes"| M["Read from RAM"]
    B -->|"no"| C{"Page table says it is in RAM?"}
    C -->|"yes"| M
    C -->|"no: page fault"| D{"Data already in page cache?"}
    D -->|"yes: minor fault"| F["Update the page table"]
    D -->|"no: major fault"| E["Read it from disk"]
    E --> F
    F --> M`,
    interviewQuestions: [
      {
        question: "What happens when a program reads a memory address?",
        answer: "The address is virtual, so the CPU first translates it. It checks the TLB, a small cache of recent translations. On a miss it walks the page table in memory. If the page table points to a frame in RAM, the read goes ahead. If not, the CPU raises a page fault and the OS takes over. If the address is not valid for this process, the OS sends a segmentation fault. If it is valid, the OS finds a frame, evicting another page if needed, fills it with zeros or with data from the page cache or disk, updates the page table and restarts the instruction. The trade-off is that programs get isolation and lazy loading, but one innocent-looking read can take a disk access.",
      },
      {
        question: "When would you use mmap instead of read, and when would you avoid it?",
        answer: "I would use mmap for a large read-mostly file with random access, such as a lookup index shared by several processes. The processes share one copy in the page cache, and hot pages are read with no system call and no extra copy. I would avoid it when I need control over latency. Touching a page that is not loaded blocks that thread on disk, and I can't easily make it asynchronous. Errors are also harder: a failed read, or a file that was shortened by someone else, shows up as a SIGBUS signal, not an error code. For streaming through a file once, normal buffered reads are simpler and usually fast enough.",
      },
    ],
  },
  {
    id: "locks-races-deadlocks",
    title: "Locks, race conditions and deadlocks",
    category: "Operating systems",
    summary: "What goes wrong when two threads change the same data, how locks prevent it, and how locks themselves can leave a program stuck forever.",
    guide: {
      level: "Intermediate",
      analogy: "Two people share a whiteboard with a number on it. Both read 10, both add one in their head, and both write 11. One update is lost. A single marker pen fixes that: only the person holding the pen may read and write. But if each person holds one of two pens and refuses to let go until they get the other, nobody ever writes again.",
      explain: [
        "A **race condition** is a bug where the result depends on the order in which threads happen to run. The classic case is **read, change, write**. `balance = balance + 1` looks like one action, but the thread reads the old value, adds one, and stores the result. Another thread can run between those steps.",
        "The piece of code that must not be interrupted by another thread using the same data is a **critical section**. A **lock**, also called a **mutex** (short for mutual exclusion), protects it. A thread **acquires** the lock before the section and **releases** it after. Any other thread that tries to acquire it waits.",
        "A lock only works if every piece of code that touches the data uses the same lock. It does not attach itself to the data; it is an agreement between the threads. Reading usually needs the lock too, or a reader may see a half-finished update.",
        "For one simple number there is a lighter tool. An **atomic operation** is a read-change-write step that the CPU guarantees cannot be split, such as an atomic add. It is good for counters. Once two or more values must change together, use a lock.",
        "A **deadlock** happens when threads wait for each other in a circle. Four conditions must all hold: only one thread can hold each lock, threads keep the locks they have while waiting for more, a lock cannot be taken away by force, and the waiting forms a circle. Break any one and deadlock is impossible.",
        "The usual fix is **lock ordering**: decide one order for all locks, such as lowest account number first, and always acquire them in that order. Then a circle cannot form. Other options are acquiring with a timeout and starting again, or letting a detector find the circle and cancel one participant. PostgreSQL and MySQL's InnoDB engine both detect deadlocks and roll back one transaction.",
      ],
      example: {
        title: "A lost update, then a deadlock found as a cycle",
        language: "python",
        code: py`
def add_one(account):
    seen = account["balance"]            # read
    yield                                # the other thread gets the CPU here
    account["balance"] = seen + 1        # write, using an old value

account = {"balance": 0}
first, second = add_one(account), add_one(account)
for thread in (first, second, first, second):
    next(thread, None)                   # run one step of this thread
print("two threads added 1, balance is", account["balance"])

def is_stuck(start, waits_for):
    """Follow 'waits for' arrows. Coming back to the start means a cycle."""
    name = waits_for.get(start)
    while name and name != start:
        name = waits_for.get(name)
    return name == start

def run(plans):
    todo = {name: list(locks) for name, locks in plans.items()}
    owner, waits_for = {}, {}            # lock -> thread, thread -> thread
    while todo:
        for name in list(todo):          # each thread tries one lock per turn
            lock = todo[name][0]
            if lock in owner:
                waits_for[name] = owner[lock]
                print(f"  {name} waits for lock {lock}, held by {owner[lock]}")
                if is_stuck(name, waits_for):
                    return "deadlock"
                continue
            waits_for.pop(name, None)
            owner[lock] = name
            todo[name].pop(0)
            print(f"  {name} takes lock {lock}")
            if not todo[name]:           # has every lock: do the work, release all
                del todo[name]
                owner = {l: t for l, t in owner.items() if t != name}
                print(f"  {name} finishes and releases its locks")
    return "both finished"

print("opposite order:")
print(" ", run({"T1": ["A", "B"], "T2": ["B", "A"]}))
print("same order:")
print(" ", run({"T1": ["A", "B"], "T2": ["A", "B"]}))
`,
        output: `two threads added 1, balance is 1
opposite order:
  T1 takes lock A
  T2 takes lock B
  T1 waits for lock B, held by T2
  T2 waits for lock A, held by T1
  deadlock
same order:
  T1 takes lock A
  T2 waits for lock A, held by T1
  T1 takes lock B
  T1 finishes and releases its locks
  T2 takes lock A
  T2 takes lock B
  T2 finishes and releases its locks
  both finished`,
        notes: [
          "`yield` stands for the moment the scheduler switches threads. Both threads read 0 before either writes, so both write 1 and one update is lost.",
          "In the first run, T1 holds A and wants B, while T2 holds B and wants A. `waits_for` then has an arrow from T1 to T2 and one from T2 to T1.",
          "`is_stuck` follows those arrows and gets back to where it started. That circle is the deadlock. Many databases look for the same thing.",
          "In the second run both threads want A first. T2 has to wait, but it holds nothing that T1 needs, so T1 finishes and then T2 does.",
        ],
      },
      mistakes: [
        "Assuming one line of code is one step. `count += 1` in Python, Java or Go is still a read, an add and a write. Use a lock, or an atomic type where the language has one.",
        "Holding a lock during slow work such as a network call. Every other thread queues behind it. Copy what you need, release the lock, then do the slow part.",
        "\"Fixing\" a race by adding a sleep. That only changes the timing, so the bug becomes rarer and harder to find. Use a tool such as Go's race detector (`go test -race`) to find unprotected access.",
        "Checking and then acting in two separate locked sections. The value can change in between, so do both under one lock.",
      ],
      takeaways: [
        "A race condition means the result depends on timing.",
        "Every access to shared data must use the same lock.",
        "Take several locks in one fixed order to prevent deadlock.",
        "Keep critical sections short, and keep slow I/O out of them.",
      ],
    },
    keyConcepts: [
      { term: "Data race", definition: "Two threads access the same memory at the same time, at least one writes, and nothing coordinates them.", interviewSignificance: "Narrower than a race condition. Code with correct locks around each step can still have a race condition between the steps." },
      { term: "Semaphore", definition: "A counter that lets up to N threads through at once.", interviewSignificance: "The right tool for limits, such as at most 10 downloads at a time. A mutex allows only one." },
      { term: "Read-write lock", definition: "Allows many readers at once, or one writer alone.", interviewSignificance: "Helps when reads are long and writes are rare. For very short sections, a plain mutex can be faster." },
      { term: "Condition variable", definition: "Lets a thread release a lock and sleep until another thread signals that something changed.", interviewSignificance: "Used to build blocking queues. Always re-check the condition in a loop after waking." },
    ],
    mermaidDiagram: `flowchart LR
    T1["Thread 1"] -->|"waits for"| B["Lock B"]
    B -->|"held by"| T2["Thread 2"]
    T2 -->|"waits for"| A["Lock A"]
    A -->|"held by"| T1`,
    interviewQuestions: [
      {
        question: "What conditions are needed for a deadlock, and how do you prevent one?",
        answer: "Four conditions must hold together: mutual exclusion, hold and wait, no preemption, and circular wait. Removing any one prevents deadlock. In practice I remove circular wait by giving all locks a fixed order. For a money transfer, I would always lock the account with the smaller id first, whichever direction the money goes. That is simple and costs almost nothing, but everyone has to follow it, which gets hard in a large codebase. When I can't know the locks in advance, I use a timeout: if a lock isn't acquired in time, release everything, wait a random moment and retry. That recovers without global rules, but wastes work under heavy contention. Databases usually detect the cycle and abort one transaction, so callers must be ready to retry.",
      },
      {
        question: "Two requests buy the last item in stock at the same time. How do you stop overselling?",
        answer: "The bug is checking the stock and reducing it as two separate steps. I would make them one step in the database: update the row, subtracting one, only where the quantity is above zero, and then check that exactly one row changed. If none did, the item is sold out. A lock inside the application isn't enough once there are several servers, because each has its own memory. The alternative is `SELECT ... FOR UPDATE`, which locks the row while the application makes a longer decision. That is more flexible, but holds the lock longer, so one popular item becomes a queue. I'd start with the single conditional update.",
      },
    ],
  },
  {
    id: "file-io-event-loops",
    title: "File descriptors, blocking I/O and event loops",
    category: "Operating systems",
    summary: "How programs ask the operating system for data, and how a single thread can look after thousands of connections by waiting for all of them at once.",
    guide: {
      level: "Advanced",
      analogy: "A waiter could take one table's order, stand in the kitchen until the food is ready, and only then visit the next table. A better waiter takes every order, then listens for the kitchen bell and carries out whatever is ready. An event loop is the second waiter. It works well as long as no single table keeps the waiter talking.",
      explain: [
        "A program cannot touch the disk or the network card directly. It asks the **kernel**, the core of the operating system, through a **system call** (syscall) such as `open`, `read` or `write`. The CPU switches into a protected mode, the kernel does the work, and control returns to the program. This costs more than a normal function call, so programs use buffers to read larger pieces less often.",
        "When you open a file or a network connection on Linux or macOS, the kernel gives back a small number called a **file descriptor**. It is a ticket for that open item. Numbers 0, 1 and 2 are normally standard input, output and error. Files, pipes and **sockets** (network connections) all use descriptors, so the same `read` call works on each.",
        "By default, reading from a socket is **blocking**: if no data has arrived, the thread is put to sleep until some does. This is simple to write, but each waiting connection then needs a thread of its own. In **non-blocking** mode the call returns at once, and if there is nothing to read it reports an error (`EAGAIN` on Linux) that means \"try again later\".",
        "Asking thousands of sockets again and again would waste the CPU. **I/O multiplexing** solves this: the program gives the kernel a list of descriptors and sleeps until at least one is ready. Linux offers **epoll** for this, and macOS and the BSDs offer **kqueue**. With epoll the kernel remembers the list, so each wait returns only the ready ones.",
        "An **event loop** is built on top of that. It waits for ready descriptors, runs the small piece of code (a **callback** or a paused `async` function) that belongs to each, then waits again. Node.js, Python's `asyncio` and nginx work this way. One thread can serve many connections, provided each piece of code is short.",
        "Ordinary disk files do not fit this model on Linux: they always count as ready, and a read can still wait for the disk. So event-loop programs usually hand file reads to a small thread pool. Linux also has **io_uring**, where the program queues up requests and collects the results later, for files as well as sockets.",
      ],
      example: {
        title: "A tiny event loop, with a fast and a slow handler",
        language: "python",
        code: py`
# (time the bytes arrive in ms, file descriptor, bytes). fd 5 sends its request in two parts.
ARRIVALS = [(1, 5, "GET /ap"), (2, 6, "GET /b\n"), (4, 5, "ples\n"), (9, 7, "GET /c\n")]

class Kernel:
    """Stands in for the OS: it knows which descriptors have bytes waiting."""
    def __init__(self):
        self.clock, self.coming, self.arrived = 0, list(ARRIVALS), {}

    def collect(self):
        while self.coming and self.coming[0][0] <= self.clock:
            _, fd, data = self.coming.pop(0)
            self.arrived[fd] = self.arrived.get(fd, "") + data

    def wait(self):                              # plays the part of epoll_wait
        self.collect()
        if not self.arrived and self.coming:
            self.clock = self.coming[0][0]       # nothing ready: sleep until something is
            self.collect()
        return list(self.arrived)

    def read(self, fd):
        return self.arrived.pop(fd)

def serve(handler_ms):
    kernel, partial = Kernel(), {}
    while ready := kernel.wait():
        for fd in ready:
            partial[fd] = partial.get(fd, "") + kernel.read(fd)
            if partial[fd].endswith("\n"):       # a full line is a full request
                kernel.clock += handler_ms       # nobody else is served during this time
                request = partial.pop(fd).strip()
                print(f"  {kernel.clock:>2} ms  fd {fd}  answered {request}")
            else:
                print(f"  {kernel.clock:>2} ms  fd {fd}  has {partial[fd]!r}, needs more")

print("handler takes 0 ms")
serve(0)
print("handler takes 6 ms")
serve(6)
`,
        output: `handler takes 0 ms
   1 ms  fd 5  has 'GET /ap', needs more
   2 ms  fd 6  answered GET /b
   4 ms  fd 5  answered GET /apples
   9 ms  fd 7  answered GET /c
handler takes 6 ms
   1 ms  fd 5  has 'GET /ap', needs more
   8 ms  fd 6  answered GET /b
  14 ms  fd 5  answered GET /apples
  20 ms  fd 7  answered GET /c`,
        notes: [
          "One thread serves three connections. It never waits for one descriptor in particular; `wait` returns whichever ones have data.",
          "At 1 ms, fd 5 has sent only half its request. The loop keeps the part in `partial` and moves on, so fd 6 is answered at 2 ms.",
          "With a 6 ms handler, answers come at 8, 14 and 20 ms. The rest of fd 5's request arrived at 4 ms, but the loop was busy until 8 ms.",
          "That is what \"blocking the event loop\" means. One slow piece of code delays every connection, not just its own.",
        ],
      },
      mistakes: [
        "Doing slow work inside the loop: a big calculation, `time.sleep`, or a database driver that blocks. Move it to a thread or process pool, or use an async library.",
        "Assuming one `read` returns one whole message. A socket delivers a stream of bytes in pieces of any size, so collect them until you have a complete message.",
        "Forgetting to close descriptors. Each process has a limit, and reaching it gives \"too many open files\". Use `with` in Python or `defer` in Go.",
      ],
      takeaways: [
        "A file descriptor is a number standing for an open file, pipe or socket.",
        "Blocking I/O needs a thread per waiting connection; an event loop waits for all of them at once.",
        "epoll says which descriptors are ready. Your program still does the reading.",
        "Never block the event loop.",
      ],
    },
    keyConcepts: [
      { term: "System call", definition: "A request from a program to the kernel, such as `read` or `write`.", interviewSignificance: "Explains why reading a file one byte at a time without a buffer is slow." },
      { term: "Level-triggered and edge-triggered", definition: "Level-triggered epoll reports a descriptor as long as data remains. Edge-triggered reports it only when new data arrives.", interviewSignificance: "In edge-triggered mode you must read until `EAGAIN`, or leftover data may sit unnoticed." },
      { term: "Backpressure", definition: "Slowing the sender down when the receiver can't keep up.", interviewSignificance: "Without it, an event-loop server that writes to a slow client keeps buffering until it runs out of memory." },
      { term: "Ready and complete", definition: "epoll tells you an operation can start without waiting. io_uring tells you an operation has finished.", interviewSignificance: "A clear way to explain what io_uring changes." },
    ],
    mermaidDiagram: `flowchart LR
    W["Wait for ready descriptors"] --> R["Read what has arrived"]
    R --> Q{"Whole request?"}
    Q -->|"no"| K["Keep the part"]
    Q -->|"yes"| H["Run a short handler"]
    K --> W
    H --> W`,
    interviewQuestions: [
      {
        question: "How can Node.js or nginx handle thousands of connections with so few threads?",
        answer: "Most connections are idle at any moment, waiting for a client or a database. Instead of giving each one a sleeping thread, the server puts its sockets in non-blocking mode and registers them with the kernel, using epoll on Linux. One thread then sleeps until some socket is ready, handles just those, and goes back to waiting. That saves the memory of thousands of stacks and many context switches. The trade-off is that the handlers must be short and must not block, because one slow handler delays every other connection. So CPU-heavy work goes to a worker pool, and to use several cores you run several processes or loops. nginx, for example, runs multiple worker processes, each with its own loop.",
      },
      {
        question: "Would you choose one thread per request or an event loop for a new service?",
        answer: "With one thread per request, the code reads top to bottom, a slow request doesn't hold up the others, and debugging is easy. It works well up to hundreds or a few thousand connections at once, depending on stack memory. An event loop suits many mostly idle connections, such as chat or a proxy, but every library has to be non-blocking and one slow callback hurts everybody. For a typical internal API I would start with a thread pool. If I needed many long-lived connections, I'd use an event loop, or a language like Go, whose runtime uses epoll underneath while the code still looks blocking.",
      },
    ],
  },
];
