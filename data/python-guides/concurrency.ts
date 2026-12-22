import type { PyGuide } from "./types";

const py = (strings: TemplateStringsArray, ...values: unknown[]) => String.raw(strings, ...values).replace(/^\n/, "");

export const CONCURRENCY_GUIDES: Record<string, PyGuide> = {
  "concurrency-models": {
    level: "Intermediate",
    analogy: "One cook who puts the rice on, chops vegetables while it boils, then goes back to the rice is working concurrently. Two cooks chopping at the same moment are working in parallel. One cook is enough when most of the job is waiting for pots. You need more cooks when the job is mostly chopping.",
    explain: [
      "Programs are slow for two very different reasons. **I/O-bound** work spends its time waiting for something outside the CPU, such as a web server, a database or a disk. **CPU-bound** work spends its time calculating, such as resizing images or parsing a huge file. Which one you have decides which tool will help, so work that out first.",
      "**Concurrency** means several tasks are in progress during the same period, taking turns. **Parallelism** means several tasks are running at the same instant, on different CPU cores. Concurrency is enough to speed up waiting: ten requests that each wait one second can all wait during the same second. Calculation only gets faster with parallelism.",
      "Python has three main tools. A **thread** is a separate line of execution inside your program, and all threads share the same memory. A **process** is a separate running program with its own memory. **asyncio** runs many tasks on one thread, and each task gives up its turn when it reaches an `await` that has to wait.",
      "Standard CPython has a **global interpreter lock**, or **GIL**: a lock that lets only one thread run Python code at a time. A thread lets go of it while it waits for I/O, so threads still help with network and disk work. For pure Python calculation, splitting the work over four threads takes about as long as using one, because they take turns. Processes avoid this because each one has its own GIL.",
      "There are exceptions. Some libraries written in C, such as NumPy, release the GIL during heavy work, so threads can help there. Since Python 3.13 you can also install a separate **free-threaded** build that runs without the GIL, but it is not the default. This is why the GIL is described as a CPython detail and not a rule of the Python language.",
      "A good starting point: threads for a moderate number of blocking I/O calls, asyncio for thousands of mostly idle connections, and processes for CPU-heavy Python. Then measure with realistic work, because starting threads and processes has a cost too.",
    ],
    simpleCode: py`
# One thread, two tasks taking turns: concurrency without parallelism.
def task(name, steps):
    for step in range(1, steps + 1):
        print(name, "step", step)
        yield              # give up the turn here

waiting = [task("rice", 2), task("soup", 3)]

while waiting:
    current = waiting.pop(0)      # take the task at the front
    try:
        next(current)             # let it run until its next yield
        waiting.append(current)   # not finished, so back in the line
    except StopIteration:
        print("one task finished")
`,
    simpleOutput: `rice step 1
soup step 1
rice step 2
soup step 2
one task finished
soup step 3
one task finished`,
    codeNotes: [
      "`task` is a generator function. Each `yield` pauses it and hands control back, which stands in for \"I have to wait now\".",
      "The `while` loop is a tiny scheduler. It takes the first task, runs it until the next `yield`, then puts it at the back of the line.",
      "`rice` and `soup` steps alternate in the output. Both tasks are in progress together, yet only one line of Python runs at any moment.",
      "When a generator has nothing left, `next` raises `StopIteration`, so the task is not put back. An asyncio event loop follows the same basic idea, but it also knows when each wait is over.",
    ],
    exampleNotes: [
      "`sys.implementation.name` says which Python you are running. It prints `cpython`, the standard implementation and the one the GIL discussion is about.",
      "`sys.version_info` holds the version as separate numbers. `major` and `minor` are the 3 and the 13 in Python 3.13, so your second line depends on what you have installed.",
      "The version matters because the optional free-threaded build only exists from 3.13 onwards. The version number alone doesn't tell you whether the GIL is on; `sys._is_gil_enabled()` does, on 3.13 and later.",
    ],
    mistakes: [
      { text: "Using threads to speed up pure Python calculation. On a standard build they take turns holding the GIL, so you get the overhead of threads and no speedup. Use processes.", wrong: `with ThreadPoolExecutor() as pool:\n    pool.map(count_primes, big_ranges)`, right: `with ProcessPoolExecutor() as pool:\n    pool.map(count_primes, big_ranges)` },
      { text: "Making a function `async` and expecting it to run concurrently. Awaiting calls one after another in a loop is still sequential. The calls have to be started together.", wrong: `for key in keys:\n    results.append(await fetch(key))`, right: `results = await asyncio.gather(\n    *(fetch(key) for key in keys)\n)` },
      { text: "Saying \"Python can't do parallelism because of the GIL\". Processes run in parallel, C libraries can release the GIL, and free-threaded builds exist." },
    ],
    takeaways: [
      "Concurrency is taking turns; parallelism is running at the same instant.",
      "I/O-bound work: threads or asyncio. CPU-bound Python: processes.",
      "The GIL lets one thread run Python code at a time, and it is released during blocking I/O.",
      "Free-threaded builds exist since 3.13 but are not the default.",
    ],
    interview: {
      question: "If Python has a GIL, why would you ever use threads?",
      answer: "Because a lot of backend work is waiting, not calculating. A thread releases the GIL while it waits for the network or the disk, so other threads can run, and twenty slow requests can overlap. For CPU-heavy pure Python the GIL does stop threads from helping, so there I'd use processes, or a C library that releases the GIL.",
    },
    solutionNotes: [
      "`keys = list(keys)` matters because the keys are used twice, once for the calls and once in `zip`. A generator would be empty the second time.",
      "The early `return {}` is needed because `min(max_workers, len(keys))` would be 0 for an empty list, and `ThreadPoolExecutor` raises a `ValueError` for 0 workers.",
      "`pool.map(fetch, keys)` runs the blocking calls on several threads but returns results in input order, so `zip` pairs each key with its own result.",
      "`asyncio.gather` starts every `afetch(key)` together and also returns results in input order. With no keys it returns an empty list, so the async version needs no special case.",
    ],
  },

  "thread-basics": {
    level: "Intermediate",
    analogy: "You ask a friend to pick up the drinks while you set the table. Asking takes a second, and then you both work at once in the same house. Before you serve dinner you wait at the door until your friend is back. `start` is the asking, and `join` is the waiting at the door.",
    explain: [
      "A Python program normally does one thing at a time. If a function waits two seconds for a server, everything after it waits too. A **thread** lets you run a function alongside the rest of the program, so the other code can continue during that wait. The code you started with is called the **main thread**.",
      "You create one with `Thread(target=work, args=(1,))`. This only describes the job. Calling `start()` asks the operating system to run it, and `start()` returns straight away without waiting for `work` to finish. `join()` does the waiting: it blocks the calling thread until that thread has ended.",
      "To overlap several jobs, start all of them first and only then join them. If you start and join inside the same loop, the second thread can't start until the first has ended, and you are back to one at a time.",
      "The operating system decides when each thread gets a turn, and it can switch at almost any point. This is **nondeterministic**: two runs can interleave differently. Never rely on which thread prints or finishes first. If order matters, store each result under its input's position.",
      "Threads **share memory**, so they can all see the same lists and objects. That makes it easy to pass results back, but a thread has no return value: whatever `target` returns is thrown away. The usual pattern is a list with one slot per thread. Each thread writes only to its own slot, so they never get in each other's way.",
      "An exception inside a thread ends that thread, not your program. Python prints the traceback, and `join()` returns normally as if nothing went wrong. If the caller needs to know, catch the exception inside the thread and store it. A thread pool, covered soon, does this for you.",
    ],
    simpleCode: py`
import time
from threading import Thread

events = []

def boil_kettle():
    time.sleep(0.2)                 # stands in for slow I/O
    events.append("kettle boiled")

kettle = Thread(target=boil_kettle)  # described, not running yet
print("running before start:", kettle.is_alive())

kettle.start()                       # runs alongside this code
events.append("table set")           # the main thread carries on

kettle.join()                        # wait until the thread has ended
print("running after join:", kettle.is_alive())
print(events)
`,
    simpleOutput: `running before start: False
running after join: False
['table set', 'kettle boiled']`,
    simpleRuntime: "local",
    codeNotes: [
      "`Thread(target=boil_kettle)` gets the function itself, with no parentheses after its name. Nothing has run yet, so `is_alive()` is `False`.",
      "`start()` returns at once. The main thread adds `table set` while the other thread is still sleeping.",
      "`join()` waits for the thread to end. After it, `is_alive()` is `False` again and `events` is safe to read as finished data.",
      "`table set` comes first only because the kettle sleeps for 0.2 seconds. Real programs should not depend on timing like this.",
    ],
    exampleNotes: [
      "`results = [None, None]` prepares one slot per thread before any thread starts.",
      "`args=(i,)` is a tuple with one item. The comma is what makes it a tuple; `(i)` is only `i` in brackets.",
      "Each `work(index)` writes to `results[index]` and nowhere else, so the threads don't compete and no lock is needed.",
      "The first loop starts both threads, and the second waits for both. Two separate loops are what let the work overlap.",
      "After both joins, `[0, 10]` is certain, whichever thread ran first, because position decides the result and not timing.",
    ],
    mistakes: [
      { text: "Calling the function while creating the thread. `work(1)` runs immediately in the main thread, and the new thread gets its return value as the target.", wrong: `t = Thread(target=work(1))`, right: `t = Thread(target=work, args=(1,))` },
      { text: "Joining inside the loop that starts the threads. Each thread has to end before the next one starts, so nothing overlaps.", wrong: `for t in threads:\n    t.start()\n    t.join()`, right: `for t in threads:\n    t.start()\nfor t in threads:\n    t.join()` },
      { text: "Wrapping `join()` in `try/except` to catch a worker's error. The exception never reaches `join()`. Catch it inside the thread and store it.", wrong: `t.start()\ntry:\n    t.join()\nexcept ValueError:\n    failed = True`, right: `def safe_work():\n    try:\n        work()\n    except ValueError as error:\n        errors.append(error)` },
    ],
    takeaways: [
      "`start()` begins the work and returns at once; `join()` waits for the thread to end.",
      "Start every thread first, then join them all.",
      "Threads share memory, but return values are lost, so write results to a slot.",
      "Exceptions in a thread do not reach the code that calls `join()`.",
    ],
    interview: {
      question: "What happens if a thread raises an exception?",
      answer: "Only that thread stops. Python prints the traceback to standard error, and the main thread carries on; even join returns normally. So if I need the error, I catch it inside the worker and store it, or I use a ThreadPoolExecutor, where calling result on the future raises the exception again in my thread.",
    },
    solutionNotes: [
      "`results` and `errors` both have one slot per item. `work` fills exactly one of them at its own index, so threads never write to the same place.",
      "The `except Exception` inside `work` is what carries a failure out of the thread. Without it, the error would only be printed.",
      "All threads are started before any is joined, so five 0.2 second calls take about 0.2 seconds in total, not one second.",
      "Errors are checked only after every join, so a slow thread still finishes when another one failed early.",
      "The loop reads `errors` in input order. That is why the earliest failing item is raised, even if a later item failed first in time. With no items, every loop is skipped and `[]` is returned.",
    ],
  },

  "thread-locks": {
    level: "Intermediate",
    analogy: "Two people share a shopping list on the fridge. Both see \"eggs: 1\", both go out, and both come back and write \"eggs: 2\". There are three eggs, but the list says two. A lock is a single pen: you must hold it to look at the list and update it, and nobody else can do either until you put it back.",
    explain: [
      "Threads share memory, so two of them can work on the same value. A **race condition** is a bug where the result depends on who gets there first. The code can pass every test and still fail in production, because the unlucky timing is rare.",
      "The classic case is **read, change, write**. Say a balance is 100 and two threads each take out 10. Both read 100, both calculate 90, and both write 90. One withdrawal has disappeared, and the answer should have been 80. Nothing crashed, which is what makes these bugs hard to notice.",
      "A **lock** fixes this. Only one thread can hold it at a time, and any other thread that wants it waits. `with lock:` takes the lock, runs the block, and always gives the lock back, even if the block raises. The protected code is called a **critical section**.",
      "A lock protects a rule, not a line. For \"never sell more than we have\", the check `if stock > 0` and the update `stock -= 1` must be in the same critical section. If you lock only the update, another thread can change the stock between your check and your update. Every piece of code that touches the value must use the same lock.",
      "The **GIL** does not replace locks. It protects the interpreter's own data, not your multi-step rules. In current CPython a plain `count += 1` on integers often survives without a lock, because threads are only switched at certain points. Add a function call in the middle and updates do get lost. The language makes no promise here, so lock it.",
      "Locks bring their own danger. A **deadlock** happens when thread A holds lock 1 and waits for lock 2, while B holds lock 2 and waits for lock 1. Both wait forever. The standard cure is to always take locks in the same order. Better still, avoid sharing: let each thread return its own result and combine them at the end.",
    ],
    simpleCode: py`
from threading import Barrier, Lock, Thread

balance = 100
lock = Lock()
both_have_read = Barrier(2)     # opens when 2 threads reach it

def withdraw_unsafe():
    global balance
    seen = balance              # both threads read 100
    both_have_read.wait()       # force the unlucky timing
    balance = seen - 10         # both write 90

def withdraw_safe():
    global balance
    with lock:                  # one thread at a time
        seen = balance
        balance = seen - 10

def run_twice(work):
    threads = [Thread(target=work) for _ in range(2)]
    for t in threads: t.start()
    for t in threads: t.join()

run_twice(withdraw_unsafe)
print("without a lock:", balance)

balance = 100
run_twice(withdraw_safe)
print("with a lock:", balance)
`,
    simpleOutput: `without a lock: 90
with a lock: 80`,
    simpleRuntime: "local",
    codeNotes: [
      "A `Barrier(2)` makes threads wait until two of them have arrived. It is here only to make the bad timing happen on every run, so you can see it.",
      "In `withdraw_unsafe`, both threads read 100 before either writes. Two withdrawals of 10 leave 90, so one has been lost.",
      "In `withdraw_safe`, the read and the write are inside one `with lock:` block. The second thread can't read until the first has written, so it sees 90 and writes 80.",
      "`run_twice` starts two threads and waits for both. The only difference between the two runs is the lock.",
    ],
    exampleNotes: [
      "There is one `lock` for one shared value, `count`. Both threads use the same lock object; a lock created inside `increment` would protect nothing.",
      "`global count` is needed because `increment` assigns to `count`. Without it, Python would treat `count` as a local name.",
      "`count += 1` is a read, an addition and a write. `with lock:` makes the three behave as one step for every other thread using this lock.",
      "The lock is taken inside the loop, 1000 times per thread, so each hold is short and the other thread gets its turn.",
      "2 threads times 1000 additions gives 2000 every time.",
    ],
    mistakes: [
      { text: "Checking outside the lock and updating inside it. Two buyers can both see one item left, and both then take it. The check and the update are one step.", wrong: `if stock > 0:\n    with lock:\n        stock -= 1`, right: `with lock:\n    if stock > 0:\n        stock -= 1` },
      { text: "Creating the lock inside the function. Each call then has its own lock, so nobody ever waits for anybody.", wrong: `def add():\n    lock = Lock()\n    with lock:\n        total.append(1)`, right: `lock = Lock()\ndef add():\n    with lock:\n        total.append(1)` },
      { text: "Taking the same `Lock` twice in one thread, for example when a locked method calls another locked method. The thread waits for itself forever. Move the shared work into a helper that expects the lock to be held, or use `RLock`, which the same thread may take again." },
    ],
    takeaways: [
      "A race condition means the result depends on timing.",
      "Put the check and the update inside the same `with lock:` block.",
      "The GIL does not make your multi-step updates safe.",
      "When you need several locks, always take them in the same order.",
    ],
    interview: {
      question: "Is counter += 1 thread-safe in Python?",
      answer: "I wouldn't rely on it. It is a read, an add and a write, and the language doesn't promise that they happen as one step. On today's standard CPython you may never see it fail for plain integers, because of where the interpreter switches threads, but that is an implementation detail, and a free-threaded build can lose updates. I'd use a lock, or have each thread keep its own count and add them up at the end.",
    },
    solutionNotes: [
      "Each `Account` creates its own lock in `__init__`, so work on one account never blocks another.",
      "`withdraw` checks and subtracts under one lock. Two threads can't both pass the check using the same money, so the balance never goes below zero.",
      "`transfer` sorts the accounts by `id`, which stays fixed while the objects exist. A to B and B to A therefore take the locks in the same order, so neither can hold the lock the other needs first.",
      "Inside `transfer` the code uses `_balance` directly. Calling `source.withdraw` would try to take a lock this thread already holds, and wait forever.",
      "The `source is target` case is handled first for the same reason: taking one account's lock twice would hang. No money moves, so it only reports whether the balance covers the amount.",
    ],
  },

  "thread-pools": {
    level: "Intermediate",
    analogy: "A small post office has three clerks and a line of customers. You don't hire a new clerk for every parcel; the next free clerk takes the next one. When you hand over a parcel you get a receipt, and later you use it to ask what happened. The clerks are the pool's threads, and the receipt is a future.",
    explain: [
      "Starting one thread per job works for five jobs. For five thousand it wastes memory and may flood the service you are calling. A **thread pool** keeps a fixed number of threads and reuses them. Jobs wait in a line, and whenever a thread is free it takes the next one.",
      "In Python this is `ThreadPoolExecutor(max_workers=4)`. `pool.submit(func, arg)` adds a job and returns straight away with a **future**: an object standing for a result that may not exist yet. `future.result()` waits until the job is finished and gives you its return value.",
      "Futures also fix the missing-error problem of plain threads. If the job raised an exception, the future stores it, and `result()` raises it again in your thread, where you can catch it. The other side of this is that if you never call `result()` or `exception()`, the failure is completely silent.",
      "There are two ways to collect results. `pool.map(func, items)` is the short one: results come back in input order, and the first exception ends your loop over them. `submit` with `as_completed(futures)` gives you each future as it finishes, so you can handle every success and failure separately. `as_completed` follows finishing order, so keep a dict from each future to its input.",
      "Use the pool in a `with` block. Leaving the block waits for all submitted jobs, so no thread is left running behind your back. `result(timeout=1)` stops *you* waiting after a second by raising `TimeoutError`, but it does not stop the job. Python has no safe way to kill a thread, so put a timeout on the network call itself too.",
      "One trap is a job that waits for another job in the same pool. If every thread is waiting like that, no thread is left to run the jobs they are waiting for, and the program hangs.",
    ],
    simpleCode: py`
from concurrent.futures import ThreadPoolExecutor

def shout(word):
    if not word:
        raise ValueError("empty word")
    return word.upper() + "!"

with ThreadPoolExecutor(max_workers=2) as pool:
    # map: one call per item, results in input order
    print(list(pool.map(shout, ["hi", "hey", "yo"])))

    # submit: one job, one future
    good = pool.submit(shout, "ok")
    bad = pool.submit(shout, "")

    print(good.result())
    try:
        bad.result()               # the worker's error appears here
    except ValueError as error:
        print("failed:", error)

print("all finished:", good.done() and bad.done())
`,
    simpleOutput: `['HI!', 'HEY!', 'YO!']
OK!
failed: empty word
all finished: True`,
    simpleRuntime: "local",
    codeNotes: [
      "`max_workers=2` means at most two calls to `shout` run at the same time, however many you submit.",
      "`pool.map` runs three calls on two threads. The list is in input order even if `yo` finished before `hey`.",
      "`submit` takes the function and its arguments separately. It returns a future at once, not the result.",
      "`bad.result()` raises the worker's `ValueError` in the main thread. The other job is not affected.",
      "Leaving the `with` block waits for the threads, so both futures are certain to be done on the last line.",
    ],
    exampleNotes: [
      "`pool.submit(work, n)` is called three times. With two workers, two jobs can run while the third waits in line.",
      "`futures` keeps the futures in the order they were submitted, which is the order 1, 2, 3.",
      "The second list comprehension calls `result()` on each in that order, waiting when it has to. That is why `[2, 4, 6]` is certain, whichever job finished first.",
      "The `print` sits inside the `with` block, but it would also work after it: finished futures keep their results.",
    ],
    mistakes: [
      { text: "Submitting work and never looking at the futures. If `send_email` raises, nothing is printed and nobody finds out.", wrong: `for user in users:\n    pool.submit(send_email, user)`, right: `futures = [pool.submit(send_email, u) for u in users]\nfor future in futures:\n    future.result()  # raises if the job failed` },
      { text: "Calling the function yourself inside `submit`. The work then runs in the main thread, and the pool is asked to call the return value.", wrong: `pool.submit(fetch(url))`, right: `pool.submit(fetch, url)` },
      { text: "Asking for the result right after each `submit`. Every job has to finish before the next is submitted, so nothing overlaps.", wrong: `for url in urls:\n    pages.append(pool.submit(fetch, url).result())`, right: `futures = [pool.submit(fetch, url) for url in urls]\npages = [future.result() for future in futures]` },
    ],
    takeaways: [
      "A pool reuses a fixed number of threads, which also limits how hard you hit a service.",
      "`submit` returns a future; `result()` waits, then returns the value or raises the error.",
      "`map` keeps input order; `as_completed` follows finishing order.",
      "A timeout on `result()` stops the waiting, not the job.",
    ],
    interview: {
      question: "How would you pick max_workers for a thread pool that calls an API?",
      answer: "I'd start from the limit of the thing being called, not from my CPU count, because the threads are mostly waiting. If the API allows ten concurrent connections, I stay at or below ten. Then I'd increase the number while measuring throughput and error rate, and stop when latency grows or I see rate-limit errors.",
    },
    solutionNotes: [
      "`futures` maps each future to its URL. `as_completed` returns futures in finishing order, so this dict is how the code knows which URL each one belongs to.",
      "`future.result()` sits inside `try/except`, once per future. A failure goes into `errors` and the loop continues, which is why one bad URL can't hide the others.",
      "`pool.map` would not fit here: the loop over its results stops at the first exception, and the later results are lost.",
      "Only the main thread writes to `results` and `errors`, so no lock is needed.",
      "With no URLs there are no futures, the loop never runs, and two empty dicts come back. The pool itself is still created with a valid worker count.",
    ],
  },

  "queues": {
    level: "Advanced",
    analogy: "In a restaurant kitchen, waiters clip orders to a rail and cooks take the oldest one. Neither side needs to know what the other is doing. If the rail has room for only ten orders, a waiter with an eleventh has to wait, which slows new orders down to the speed the kitchen can handle.",
    explain: [
      "Many programs have one part that creates work and another part that does it. The first is the **producer**, the second the **consumer** or **worker**. They run at different speeds, so they need a safe place to hand items over. In Python that is `queue.Queue`.",
      "A `Queue` is **first in, first out**: `get()` returns the oldest item. It has its own locks inside, so any number of threads can call `put` and `get` without extra protection. `get()` on an empty queue waits until an item arrives, so a worker with nothing to do sleeps instead of checking in a loop.",
      "By default a queue has no size limit. If the producer is faster than the workers, the queue grows until the program runs out of memory. `Queue(maxsize=100)` fixes that: when it is full, `put()` waits until a worker takes something out. Slowing the producer down like this is called **backpressure**.",
      "How do you know when all the work is done? An empty queue isn't proof, because a worker may still be busy with the last item. So the queue counts: every `put` adds one unfinished task, and the worker calls `task_done()` after finishing each item. `queue.join()` waits for that count to reach zero. If one `task_done()` is missed, `join()` waits forever, so put it in a `finally` block.",
      "Workers usually loop forever, so they need a signal to stop. The common one is a **sentinel**: a special value, such as `None`, meaning \"no more work\". Each worker takes one sentinel and exits, so you need to send one per worker. Python 3.13 also added `queue.shutdown()` for this.",
      "With several workers, items are taken in order but can finish in any order. If the order of results matters, send an index along with each item.",
    ],
    simpleCode: py`
from queue import Full, Queue

orders = Queue(maxsize=2)       # room for two orders

orders.put("pizza")
orders.put("salad")

try:
    orders.put_nowait("soup")   # don't wait, raise if there is no room
except Full:
    print("no room for soup")

print("cooking", orders.get())  # oldest first
orders.task_done()              # pizza is finished

orders.put("soup")              # now there is room

while not orders.empty():       # safe here: only one thread is running
    print("cooking", orders.get())
    orders.task_done()

orders.join()                   # returns at once: every order is done
print("kitchen closed")
`,
    simpleOutput: `no room for soup
cooking pizza
cooking salad
cooking soup
kitchen closed`,
    codeNotes: [
      "`Queue(maxsize=2)` holds two items. A normal `put` would now wait for space, and with only one thread it would wait forever, so the example uses `put_nowait`, which raises `Full` instead.",
      "`get()` returns `pizza`, the oldest item, and frees one place. That is why `soup` fits afterwards.",
      "Each `get()` has a matching `task_done()`: three orders in, three marked as finished.",
      "`orders.join()` returns immediately because the unfinished count is zero. Remove one `task_done()` and the program hangs on this line.",
      "`empty()` is only safe here because there is a single thread. With workers running, the answer can be out of date before you use it.",
    ],
    exampleNotes: [
      "`Queue(maxsize=2)` lets the main thread get at most two items ahead of the worker. After that, `put` waits.",
      "The worker loops on `get()`, which sleeps while the queue is empty.",
      "`None` is the sentinel. When the worker receives it, it returns and the thread ends.",
      "`finally: queue.task_done()` runs for normal items, for errors, and even for the `return`. So the count reaches zero and `queue.join()` can finish.",
      "`queue.join()` waits for the work to be done, and `t.join()` waits for the thread to end. They answer different questions.",
      "There is one worker and the queue is first in, first out, so `[2, 4, 6]` is always in order. With two workers it might not be.",
    ],
    mistakes: [
      { text: "Calling `task_done()` only on success. If `process` raises, the count never reaches zero and `join()` waits forever.", wrong: `item = jobs.get()\nprocess(item)\njobs.task_done()`, right: `item = jobs.get()\ntry:\n    process(item)\nfinally:\n    jobs.task_done()` },
      { text: "Sending one sentinel to several workers. The first worker takes it and stops, and the others wait on `get()` forever.", wrong: `jobs.put(None)`, right: `for _ in workers:\n    jobs.put(None)` },
      { text: "Using `empty()` to decide whether to stop. Another thread can take the last item between your check and your `get()`, or the producer may be about to add more. Use a sentinel.", wrong: `while not jobs.empty():\n    process(jobs.get())`, right: `while (item := jobs.get()) is not None:\n    process(item)` },
    ],
    takeaways: [
      "`queue.Queue` is safe to share between threads without your own lock.",
      "`maxsize` gives you backpressure: a full queue makes the producer wait.",
      "Match every `get()` with one `task_done()`, in a `finally` block.",
      "Send one sentinel per worker to shut down cleanly.",
    ],
    interview: {
      question: "What is backpressure, and how does a queue give it to you?",
      answer: "Backpressure is making a fast producer slow down when the consumers can't keep up. With a bounded queue, put blocks when the queue is full, so the producer can only go as fast as the workers. Without a limit the queue grows until you run out of memory, and every item in it waits longer and longer. If the producer can't wait, for example a web server, I'd reject the request early instead.",
    },
    solutionNotes: [
      "`STOP = object()` creates a value nobody else can produce. Real items may include `None`, so `None` would not be a safe stop signal here. It is checked with `is`.",
      "The inner `try` turns a failing `transform` into a result, so the worker survives a bad item. The outer `finally` calls `task_done()` exactly once for every `get`, including the one that returned `STOP`.",
      "`for item in items: jobs.put(item)` reads one item at a time. With a generator, a full queue stops the loop, so the source is never read far ahead.",
      "One `STOP` per worker is added after all real items. The queue is first in, first out, so no worker can stop while items are still waiting.",
      "`jobs.join()` waits for the work and `thread.join()` for the threads, so nothing is still running on return. Several workers share `results.append`, a single call that CPython's list makes safe.",
    ],
  },

  "multiprocessing": {
    level: "Advanced",
    analogy: "Threads are people working at one desk, sharing the same papers. Processes are people in separate offices, each with their own copy. They can all work at full speed without bumping into each other, but every paper has to be photocopied and sent over, and scribbling on your copy changes nobody else's.",
    explain: [
      "Threads don't speed up heavy Python calculation on a standard build, because the GIL lets only one of them run Python code at a time. A **process** is a separate running program with its own interpreter, its own GIL and its own memory. Four processes can use four CPU cores at the same moment.",
      "`ProcessPoolExecutor` gives you a pool of worker processes with the same interface as a thread pool: `submit`, `map` and futures. `pool.map(func, items)` sends the items to the workers and returns the results in input order.",
      "Separate memory is the big difference. When a worker changes a global variable, it changes its own copy, and your main program never sees it. So write workers as functions that take everything they need as arguments and return their answer.",
      "Arguments and results must travel between processes, so Python turns them into bytes and back. This is called **pickling**. Numbers, strings, lists, dicts and most simple objects can be pickled. A lambda or a function defined inside another function can't, because functions are sent by name and the worker has to find that name in your module. Define worker functions at the top level of a file.",
      "How a worker starts also matters. With the **spawn** method, the default on Windows and macOS, each worker begins as a fresh Python and imports your file. Linux used to copy the parent process with **fork**, and since Python 3.14 the default there is **forkserver**. If your file creates the pool at the top level, importing it would create another pool. `if __name__ == \"__main__\":` prevents that, because the name is different when a worker imports the file.",
      "Processes cost more than threads: they take longer to start, use more memory, and every item has to be pickled both ways. For tiny jobs that costs more than the job itself. Send work in larger **chunks**, and measure against the plain sequential version.",
    ],
    simpleCode: py`
import os
from concurrent.futures import ProcessPoolExecutor

counter = 0                          # every process has its own copy

def bump(amount):                    # top level, so it can be pickled
    global counter
    counter += amount
    return counter, os.getpid()      # send the answer back

if __name__ == "__main__":           # only the main program runs this
    with ProcessPoolExecutor(max_workers=1) as pool:
        first, worker_pid = pool.submit(bump, 5).result()
        second, _ = pool.submit(bump, 5).result()

    print("inside the worker:", first, second)
    print("in the main program:", counter)
    print("same process:", worker_pid == os.getpid())
`,
    simpleOutput: `inside the worker: 5 10
in the main program: 0
same process: False`,
    simpleRuntime: "local",
    codeNotes: [
      "`bump` changes the global `counter` and returns its new value with `os.getpid()`, the id of the process running it.",
      "With `max_workers=1`, both jobs run in the same worker process. Its counter goes from 0 to 5 to 10.",
      "The main program's `counter` is still 0. The worker changed its own copy, so only the returned values came back.",
      "The process ids differ, which proves `bump` ran in another process.",
      "Everything that starts the pool is under the `__main__` guard, so a worker can import this file without starting a pool of its own.",
    ],
    exampleNotes: [
      "`square` is defined at the top level. The pool sends its name to the workers, and they look it up in the module.",
      "The guard `if __name__ == \"__main__\":` keeps the pool code from running when a spawned worker imports the file.",
      "`pool.map(square, [2, 3, 4])` shares three numbers between two workers. `list(...)` collects the results.",
      "`map` keeps input order, so the output is always `[4, 9, 16]`.",
      "Squaring three numbers is far too little work to be worth a process pool. The example shows the shape of the code, not a speedup.",
    ],
    mistakes: [
      { text: "Creating the pool without the guard. Where workers are spawned, each one imports the file and reaches the pool code again. Python stops this with a `RuntimeError`, and the pool breaks.", wrong: `with ProcessPoolExecutor() as pool:\n    print(list(pool.map(square, nums)))`, right: `if __name__ == "__main__":\n    with ProcessPoolExecutor() as pool:\n        print(list(pool.map(square, nums)))` },
      { text: "Passing a lambda. It has no name a worker could import, so pickling it fails.", wrong: `pool.map(lambda n: n * n, nums)`, right: `def square(n):\n    return n * n\n\npool.map(square, nums)` },
      { text: "Collecting results in a global list. Each worker appends to its own copy, and yours stays empty. Return the value instead.", wrong: `def work(n):\n    results.append(n * n)\n\npool.map(work, nums)`, right: `def work(n):\n    return n * n\n\nresults = list(pool.map(work, nums))` },
    ],
    takeaways: [
      "Processes run Python code in parallel because each has its own interpreter and GIL.",
      "Nothing is shared: pass data in as arguments and return the results.",
      "Workers must be top-level functions, and the pool belongs under the `__main__` guard.",
      "Startup and pickling cost time, so send big chunks of work.",
    ],
    interview: {
      question: "You switched a slow function to a process pool and it got slower. Why?",
      answer: "Probably the overhead is bigger than the work. Starting processes takes time, and every argument and result is pickled, copied and unpickled. If each task takes microseconds, that dominates. I'd group items into larger chunks, avoid sending big objects back and forth, and check that the work really is CPU-bound, because for I/O a thread pool is cheaper.",
    },
    solutionNotes: [
      "`square_sum` is at module level so workers can find it by name. It returns its process id with the partial sum, since a worker can't write into the caller's variables.",
      "`chunked` slices from `start` to `start + size`. A slice that runs past the end stops at the last item, so the final chunk may be shorter, and an empty list gives no chunks.",
      "`pool.map(square_sum, chunks)` sends whole chunks, not single numbers. With 10,000 numbers and chunks of 2,500, only four messages go out.",
      "The pairs are saved with `list(...)` because they are read twice: once for the total and once for the set of ids.",
      "The early return for an empty list avoids starting processes for nothing. The set may hold only one id, since one fast worker can take every chunk.",
    ],
  },

  "asyncio": {
    level: "Advanced",
    analogy: "One waiter serves ten tables. After taking an order the waiter doesn't stand at the kitchen door; they go to another table until the food is ready. This works as long as nobody holds the waiter up. If one guest tells a twenty-minute story, all ten tables wait.",
    explain: [
      "A thread per connection gets expensive when you have thousands of connections that mostly sit idle. **asyncio** handles them all on one thread. While one task waits for the network, the thread works on another. The part that keeps track of what is ready to run next is called the **event loop**.",
      "`async def` defines a **coroutine function**. Calling it does not run it. You get back a **coroutine**, an object that is ready to run later. It runs when you `await` it, or when you hand it to the event loop as a **task**. `asyncio.run(main())` starts the loop and runs your first coroutine.",
      "`await` means \"wait for this, and let others run if I have to wait\". Tasks can only switch at such points. Between two awaits, no other task on the loop can run, which makes many small updates safe without a lock. A rule that spans an `await` still needs care.",
      "Awaiting one call after another is sequential, because the second only starts when the first is finished. To overlap them, use `asyncio.gather(a(), b())`, which runs all of them and returns results in the order you listed them. `asyncio.TaskGroup` (Python 3.11+) does a similar job and cancels the remaining tasks when one fails; `gather` leaves them running.",
      "The most common mistake is a **blocking call**. `time.sleep(1)`, a normal HTTP library or a heavy calculation never gives up the thread, so every other task is frozen. Use `await asyncio.sleep`, an async library, or `await asyncio.to_thread(func)` to move blocking I/O to a thread.",
      "**Cancellation** is how a task is told to stop, for example when `asyncio.timeout(1)` expires. A `CancelledError` is raised inside the task at the `await` where it is waiting. Do your cleanup in `finally`, and if you catch `CancelledError`, raise it again. Otherwise the task carries on as if nobody had asked it to stop.",
    ],
    simpleCode: py`
import asyncio

async def cook(name, seconds):
    print("start", name)
    await asyncio.sleep(seconds)     # others can run during this wait
    print("done", name)
    return name

async def main():
    # Calling a coroutine function does not run it yet.
    waiting = cook("tea", 0.01)
    print(type(waiting).__name__)
    await waiting                    # now it runs

    # gather overlaps the waits and keeps the argument order.
    meal = await asyncio.gather(cook("toast", 0.2), cook("eggs", 0.05))
    print(meal)

asyncio.run(main())
`,
    simpleOutput: `coroutine
start tea
done tea
start toast
start eggs
done eggs
done toast
['toast', 'eggs']`,
    simpleRuntime: "local",
    codeNotes: [
      "`cook(\"tea\", 0.01)` prints nothing. It only creates a coroutine object, which is why `coroutine` appears before `start tea`.",
      "`await waiting` runs it to the end before `main` continues.",
      "`gather` starts both calls. `toast` runs until its `await`, then `eggs` gets a turn, so both print `start` before either prints `done`.",
      "`eggs` waits less, so it finishes first. The returned list still puts `toast` first, because `gather` follows the order of its arguments.",
      "`asyncio.run(main())` creates the event loop, runs `main`, and closes the loop. You normally call it once per program.",
    ],
    exampleNotes: [
      "`work` waits with `asyncio.sleep`, which stands in for a network call, then returns the doubled value.",
      "`work(1)` and `work(2)` are only coroutine objects until `gather` schedules them.",
      "Both waits overlap, so the total is about 0.01 seconds, not 0.02.",
      "`await asyncio.gather(...)` pauses `main` until both are finished and gives a list in argument order: `[2, 4]`.",
      "The `__main__` guard means importing this file won't start the event loop.",
    ],
    mistakes: [
      { text: "Calling a coroutine function without `await`. Nothing is saved, and Python only warns that the coroutine was never awaited.", wrong: `async def handler():\n    save(user)`, right: `async def handler():\n    await save(user)` },
      { text: "Blocking the event loop. `time.sleep` holds the only thread, so every task stops, not only this one.", wrong: `async def poll():\n    time.sleep(1)`, right: `async def poll():\n    await asyncio.sleep(1)` },
      { text: "Awaiting in a loop and expecting overlap. Each call finishes before the next starts.", wrong: `for url in urls:\n    pages.append(await fetch(url))`, right: `pages = await asyncio.gather(\n    *(fetch(url) for url in urls)\n)` },
      { text: "Calling `asyncio.run` inside a coroutine or a notebook, where a loop is already running. It raises a `RuntimeError`. Use `await` there.", wrong: `async def handler():\n    asyncio.run(fetch(url))`, right: `async def handler():\n    await fetch(url)` },
    ],
    takeaways: [
      "asyncio runs many waiting tasks on one thread.",
      "A coroutine does nothing until it is awaited or made into a task.",
      "Use `gather` or a `TaskGroup` to overlap waits.",
      "One blocking call freezes every task on the loop.",
      "Clean up in `finally`, and let `CancelledError` through.",
    ],
    interview: {
      question: "When would you choose asyncio over threads?",
      answer: "When I have a lot of connections that are mostly waiting, such as thousands of open sockets, and async libraries for what I'm calling. A task is much lighter than a thread, and tasks only switch at an await, so shared state is easier to reason about. If my libraries are blocking and I need a few dozen concurrent calls, a thread pool is simpler. Neither one helps with CPU-heavy Python.",
    },
    solutionNotes: [
      "The `Semaphore(limit)` is a counter of free places. `async with semaphore` takes one and gives it back at the end, so at most `limit` fetches run at once.",
      "`bounded` wraps each fetch. All of these coroutines start together, but only `limit` of them get past the semaphore; the rest wait there.",
      "`gather` returns results in input order, so nothing needs sorting even when later keys finish first.",
      "`asyncio.timeout` covers the whole `gather`. When it expires, the `gather` is cancelled, and that cancels every fetch inside it. Each one's `finally` runs before the `with` block raises `TimeoutError`.",
      "Keys still waiting at the semaphore are cancelled there, so their fetch never starts.",
    ],
  },

  "concurrency-design": {
    level: "Advanced",
    analogy: "You post a payment form and never get a confirmation. Did they not receive it, or was only the reply lost? If you post it again you might pay twice. A reference number on the form solves it: when a second copy arrives, the office sees the same number and confirms without charging you again.",
    explain: [
      "Choosing a model is the first step. If the work waits on I/O, start with threads, or with asyncio when there are very many connections. If it calculates in pure Python, start with processes. The harder part of a real system is what happens when something is slow, fails, or has to stop.",
      "**Put a limit on everything.** That means the number of workers, the length of the queue and the time you wait. Without a limit, a slow service makes work pile up until you run out of memory or connections. With limits, the program slows down or refuses new work, which is something you can see and handle.",
      "**A timeout has an unclear meaning.** It says you stopped waiting. It does not say the work failed. The server may have finished the job and only the reply was lost. So before you repeat a request, ask whether it is **idempotent**: does doing it twice have the same effect as doing it once? Reading a page is. Charging a card is not, unless you send a unique id that lets the server recognise the repeat.",
      "**Retry only what might work next time.** A dropped connection is worth another try; invalid data will fail again. Set a maximum number of attempts, and wait longer before each one, which is called **exponential backoff**. Add **jitter**, a small random change to the wait, so that a thousand clients don't all return in the same second. When every client retries at once, the service can't recover; that is a **retry storm**.",
      "**Never lose an error.** Collect failures next to the results, with enough detail to know which item failed. A job that reports success for 990 of 1,000 items must also be able to name the other ten.",
      "**Plan the shutdown.** Stop accepting work, let running jobs finish or cancel them, then wait for the workers to end. Finally, measure throughput, latency, memory and error rate under a realistic load, not only on the happy path.",
    ],
    simpleCode: py`
charges = {}          # the server's record: request id -> amount

def server_charge(request_id, amount, reply_lost):
    if request_id not in charges:       # do the work only once per id
        charges[request_id] = amount
    if reply_lost:
        raise TimeoutError              # done, but the client can't know
    return "charged"

def client_charge(request_id, amount, lost_replies):
    for attempt in range(1, 4):         # at most three attempts
        try:
            return server_charge(request_id, amount, attempt <= lost_replies)
        except TimeoutError:
            print(request_id, "attempt", attempt, "timed out")
            # real code would sleep here, longer each time
    return "unknown"

print(client_charge("order-1", 50, lost_replies=1))
print(client_charge("order-2", 30, lost_replies=3))
print(charges)
`,
    simpleOutput: `order-1 attempt 1 timed out
charged
order-2 attempt 1 timed out
order-2 attempt 2 timed out
order-2 attempt 3 timed out
unknown
{'order-1': 50, 'order-2': 30}`,
    codeNotes: [
      "`server_charge` checks the request id first. A repeated id does not add a second charge, which makes the operation idempotent.",
      "`reply_lost` simulates the awkward case: the charge is recorded, and then the client gets a timeout.",
      "For `order-1`, the first reply is lost and the second attempt succeeds. The customer is charged 50 once, although the server was called twice.",
      "For `order-2`, all three replies are lost. The client returns `unknown` and not `failed`, because `charges` shows that the 30 was in fact taken.",
      "The loop is limited to three attempts, so a dead server can't keep the client busy forever.",
    ],
    exampleNotes: [
      "`fetch_simulated` stands in for a network call. It rejects bad input with a `ValueError`, an error that a retry could never fix.",
      "`max_workers=2` limits how many calls run at once.",
      "`submit` returns a future at once, and the call runs on a pool thread.",
      "`future.result(timeout=1)` waits at most one second. Here the result, 30, is ready almost immediately. A slower call would raise `TimeoutError`, but the call itself would keep running.",
      "Leaving the `with` block waits for the pool's threads, so the program has a clean shutdown.",
    ],
    mistakes: [
      { text: "Retrying every exception. A `ValueError` from bad input fails the same way each time, and retrying hides the bug. Name the errors that are worth another try.", wrong: `try:\n    result = call()\nexcept Exception:\n    schedule_retry()`, right: `try:\n    result = call()\nexcept (ConnectionError, TimeoutError):\n    schedule_retry()` },
      { text: "Retrying immediately in a tight loop. You hit the service hardest exactly when it is struggling. Wait longer each time, and add some randomness.", wrong: `while not ok:\n    ok = call()`, right: `for attempt in range(4):\n    if call():\n        break\n    time.sleep(2 ** attempt + random.random())` },
      { text: "Retrying a payment, an email or an order without a unique id. If only the reply was lost, the action happens twice.", wrong: `post("/pay", amount=50)`, right: `post("/pay", amount=50, idempotency_key=order_id)` },
    ],
    takeaways: [
      "Pick the model from the bottleneck: waiting or calculating.",
      "Limit workers, queue length, waiting time and number of retries.",
      "A timeout means \"unknown\", not \"failed\". Make repeats safe before you retry.",
      "Report every failure with its item, and make sure shutdown can finish.",
    ],
    interview: {
      question: "Design a job that calls an external API for 100,000 records. What do you think about first?",
      answer: "The API's limits, since they set my concurrency. The work is I/O, so I'd use a bounded pool of threads or an asyncio semaphore, and feed it from a bounded queue so I never hold everything in memory. Each call gets a timeout, and temporary errors get a few retries with backoff and jitter. Writes carry an idempotency key so a repeat is safe. I'd save progress and failures per record, so the job can restart where it stopped.",
    },
    solutionNotes: [
      "`_attempt` runs inside the worker thread and holds the whole retry loop. `range(retries + 1)` gives the first try plus `retries` extra ones.",
      "`except RETRYABLE` catches only `ConnectionError` and `TimeoutError`. Any other exception leaves the function at once, so it is never retried.",
      "On the last attempt, the plain `raise` sends the original exception on. The future stores it, and `future.result()` raises it again in the main thread.",
      "Each `result()` call has its own `try/except`, so every item ends up in exactly one of the two dicts.",
      "Leaving the `with` block waits for the worker threads. That is how the function keeps its promise that every thread has finished when it returns.",
    ],
  },
};
