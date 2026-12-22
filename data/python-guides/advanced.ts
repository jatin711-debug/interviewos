import type { PyGuide } from "./types";

const py = (strings: TemplateStringsArray, ...values: unknown[]) => String.raw(strings, ...values).replace(/^\n/, "");

export const ADVANCED_GUIDES: Record<string, PyGuide> = {
  "mutability-copy": {
    level: "Intermediate",
    analogy: "Sharing a link to an online document gives someone the same document, so their edits show up for you. A shallow copy is a new cover page whose links still lead to your original attachments. A deep copy duplicates the cover page and every attachment, so nothing is shared any more.",
    explain: [
      "An object is **mutable** if it can be changed after it is created, and **immutable** if it can't. Lists, dictionaries, sets and most objects of your own classes are mutable. Numbers, strings and tuples are immutable. This matters because a variable in Python holds a **reference**, a link to an object, and several variables can link to the same object.",
      "Assignment never copies. After `b = a`, both names refer to one object. If that object is mutable, a change made through `b` is visible through `a`. If it is immutable, sharing is harmless, because nobody can change it. The only thing you can do is point a name at a different object, which is called **rebinding**, and that affects only that one name.",
      "Function calls work the same way. The parameter is a new name for the caller's object. Changing the object with `tags.append(...)` is visible to the caller. Rebinding the parameter with `tags = [...]` isn't. This is why it helps to decide, for each function, whether it changes its input or returns something new, and never to do both silently.",
      "A **shallow copy** makes a new outer container and fills it with the same inner references. You get one from `list.copy()`, `dict.copy()`, `copy.copy(x)`, a list slice, or `{**d}`. It is enough when the items are immutable. When the items are lists or dictionaries, the inner objects are still shared.",
      "A **deep copy**, made with `copy.deepcopy(x)`, copies the containers at every level, so changes to one structure can't reach the other. It remembers what it has already copied, so structures that contain themselves don't loop forever. It has a price: time and memory grow with the size of the whole structure. Some objects, such as open files and locks, can't be deep-copied and raise a `TypeError`.",
      "Often the best answer is to avoid the question. If data is shared between functions or threads, use tuples, frozen dataclasses, or functions that return new values. If nobody can change an object, nobody needs a protective copy of it.",
    ],
    simpleCode: py`
from copy import deepcopy

# 1. Changing an object is visible to the caller. Rebinding a name is not.
def add_tag(tags):
    tags.append("new")

def replace_tags(tags):
    tags = ["other"]

mine = ["old"]
add_tag(mine)
replace_tags(mine)
print(mine)

# 2. A shallow copy has its own top level but shares nested objects.
user = {"name": "Ada", "langs": ["py"]}
shallow = user.copy()
shallow["name"] = "Lin"
shallow["langs"].append("go")
print(user)

# 3. A deep copy shares no list or dictionary.
deep = deepcopy(user)
deep["langs"].append("rust")
print(user["langs"], deep["langs"])

# 4. A tuple is fixed, but a list inside it can still change.
pair = ([1], 2)
pair[0].append(9)
print(pair)
`,
    simpleOutput: `['old', 'new']
{'name': 'Ada', 'langs': ['py', 'go']}
['py', 'go'] ['py', 'go', 'rust']
([1, 9], 2)`,
    codeNotes: [
      "`add_tag` changes the caller's list, so `new` appears in `mine`. `replace_tags` only points its own local name at a new list, so the caller sees nothing.",
      "`shallow[\"name\"] = \"Lin\"` replaces a value in the copy's own top level, so `user` still says `Ada`.",
      "`shallow[\"langs\"].append(\"go\")` goes into the shared list. That is why `go` shows up in `user`.",
      "After `deepcopy`, the two `langs` lists are separate objects. Adding `rust` to one doesn't touch the other.",
      "The tuple still holds the same two references as before. The list that the first one leads to has changed.",
    ],
    exampleNotes: [
      "`original.copy()` creates a new outer list, but its items are the same two inner lists.",
      "`deepcopy(original)` creates a new outer list and new inner lists.",
      "`shallow[0].append(9)` changes the inner list that `shallow` and `original` share. So `original` prints as `[[1, 9], [2]]`.",
      "`deep` prints as `[[1], [2]]`. Its inner lists were made before the append and are separate from the originals.",
      "If the code had run `shallow.append([3])` instead, `original` wouldn't have changed, because the outer lists are different.",
    ],
    mistakes: [
      { text: "Using a mutable default argument. The default is created once, when the function is defined, so every call that relies on it shares one list.", wrong: `def add(item, items=[]):\n    items.append(item)\n    return items`, right: `def add(item, items=None):\n    items = [] if items is None else items\n    items.append(item)\n    return items` },
      { text: "Using a shallow copy to protect nested data. Changing an inner dictionary still changes the original.", wrong: `settings = DEFAULTS.copy()\nsettings["db"]["port"] = 6000   # changes DEFAULTS`, right: `settings = deepcopy(DEFAULTS)\nsettings["db"]["port"] = 6000` },
      { text: "Expecting `+=` on a list to make a new list. It extends the existing list in place, so other names for it see the change. `a = a + [3]` creates a new one.", wrong: `b = a\na += [3]          # b changes too`, right: `b = a\na = a + [3]       # b stays the same` },
    ],
    takeaways: [
      "Assignment and function calls share objects; they never copy them.",
      "Changing an object is seen through every name for it. Rebinding affects one name.",
      "A shallow copy has a new outer container with shared contents; a deep copy duplicates nested containers too.",
      "Immutable data can be shared safely without copying.",
    ],
    interview: {
      question: "Does Python pass arguments by value or by reference?",
      answer: "Neither term fits exactly; people often call it pass by object reference, or pass by assignment. The parameter becomes another name for the caller's object. If the function mutates that object, the caller sees it, but if it assigns something new to the parameter, only the local name changes. So a function can append to my list, but it can't make my variable point at a different list.",
    },
    solutionNotes: [
      "`deepcopy(base)` runs once at the start. From then on, `merged` belongs only to this function, so `_merge_into` can change it freely.",
      "`target.get(key)` returns `None` when the key is new, and `isinstance(None, dict)` is `False`. One condition therefore covers both a missing key and a value that isn't a dictionary.",
      "When both sides are dictionaries, the function calls itself on that pair, so keys found only in `base`, such as the port, are kept.",
      "Otherwise the override value wins. This includes lists, which are replaced and not joined, and cases where a dictionary meets a plain value.",
      "`deepcopy(value)` on assignment matters as much as the first copy. Without it, the result would share lists and dictionaries with `override`, and editing the result would change that input.",
    ],
  },
  "decorators": {
    level: "Advanced",
    analogy: "Think of gift wrap. The present inside is unchanged, but anyone who wants it now goes through the wrapping first. A decorator does this to a function: callers use the same name, but they reach a wrapper that can do something before and after passing the call on.",
    explain: [
      "Sometimes you want the same extra behavior around many functions: log each call, measure the time, check permissions, try again after a failure. Copying that code into every function is repetitive and easy to get wrong. A **decorator** lets you write it once and apply it with one line.",
      "It works because functions in Python are ordinary values. You can store one in a variable, pass one to another function, and return one. A function that takes or returns a function is called a **higher-order function**, and a decorator is usually one that does both.",
      "The second ingredient is the **closure**. When a function is defined inside another function, it can use the outer function's variables, and it keeps access to them after the outer function has returned. Each call to the outer function creates a fresh set. If the inner function needs to assign to such a variable, it must declare it with `nonlocal`; otherwise Python treats it as a new local variable.",
      "Put together: a decorator receives a function, defines an inner **wrapper** that remembers it through a closure, and returns the wrapper. The line `@loud` above `def greet` is shorthand for `greet = loud(greet)`. It runs once, when the function is defined. The wrapper runs on every call.",
      "A general wrapper accepts `*args, **kwargs`, which collect all positional and keyword arguments, and passes them on unchanged. It must also return the result; if you forget, every decorated function returns `None`. Add `@functools.wraps(function)` to the wrapper, so that it keeps the original name and docstring. Without it, tracebacks, logs and help text show `wrapper` instead of the real name.",
      "A decorator with settings, such as `@retry(3)`, needs one more layer. `retry(3)` runs first and returns the actual decorator, which then receives the function. That is why you see three nested `def` lines: one for the settings, one for the function, and one for each call. The benefit is real, but so is the cost: readers of the call site can't see the extra behavior, so keep it small and predictable.",
    ],
    simpleCode: py`
from functools import wraps

# 1. A closure: add() remembers total between calls.
def make_counter():
    total = 0
    def add(amount):
        nonlocal total
        total += amount
        return total
    return add

counter = make_counter()
counter(5)
print(counter(2))

# 2. A decorator takes a function and returns a wrapper.
def loud(function):
    @wraps(function)
    def wrapper(*args, **kwargs):
        result = function(*args, **kwargs)
        return result.upper() + "!"
    return wrapper

@loud
def greet(name):
    return "hi " + name

print(greet("sam"), greet.__name__)

# 3. The @ line is shorthand for this.
def leave(name):
    return "bye " + name

leave = loud(leave)
print(leave(name="kim"))
`,
    simpleOutput: `7
HI SAM! greet
BYE KIM!`,
    codeNotes: [
      "`make_counter` has finished by the time you call `counter(5)`, yet `total` is still there. The inner function keeps it, so the second call adds 2 to 5 and prints 7.",
      "`nonlocal total` lets `add` assign to the outer variable. Without it, `total += amount` raises an `UnboundLocalError`.",
      "`wrapper` calls the original function first, changes the result, and returns it. This code runs on every call to `greet`.",
      "`greet.__name__` prints `greet` because of `@wraps`. Without that line it would print `wrapper`.",
      "`leave = loud(leave)` does by hand what `@loud` does. The keyword argument `name=\"kim\"` arrives through `**kwargs`.",
    ],
    exampleNotes: [
      "`announce` receives the `square` function, builds `wrapper` around it, and returns `wrapper`. This happens once, when `square` is defined, and prints nothing.",
      "`function` is a variable of `announce`. `wrapper` still has access to it later, because `wrapper` is a closure.",
      "Calling `square(4)` really calls `wrapper(4)`. It prints `calling square` first, and then runs the original function.",
      "`return function(*args, **kwargs)` passes the arguments on and hands back the result, 16, which the outer `print` shows.",
    ],
    mistakes: [
      { text: "Forgetting to return the result from the wrapper. The original function runs, but every caller receives `None`.", wrong: `def wrapper(*args, **kwargs):\n    function(*args, **kwargs)`, right: `def wrapper(*args, **kwargs):\n    return function(*args, **kwargs)` },
      { text: "Calling the function inside the decorator instead of returning a wrapper. It runs once at definition time, and the name ends up bound to its result.", wrong: `def announce(function):\n    print("calling")\n    return function()`, right: `def announce(function):\n    def wrapper(*args, **kwargs):\n        print("calling")\n        return function(*args, **kwargs)\n    return wrapper` },
      { text: "Creating closures in a loop and expecting each to remember its own value. A closure keeps the variable, not a snapshot, so all of them see the last value. A default argument stores the value at definition time.", wrong: `makers = [lambda: i for i in range(3)]\n# each call returns 2`, right: `makers = [lambda i=i: i for i in range(3)]\n# calls return 0, 1, 2` },
    ],
    takeaways: [
      "`@decorator` above a function means `function = decorator(function)`.",
      "The decorator runs once at definition; the wrapper runs on every call.",
      "Accept `*args, **kwargs`, return the result, and use `functools.wraps`.",
      "A decorator with settings needs three layers: settings, function, call.",
    ],
    interview: {
      question: "What is a decorator, and what does functools.wraps do?",
      answer: "A decorator is a callable that takes a function and returns a replacement, usually a wrapper that adds behavior and then calls the original. The @ syntax rebinds the function's name to whatever the decorator returns. The side effect is that the name and docstring you see now belong to the wrapper. functools.wraps copies that metadata from the original and sets __wrapped__, so debugging and introspection tools still work.",
    },
    solutionNotes: [
      "There are three layers. `retry(times, exceptions)` takes the settings, `decorate(func)` takes the function, and `wrapper` runs on each call. The inner layers reach the outer variables through closures.",
      "`range(1, times + 1)` counts the attempts from 1, so `attempt == times` is true exactly on the last one.",
      "`return` inside `try` leaves the loop on the first success, so no more attempts are made.",
      "`except exceptions` accepts a tuple of exception types. An error of any other type isn't caught here, so it goes straight to the caller after one attempt.",
      "On the last attempt, a bare `raise` re-raises the exception being handled, with its original traceback. On earlier attempts the `except` block ends quietly and the loop goes on.",
    ],
  },
  "caching": {
    level: "Intermediate",
    analogy: "You look up a phone number and write it on a sticky note. Next time you read the note instead of searching again. The note is quick, but it takes up space on the desk, and it is wrong if the number has changed. Those are the same two problems every cache has: size and stale data.",
    explain: [
      "A **cache** stores results so you don't have to work them out again. **Memoization** is caching the return values of a function, using its arguments as the key. The first call with some arguments does the work and saves the answer. Later calls with the same arguments return the saved answer. A call that finds a saved answer is a **hit**; one that doesn't is a **miss**.",
      "This is only correct if the same arguments always give the same answer. A function like that, with no side effects, is called **pure**. `square(4)` is pure. A function that reads the current time, a file or a database isn't: its cached answer may be **stale**, meaning it was right once and isn't any more.",
      "Python has this built in. Put `@functools.lru_cache(maxsize=128)` above a function and it remembers up to 128 results. **LRU** means \"least recently used\": when the cache is full, the entry that hasn't been used for the longest time is removed. `maxsize=None`, or the shorter `@functools.cache`, removes that limit, so the cache can keep growing for as long as the program runs.",
      "The arguments become a dictionary key, so they must be **hashable**. Numbers, strings and tuples work; a list raises a `TypeError`. `func.cache_info()` shows hits and misses, and `func.cache_clear()` empties the cache. Check the hits: a cache that never gets any only costs memory.",
      "Memoization can change how fast an algorithm grows. A plain recursive Fibonacci solves the same small cases again and again, so its work grows exponentially. With a cache each value is worked out once, so the work is O(n). It doesn't remove the recursion itself, though: a deep first call can still hit Python's recursion limit and raise a `RecursionError`.",
      "For data that changes, you need a rule for when to forget. A common one is a **TTL**, or \"time to live\": an entry counts as fresh for, say, 60 seconds and is then worked out again. `lru_cache` has no TTL option, so you write that part yourself or use a library. Choose the time by asking how wrong an old answer is allowed to be.",
    ],
    simpleCode: py`
from functools import lru_cache

# 1. A cache by hand: a dictionary from argument to result.
saved = {}

def double(n):
    if n not in saved:
        print("working out", n)
        saved[n] = n * 2
    return saved[n]

print(double(4))
print(double(4))     # no work this time

# 2. lru_cache does the same, and can limit the size.
@lru_cache(maxsize=2)
def square(n):
    print("squaring", n)
    return n * n

square(1)
square(2)
square(1)            # a hit, and 1 is now the most recent
square(3)            # the cache is full, so 2 is removed
square(2)            # must be worked out again
print(square.cache_info())
`,
    simpleOutput: `working out 4
8
8
squaring 1
squaring 2
squaring 3
squaring 2
CacheInfo(hits=1, misses=4, maxsize=2, currsize=2)`,
    codeNotes: [
      "The first `double(4)` finds nothing saved, does the work, and stores 8. The second call goes straight to the return line, so `working out 4` prints once.",
      "`maxsize=2` means at most two results are kept.",
      "`square(1)` the second time prints nothing, because it is a hit. It also marks 1 as recently used.",
      "`square(3)` needs room, so the least recently used entry goes. That is 2, not 1, which is why the later `square(2)` prints again.",
      "`cache_info()` reports 1 hit and 4 misses, with 2 entries stored now (`currsize`).",
    ],
    exampleNotes: [
      "`@lru_cache(maxsize=128)` replaces `fib` with a cached version. The recursive calls inside the function use the name `fib`, so they go through the cache too.",
      "Values below 2 are returned directly. They are the **base cases** that stop the recursion.",
      "`fib(10)` needs only `fib(0)` to `fib(10)`, so the function body runs 11 times. Without a cache it would run 177 times.",
      "The last line checks that there were some hits. There are 8, all from the second call in `fib(n - 1) + fib(n - 2)`, which asks for a value the first call has already saved.",
    ],
    mistakes: [
      { text: "Changing a list that came from a cache. The cache hands out the same object each time, so your change becomes part of every later answer. Return an immutable value such as a tuple.", wrong: `@lru_cache\ndef roles(user):\n    return ["read"]\n\nroles("ada").append("admin")`, right: `@lru_cache\ndef roles(user):\n    return ("read",)` },
      { text: "Passing an unhashable argument to a cached function. A list raises a `TypeError`. Convert it to a tuple at the call.", wrong: `total([1, 2, 3])          # total uses lru_cache`, right: `total(tuple([1, 2, 3]))` },
      { text: "Putting `lru_cache` on a method. `self` becomes part of the key, so the cache keeps every instance alive until its entry is removed. For a value worked out once per object, use `cached_property`.", wrong: `class Report:\n    @lru_cache(maxsize=None)\n    def total(self):\n        return sum(self.rows)`, right: `class Report:\n    @cached_property\n    def total(self):\n        return sum(self.rows)` },
    ],
    takeaways: [
      "Cache a function only if the same arguments should give the same answer.",
      "`lru_cache` needs hashable arguments, and a `maxsize` stops it from growing forever.",
      "Every cache needs an answer to \"when is this entry too old?\".",
      "Don't change objects returned from a cache.",
      "Memoization removes repeated work, not recursion depth.",
    ],
    interview: {
      question: "What should you think about before adding a cache?",
      answer: "First, whether it will get hits: are the same inputs requested often, and is the work expensive enough to matter? Then correctness: how stale can an answer be, and what clears it when the data changes? Then size, because an unbounded cache can end up as a memory leak. In Python I'd use lru_cache with a maxsize for pure functions, check cache_info, and use a TTL or explicit invalidation for data that changes.",
    },
    solutionNotes: [
      "`cache` is created inside `decorate`, so each decorated function has its own dictionary. It maps the `args` tuple to a pair: the value and the time it was stored.",
      "`cache.get(args)` returns `None` when there is no entry. The entry itself is a tuple, so a function that returns `None` is still cached correctly.",
      "`now - entry[1] < ttl` uses a strict less-than, so an entry exactly `ttl` seconds old counts as expired, as the task requires.",
      "On a miss or an expired entry, the function runs and the new pair replaces the old one. If the function raises, nothing is stored.",
      "An unhashable argument makes `cache.get(args)` raise a `TypeError`, because the tuple's hash depends on its contents. `wrapper.cache_clear = cache.clear` attaches the dictionary's own `clear` method.",
    ],
  },
  "debugging-observability": {
    level: "Intermediate",
    analogy: "A pilot has two things: instruments that show what is happening now, and a flight recorder that explains afterwards what went wrong. Logs, metrics and tracebacks play those roles for a program. If you add them only after the crash, the recording you need doesn't exist.",
    explain: [
      "**Debugging** is finding out why a program does something you didn't expect. **Observability** is how much you can learn about a running program from what it reports. The two are connected: when code runs on a server, you often can't stop it and look around, so what it recorded is all you have.",
      "When Python fails, it prints a **traceback**, the list of calls that led to the error. Read it from the bottom. The last line gives the exception type and message, and the lines above it show where it happened. The deepest call is often inside a library, so look upwards from there for the nearest line in your own code. That line, or the values passed to it, is usually where to start.",
      "Next, **reproduce** the problem with the smallest input that still fails. If `average` breaks on a file with 10,000 rows, try `[]`, then one row, then two. A small case makes the cause easier to see, and it becomes a **regression test**: a test that fails before your fix, passes after it, and stays in the project so the bug can't quietly return. `breakpoint()` pauses the program so you can look at values.",
      "**Logging** is better than `print` for code that other people run. Each message has a **level**: `DEBUG`, `INFO`, `WARNING`, `ERROR` or `CRITICAL`. You choose the minimum level in one place, so detailed messages can stay in the code and be switched off. Inside an `except` block, `logger.exception(\"...\")` records your message at `ERROR` level together with the traceback.",
      "Good logs carry context: which request, which user ID, how many items. Without it, a thousand lines saying \"failed\" can't be told apart. But logs are copied, stored and read by many people, so never write passwords, tokens or personal data into them. Remove sensitive fields before the log call, not afterwards.",
      "Three kinds of signal answer three questions. **Metrics** are numbers over time, such as error rate and response time; they tell you *that* something is wrong. **Traces** follow one request through several services; they show *where* the time went. **Logs** describe single events; they help explain *why*.",
    ],
    simpleCode: py`
import logging
import sys

# Send logs to normal output, and hide anything below INFO.
logging.basicConfig(stream=sys.stdout, level=logging.INFO,
                    format="%(levelname)s %(name)s: %(message)s", force=True)
log = logging.getLogger("shop")

def average(prices):
    return sum(prices) / len(prices)

def report(order_id, prices):
    log.debug("prices=%s", prices)      # below INFO, so not shown
    log.info("order=%s items=%s", order_id, len(prices))
    try:
        return average(prices)
    except ZeroDivisionError as error:
        log.error("order=%s failed: %s", order_id, type(error).__name__)
        return None

print(report("A1", [4, 6]))
print(report("A2", []))                 # the smallest input that fails

# A regression test, written once the cause is known.
def safe_average(prices):
    return sum(prices) / len(prices) if prices else None

assert safe_average([]) is None
assert safe_average([4, 6]) == 5
print("tests passed")
`,
    simpleOutput: `INFO shop: order=A1 items=2
5.0
INFO shop: order=A2 items=0
ERROR shop: order=A2 failed: ZeroDivisionError
None
tests passed`,
    codeNotes: [
      "`basicConfig` is called once, at the start of the program. `stream=sys.stdout` sends logs to normal output; by default they go to **standard error**, a separate stream. `force=True` replaces any logging setup that already exists.",
      "`logging.getLogger(\"shop\")` returns a named logger. The name appears in each line, so you can tell which part of the program is speaking.",
      "`log.debug` prints nothing, because `DEBUG` is below the `INFO` minimum. Change the level in `basicConfig` and it would appear.",
      "Both log lines for `A2` include the order ID, so the error can be matched to its request. The function then returns `None`, which is printed.",
      "The empty list is the smallest failing case. The two `assert` lines turn it into a regression test: they stay silent if the behavior is right and raise an `AssertionError` if it isn't.",
    ],
    exampleNotes: [
      "`basicConfig` sets the minimum level to `INFO` and the format to `level: message`.",
      "`getLogger(\"demo\")` gives the program its own named logger. It uses the setup from `basicConfig`, because messages are passed up to the **root logger**, the one that `basicConfig` configures.",
      "`logger.info(\"processed %s events\", 3)` keeps the template and the value separate. `logging` fills in the `%s` only when the message is actually going to be written.",
      "The format turns the record into `INFO: processed 3 events`. By default this goes to standard error, not standard output, although a terminal usually shows both together.",
    ],
    mistakes: [
      { text: "Catching everything and hiding it. The program carries on with bad data, and there is no record of what failed. Catch what you expect, and log it with the traceback.", wrong: `try:\n    save(order)\nexcept Exception:\n    pass`, right: `try:\n    save(order)\nexcept OSError:\n    logger.exception("saving order=%s failed", order_id)\n    raise` },
      { text: "Logging a whole request or user object. It often contains a password or token. Log an ID and the few fields you need.", wrong: `logger.info("login %s", request_body)`, right: `logger.info("login user_id=%s", user_id)` },
      { text: "Building the message with an f-string. The text is built even when the level is switched off, and tools can no longer group messages by their template. Pass the values as arguments.", wrong: `logger.debug(f"rows={rows}")`, right: `logger.debug("rows=%s", rows)` },
    ],
    takeaways: [
      "Read a traceback from the bottom, then find the nearest line in your own code.",
      "Shrink the failing input, turn it into a test, and then fix the bug.",
      "Use `logger.exception` inside `except` to keep the traceback.",
      "Log IDs and counts, never passwords or tokens.",
      "Metrics show that something is wrong, traces show where, and logs help explain why.",
    ],
    interview: {
      question: "A request fails in production but works on your machine. How do you investigate?",
      answer: "I'd start with the evidence: find the failing request by its ID in the logs and read the traceback up to the first frame in our code. Then I'd compare what differs, such as the input, configuration, versions and data size, and try to reproduce it with the smallest input that still fails. If the logs don't say enough, I'd add targeted logging without sensitive data and wait for another case. Once I have the cause, I'd write a failing test first, then fix it, and check the error rate after the release.",
    },
    solutionNotes: [
      "`redact` handles three cases. A dictionary becomes a new dictionary, a list becomes a new list, and anything else is returned as it is. Because it builds new containers, the input isn't changed.",
      "`str(key).lower() in SENSITIVE` ignores letter case, and `str` means a key that isn't text doesn't cause an error. When a key matches, the whole value becomes `***`, even if it is a dictionary.",
      "`log_event` passes the event and request ID as arguments, so the message is `login request_id=req-42`. `extra={\"payload\": ...}` attaches the redacted data to the log record as `record.payload`, where a handler or formatter can read it.",
      "`safe_call` uses `logger.exception` inside the `except` block, so the record keeps the traceback. `logger.error` with only the message would lose it.",
      "`getattr(func, \"__name__\", func)` falls back to the object itself, because some callables, such as a `functools.partial`, have no `__name__`.",
    ],
  },
};
