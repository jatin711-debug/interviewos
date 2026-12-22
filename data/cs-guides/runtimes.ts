import type { CSModule } from "./types";

const source = (strings: TemplateStringsArray, ...values: unknown[]) => String.raw(strings, ...values).replace(/^\n/, "");

export const RUNTIME_GUIDES: CSModule[] = [
  {
    id: "garbage-collection",
    title: "Garbage collection: how languages free memory",
    category: "Language runtimes",
    summary: "What the stack and the heap are, how a language knows when an object is no longer needed, and how Python, Go and Java each clean up.",
    guide: {
      level: "Intermediate",
      analogy: "Picture a shared fridge. One rule is to put a counter on every box and throw it out when nobody claims it any more. Another is to walk round once a week, ask everyone what they still want, and bin the rest. The first is reference counting, the second is tracing. Counting fails when two boxes only claim each other.",
      explain: [
        "A program keeps data in two places. The **stack** holds the local variables of running functions. A function's part is added when it is called and removed when it returns, so cleanup is automatic and almost free. The **heap** holds objects that must outlive the function that made them, or that are too large for the stack. Something has to decide when each heap object can be freed.",
        "In C the programmer decides. Freeing too early gives a **use-after-free** bug, and forgetting gives a **memory leak**. A **garbage collector** (GC) decides automatically: it frees objects the program can no longer reach. The code is safer, but the GC takes some CPU time and memory.",
        "**Reference counting** stores a number with each object: how many references point to it. When the number drops to zero, the object is freed at once. This spreads the work out and is predictable. The weak spot is a **cycle**: if A points to B and B points to A, both counts stay above zero even when nothing else can reach them.",
        "**Tracing** starts from the **roots**, which are global variables and the local variables of running functions. It follows every reference and marks each object it reaches. Whatever is unmarked is garbage. **Mark and sweep** then frees the garbage in place. A **copying** or **compacting** collector moves the survivors together instead, which leaves the free space in one piece. Tracing handles cycles, but objects are freed later, not immediately.",
        "The simplest tracing collector stops the program while it works, called a **stop-the-world pause**. A **concurrent** collector does most of the work while the program runs, with only short pauses. **Generational** collectors use the fact that most objects die young: they check new objects often and old ones rarely.",
        "CPython uses reference counting, plus a tracing collector (the `gc` module) that looks for cycles. Go uses a concurrent mark-and-sweep collector that is not generational and does not move heap objects. Its compiler also keeps values on the stack when it can prove that is safe, called **escape analysis**. Java's HotSpot JVM offers several collectors. The usual default, G1, is generational, moves objects and lets you set a pause-time goal, while ZGC aims for very short pauses.",
      ],
      example: {
        title: "Counting misses a cycle that tracing finds",
        language: "python",
        code: source`
class Heap:
    """A toy heap: each object is a name with a list of the objects it points to."""
    def __init__(self, objects, roots):
        self.objects = objects
        self.roots = set(roots)              # variables the program can still use

    def count(self, name):
        from_objects = sum(refs.count(name) for refs in self.objects.values())
        return from_objects + (name in self.roots)

    def free_by_counting(self):
        freed = []
        while dead := [name for name in self.objects if self.count(name) == 0]:
            for name in dead:
                del self.objects[name]       # its references go too, so others may reach 0
            freed += dead
        return freed

    def mark_and_sweep(self):
        marked, todo = set(), list(self.roots)
        while todo:                          # mark: follow every reference from the roots
            name = todo.pop()
            if name not in marked:
                marked.add(name)
                todo += self.objects[name]
        garbage = [name for name in self.objects if name not in marked]
        for name in garbage:                 # sweep: free whatever was not reached
            del self.objects[name]
        return garbage

heap = Heap(
    {"app": ["config"], "config": [], "order": ["items"], "items": [],
     "parent": ["child"], "child": ["parent"]},
    roots=["app", "order", "parent"],
)
print("freed while everything is in use:", heap.free_by_counting())

heap.roots -= {"order", "parent"}            # those two variables go out of scope
print("counts now:", {name: heap.count(name) for name in heap.objects})
print("freed by counting:", heap.free_by_counting())
print("freed by tracing: ", heap.mark_and_sweep())
print("still alive:", list(heap.objects))
`,
        output: `freed while everything is in use: []
counts now: {'app': 1, 'config': 1, 'order': 0, 'items': 1, 'parent': 1, 'child': 1}
freed by counting: ['order', 'items']
freed by tracing:  ['parent', 'child']
still alive: ['app', 'config']`,
        notes: [
          "While all three variables exist, every object has a count of at least 1, so nothing is freed.",
          "After `order` goes out of scope its count is 0. Freeing it removes the only reference to `items`, so that goes too.",
          "`parent` and `child` keep each other at 1, although the program can't reach either. Counting never frees them.",
          "Tracing starts from `app`, reaches only `config`, and frees the cycle. CPython combines the two methods for this reason. A real counter is updated on each assignment; the toy recounts to stay short.",
        ],
      },
      mistakes: [
        "Believing a GC language can't leak. The GC keeps everything that is reachable, so a global list or a cache that only grows is a leak. Limit cache sizes and remove listeners you no longer need.",
        "Relying on the GC to close files or connections. Cleanup may come late or not at all. Use `with` in Python, `defer` in Go and try-with-resources in Java.",
        "Tuning GC settings first. Creating fewer short-lived objects in hot code usually helps more. Profile allocations before changing any flag.",
      ],
      takeaways: [
        "Stack memory is freed when a function returns; heap memory needs an owner or a collector.",
        "Reference counting frees at once but misses cycles.",
        "Tracing finds everything reachable and frees the rest later.",
        "Collectors trade throughput, pause time and memory against each other.",
      ],
    },
    keyConcepts: [
      { term: "Root", definition: "A starting point for tracing, such as a global variable or a local variable in a running function.", interviewSignificance: "Reachable from a root means kept. That one rule explains most leaks in GC languages." },
      { term: "Write barrier", definition: "A small piece of extra code that runs when a pointer is stored, so the collector learns about the change.", interviewSignificance: "Concurrent and generational collectors need it. It is part of the cost of short pauses." },
      { term: "Weak reference", definition: "A reference that does not keep its object alive.", interviewSignificance: "Useful for caches and for child-to-parent links that would otherwise form a cycle." },
      { term: "Headroom", definition: "The extra heap space a collector may fill before it runs again. In Go it is set mainly with `GOGC`.", interviewSignificance: "More headroom means fewer collections and less CPU, but more memory." },
    ],
    mermaidDiagram: `flowchart LR
    R["Roots"] --> A["app"]
    A --> C["config"]
    P["parent (garbage)"] --> K["child (garbage)"]
    K --> P`,
    interviewQuestions: [
      {
        question: "Compare garbage collection in Python, Go and Java.",
        answer: "CPython counts references, so most objects are freed as soon as the last reference goes, and a separate tracing collector finds cycles. That is predictable, but every reference change costs a little. Go uses a concurrent mark-and-sweep collector. Most of its work happens while the program runs, so pauses are usually well under a millisecond, but it takes CPU time from the program and doesn't compact the heap. Java's HotSpot lets you choose. G1 is generational and moves objects, which makes allocation very cheap and avoids fragmentation, while ZGC gives up some throughput for shorter pauses. The common trade-off is between throughput, pause time and extra memory: no collector is best at all three.",
      },
      {
        question: "A service's memory keeps growing even though the language has a garbage collector. What do you check?",
        answer: "The collector only frees unreachable objects, so I look for something that still holds references: a cache with no size limit, a global map keyed by user, listeners that are never removed, or in Go, goroutines blocked forever. I would first check whether memory is still growing after a collection, because a heap that rises and falls is normal. Then I take two heap snapshots some time apart, compare which types grew, and follow the references back to a root. If the heap itself is flat, the growth is elsewhere, such as native libraries, thread stacks or fragmentation. The fix is often a cache limit, which trades a lower hit rate for steady memory.",
      },
    ],
  },
  {
    id: "go-internals",
    title: "Go internals: goroutines, channels and the scheduler",
    category: "Language runtimes",
    summary: "How Go runs very many goroutines on a few operating system threads, what a channel really is, and how its garbage collector keeps pauses short.",
    guide: {
      level: "Advanced",
      analogy: "Think of a print shop. The jobs are goroutines, the workers are operating system threads, and the desks are the scheduler's processors. A worker needs a desk to print, and each desk has its own small pile of jobs. If a worker leaves to wait for a delivery, somebody else takes the desk. A desk with an empty pile takes half the jobs from another one.",
      explain: [
        "A **goroutine** is a function that runs alongside the rest of the program. You start one with `go f()`. It is managed by the **Go runtime**, a library built into every Go program, and not directly by the operating system. A new goroutine normally starts with a 2 KB stack. The runtime copies it to a larger one when needed, so starting tens of thousands of goroutines is normal.",
        "The scheduler has three parts, known as **G, M and P**. G is a goroutine. **M** (machine) is an operating system thread. **P** (processor) is a permit to run Go code. `GOMAXPROCS` sets the number of Ps. By default it follows the number of usable CPUs, and since Go 1.25 it also respects a container's CPU limit on Linux. An M must hold a P to run a G.",
        "Each P has its own **run queue** with room for 256 ready goroutines, and there is a shared **global queue** for the overflow. When a P has nothing to run, it looks in the global queue, checks for finished network activity, and tries to take half of another P's queue. This is **work stealing**. It keeps cores busy without one central queue that everybody fights over.",
        "When a goroutine waits on a channel, a lock or the network, only the goroutine is **parked** (set aside). The thread moves on to another one. Network waits go to the **netpoller**, which uses epoll on Linux. If a goroutine blocks in a long system call, its thread is stuck, so the runtime hands the P to another thread. A goroutine that runs for more than about 10 ms can be interrupted so that others get a turn.",
        "A **channel** passes values between goroutines. Inside, it is a structure called `hchan` that holds a circular buffer, a queue of waiting senders, a queue of waiting receivers and a lock. An **unbuffered** channel has no buffer, so the sender and the receiver must meet. If a receiver is already waiting, the value is copied straight to it.",
        "Go's garbage collector is a concurrent **mark-and-sweep** collector. It is often described with three colours. White objects have not been reached, grey ones have been reached but not scanned yet, and black ones are done. A **write barrier** records pointer changes made during marking, so a live object isn't missed. The program stops only briefly, at the start and end of marking. At the end, whatever is still white is freed.",
      ],
      example: {
        title: "Buffers, closing, and 10,000 parked goroutines",
        language: "go",
        code: source`
package main

import (
	"fmt"
	"runtime"
	"sync"
	"sync/atomic"
)

// depth uses one stack frame per call, so a big n needs a big stack.
func depth(n int) int {
	if n == 0 {
		return 0
	}
	return 1 + depth(n-1)
}

func main() {
	// 1. A buffered channel accepts sends until the buffer is full.
	jobs := make(chan int, 2)
	jobs <- 10
	jobs <- 20
	select {
	case jobs <- 30:
		fmt.Println("sent 30")
	default: // chosen because a plain send would have to wait
		fmt.Printf("buffer full: %d of %d\n", len(jobs), cap(jobs))
	}

	// 2. Closing means "no more sends". Buffered values can still be read.
	close(jobs)
	for job := range jobs {
		fmt.Println("received", job)
	}
	value, ok := <-jobs
	fmt.Println("after draining:", value, ok)

	// 3. Ten thousand goroutines wait on one channel. Closing it wakes them all.
	gate := make(chan struct{})
	var total atomic.Int64
	var wg sync.WaitGroup
	for i := 1; i <= 10_000; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			<-gate // parked here: uses memory, but no CPU time
			total.Add(int64(i))
		}()
	}
	fmt.Println("goroutines:", runtime.NumGoroutine())
	close(gate)
	wg.Wait()
	fmt.Println("total:", total.Load())

	// 4. A stack starts small and grows when a deep call needs it.
	fmt.Println("call depth:", depth(1_000_000))
}
`,
        output: `buffer full: 2 of 2
received 10
received 20
after draining: 0 false
goroutines: 10001
total: 50005000
call depth: 1000000`,
        notes: [
          "The buffer holds two values, so a third send would block. `select` with a `default` case turns that into an immediate \"no\".",
          "After `close`, the two buffered values still come out. Then a receive returns the zero value, `0`, and `ok` is `false`.",
          "`NumGoroutine` reports 10,001: the ten thousand waiting ones plus `main`. They take turns on a small number of threads.",
          "`total` is atomic because many goroutines add to it. With a plain `total += int64(i)` some additions could be lost.",
          "One million nested calls work because the runtime keeps moving the goroutine's stack to a bigger one, up to a limit (1 GB by default on 64-bit systems).",
        ],
      },
      mistakes: [
        "Starting goroutines that can never finish, for example ones waiting on a channel nobody will send to. This **goroutine leak** keeps their memory forever. Give each a way to stop, usually a `context.Context`.",
        "Sending on a closed channel, or closing one twice. Both panic. Let only the sending side close a channel, and only when all sends are done.",
        "Thinking channels need no locking inside, or are always better than a mutex. A channel uses a lock itself. Use channels to hand over work, and `sync.Mutex` to protect a shared map or counter.",
      ],
      takeaways: [
        "G is a goroutine, M a thread, P a permit to run Go code.",
        "Waiting on a channel or the network parks the goroutine, not the thread.",
        "A channel is a locked queue plus lists of waiting goroutines.",
        "The garbage collector runs alongside your program with short pauses, but still uses CPU time.",
      ],
    },
    keyConcepts: [
      { term: "`hchan`", definition: "The structure behind a channel: circular buffer, waiting senders, waiting receivers, and a lock.", interviewSignificance: "Shows that channels are ordinary data structures and are not lock-free." },
      { term: "Preemption", definition: "Since Go 1.14 the runtime can interrupt a goroutine even inside a loop with no function calls (on most platforms).", interviewSignificance: "Before that, one tight loop could hold up the scheduler and the garbage collector." },
      { term: "`GOGC` and `GOMEMLIMIT`", definition: "`GOGC` sets how much the heap may grow before the next collection. `GOMEMLIMIT` sets a soft limit on total memory.", interviewSignificance: "In a container, a memory limit makes the collector work harder before the process is killed." },
    ],
    mermaidDiagram: `flowchart TD
    GQ["Global run queue"] --> P1
    Q1["Local queue: empty"] --> P1["P1"]
    Q2["Local queue: G1, G2, G3, G4"] --> P2["P2"]
    Q2 -.->|"P1 steals half when idle"| P1
    P1 --> M1["M1 (OS thread)"]
    P2 --> M2["M2 (OS thread)"]
    M1 --> C1["CPU core"]
    M2 --> C2["CPU core"]`,
    interviewQuestions: [
      {
        question: "Why can Go run far more goroutines than an operating system can run threads?",
        answer: "A goroutine is cheap to keep. Its stack starts at about 2 KB and grows on demand, while a thread usually reserves a much larger stack. Switching between goroutines happens inside the Go runtime, which saves only a few registers and doesn't enter the kernel. And when a goroutine waits for a channel or the network, it is parked and its thread runs another one, so a few threads serve all of them. The trade-off is that the runtime adds its own scheduler and garbage collector, and only about GOMAXPROCS goroutines run Go code at any instant. So a hundred thousand waiting goroutines are fine, but a hundred thousand calculating ones just queue. I would still put a limit on work that uses a database or a lot of memory.",
      },
      {
        question: "What happens when you send on a channel?",
        answer: "The runtime locks the channel. If it is closed, the send panics. If a receiver is already waiting, the value is copied directly to that receiver, which is then made ready to run. If there is free space in the buffer, the value is copied there and the sender continues. Otherwise the sender joins the channel's queue of waiting senders and is parked, while its thread runs other goroutines. A send on a nil channel blocks forever. The design choice is the buffer size. An unbuffered channel makes both sides meet, which gives a clear hand-over but ties their speeds together. A buffer absorbs short bursts, but if the receiver is always slower, it only delays the moment the sender blocks.",
      },
    ],
  },
  {
    id: "rust-internals",
    title: "Rust internals: ownership, borrowing and lifetimes",
    category: "Language runtimes",
    summary: "How Rust frees memory without a garbage collector and rejects many memory and threading bugs while the program is being compiled.",
    guide: {
      level: "Advanced",
      analogy: "Think of a library book with strict rules. One person owns it. Many people may read it at the same time, or one person may write in it, but never both at once. When the owner leaves for good, the book is recycled. Rust's compiler is the librarian, and it checks all of this before the library opens.",
      explain: [
        "Languages usually free memory in one of two ways: the programmer does it by hand, or a garbage collector does it at run time. Rust takes a third path. The compiler works out from the code when each value is no longer needed, and adds the cleanup there. No collector runs alongside your program.",
        "The basis is **ownership**. Every value has one **owner**, usually a variable. When the owner goes out of **scope** (the end of its block), the value is **dropped**: its memory is freed, and files or locks it holds are released. Assigning a `Vec` or passing it to a function **moves** it. The new place is the owner, and the compiler rejects any later use of the old name. Small plain values such as integers are copied instead.",
        "Moving everything around would be awkward, so you can **borrow** a value through a **reference**. `&T` is a **shared reference**, for reading. `&mut T` is an **exclusive reference**, for changing. At any moment you can have many shared references or one exclusive one, never both. The part of the compiler that enforces this is the **borrow checker**.",
        "That rule prevents real bugs. Adding to a `Vec` may move its contents to a larger block, which would leave an earlier reference pointing at freed memory. In Rust this doesn't compile, because adding needs `&mut` while the other reference still exists.",
        "A **lifetime** is the stretch of code for which a reference is valid. Usually the compiler works it out. Sometimes a signature must say how inputs and outputs relate, as in `fn longest<'a>(a: &'a str, b: &'a str) -> &'a str`: the result is valid only while both inputs are. Lifetimes are checked by the compiler and add nothing at run time.",
        "The same rules cover threads. A **data race** needs two threads using the same memory at once, at least one of them writing, with no coordination. Safe Rust rejects that at compile time. Two marker traits do the bookkeeping: `Send` (may move to another thread) and `Sync` (may be shared between threads). Deadlocks and logic errors about ordering are still possible, and code marked `unsafe` must keep the rules by itself.",
      ],
      example: {
        title: "Move, borrow, share between threads, drop",
        language: "rust",
        code: source`
use std::mem::size_of;
use std::thread;

struct Scores {
    name: &'static str,
    values: Vec<u32>,
}

impl Drop for Scores {
    fn drop(&mut self) {
        println!("  freed {}", self.name); // runs when the owner goes out of scope
    }
}

// Takes ownership: the caller can't use the value afterwards.
fn total(scores: Scores) -> u32 {
    scores.values.iter().sum()
} // scores is dropped here

// The result borrows from the inputs, so it can't outlive either of them.
fn longest<'a>(a: &'a str, b: &'a str) -> &'a str {
    if a.len() >= b.len() { a } else { b }
}

fn main() {
    let mut game = Scores { name: "game", values: vec![1, 2, 3, 4] };

    let first = &game.values[0]; // shared borrow
    println!("first is {first}"); // last use, so the borrow ends here
    game.values.push(5); // needs an exclusive borrow; fine now

    // Two threads change two halves that can't overlap. No lock is needed.
    let (left, right) = game.values.split_at_mut(2);
    thread::scope(|s| {
        s.spawn(|| left.iter_mut().for_each(|v| *v *= 10));
        s.spawn(|| right.iter_mut().for_each(|v| *v += 100));
    }); // both threads have finished here
    println!("values are {:?}", game.values);

    {
        let _temporary = Scores { name: "temporary", values: vec![] };
        println!("inside the inner block");
    } // _temporary is dropped here

    println!("total is {}", total(game));
    // println!("{}", game.name); // error[E0382]: borrow of moved value

    println!("longest is {}", longest("borrow", "own"));
    println!("Option<Box> costs nothing extra: {}", size_of::<Option<Box<u32>>>() == size_of::<Box<u32>>());
}
`,
        output: `first is 1
values are [10, 20, 103, 104, 105]
inside the inner block
  freed temporary
  freed game
total is 342
longest is borrow
Option<Box> costs nothing extra: true`,
        notes: [
          "`first` borrows from the vector. Its last use is the `println!`, so the `push` after it is allowed. Move the `println!` below the `push` and the program no longer compiles.",
          "`split_at_mut` gives two exclusive references to separate halves, so two threads can write at once safely. `thread::scope` waits for both before going on.",
          "`freed temporary` appears as soon as the inner block ends. Nobody calls a free function.",
          "`total(game)` moves `game` into the function, so `freed game` is printed when the function returns, before the total. Using `game` afterwards is a compile error.",
          "The last line prints `true`. A `Box` is never null, so the compiler uses the null value to mean `None`, and `Option` needs no extra space here.",
        ],
      },
      mistakes: [
        "Adding `.clone()` every time the borrow checker complains. It compiles, but copies data. First ask whether the function only needs to read, and pass `&T`.",
        "Saying Rust prevents all concurrency bugs. Safe Rust rules out data races. Deadlocks and wrong ordering between steps can still happen.",
        "Thinking lifetime annotations keep a value alive longer. They only describe relationships that already exist. To make data live longer, change who owns it.",
        "Assuming abstractions are free in every case. Iterators and generics usually compile to code as fast as a hand-written loop in release builds, but `dyn Trait`, reference counts and debug builds do cost something.",
      ],
      takeaways: [
        "Each value has one owner and is dropped when that owner goes out of scope.",
        "Many readers or one writer, never both.",
        "Lifetimes are compile-time checks with no run-time cost.",
        "Safe Rust has no data races, but deadlocks are still possible.",
      ],
    },
    keyConcepts: [
      { term: "RAII", definition: "Tying a resource to a value, so releasing it happens when the value is dropped.", interviewSignificance: "Covers files and locks as well as memory. A `MutexGuard` unlocks when it goes out of scope." },
      { term: "`Rc` and `Arc`", definition: "Reference-counted pointers for shared ownership. `Arc` uses atomic counts, so it can be shared between threads.", interviewSignificance: "`Arc<Mutex<T>>` is the common way to share changing data. Cycles of `Rc` leak unless one link is a `Weak`." },
      { term: "Interior mutability", definition: "Changing data through a shared reference, with the rule checked in another way: `RefCell` at run time, `Mutex` by locking.", interviewSignificance: "Breaking the rule with `RefCell` causes a panic, not a compile error." },
      { term: "Monomorphization", definition: "The compiler makes a separate copy of a generic function for each type it is used with.", interviewSignificance: "This gives direct, fast calls, in exchange for longer compile times and larger programs. `dyn Trait` makes the opposite trade." },
    ],
    mermaidDiagram: `flowchart LR
    A["Value with one owner"] -->|"move"| B["New owner, old name unusable"]
    A -->|"&T"| C["Many shared readers"]
    A -->|"&mut T"| D["One exclusive writer"]
    B --> E["Owner leaves scope: drop"]`,
    interviewQuestions: [
      {
        question: "How does Rust stay memory safe without a garbage collector?",
        answer: "The compiler tracks who owns each value. There is one owner at a time, and when it goes out of scope the value is dropped, so nothing is freed twice and most cleanup needs no thought. References are checked too. The borrow checker makes sure none of them outlives its value, and that nobody can change data while others are reading it. That rules out use-after-free and, across threads, data races, all in safe code. Array indexes are still checked at run time. The trade-off is up-front effort. Some correct designs, like graphs or linked lists with back pointers, don't fit single ownership, so you use indexes, `Rc` or a little `unsafe`. In return there are no collector pauses, and memory use is easier to predict.",
      },
      {
        question: "Why does Rust forbid a mutable reference while shared references exist?",
        answer: "Because a change could break what the readers are looking at. If I hold a reference to the first element of a `Vec` and someone pushes to it, the vector may move to a new block of memory, and my reference would point to freed memory. Across threads, one writer plus any reader without coordination is a data race. The rule \"many readers or one writer\" removes both problems at compile time. It also helps the optimiser, because the compiler knows that data behind an `&mut` isn't changed through another path. The cost is that some safe programs are rejected. Then I shorten the borrow, split the data as `split_at_mut` does, or use `RefCell` or `Mutex`, which move the check to run time.",
      },
    ],
  },
];
