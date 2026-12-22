import type { PyGuide } from "./types";

const py = (strings: TemplateStringsArray, ...values: unknown[]) => String.raw(strings, ...values).replace(/^\n/, "");

export const PROGRAMMING_GUIDES: Record<string, PyGuide> = {
  "json": {
    level: "Beginner",
    analogy: "Think of posting flat-pack furniture. You take the table apart into a form the courier accepts, and the person at the other end follows the shared instructions to build a table again. They get a new table that matches yours, not the original one. JSON is the flat-pack form, and your Python dictionary is the table.",
    explain: [
      "Two programs can't share a Python dictionary directly, because it only exists in one program's memory. They can share text. **JSON** is a widely used text format for structured data, and nearly every language can read and write it. That is why web APIs, config files and logs use it so often.",
      "Turning a value into text is called **serializing**. `json.dumps(value)` does it and returns a `str`. Turning the text back into Python values is called **parsing**, and `json.loads(text)` does that. The `s` at the end stands for \"string\"; `json.dump` and `json.load`, without the `s`, write to and read from an open file.",
      "JSON has only a few kinds of value, and each has a Python partner. An **object** `{}` becomes a `dict`, an **array** `[]` becomes a `list`, `true` and `false` become `True` and `False`, and `null` becomes `None`. A number becomes an `int` if it is written like `2`, and a `float` if it is written like `2.0`.",
      "JSON has fewer types than Python, so a round trip can change your data. A tuple comes back as a list. Dictionary keys come back as text, because JSON keys are always strings. Dates, sets, bytes and your own classes have no JSON form at all, so `json.dumps` raises a `TypeError` until you convert them, for example with `day.isoformat()`.",
      "Text that isn't valid JSON raises `json.JSONDecodeError`, which is a kind of `ValueError`. JSON is stricter than Python here: text must use double quotes, and a trailing comma is not allowed.",
      "Successful parsing only tells you the text was well formed. It says nothing about the content. `{\"quantity\": \"two\"}` is perfect JSON, but useless if you need a number. Checking that the right fields exist and hold sensible values is a separate step called **validation**, and you should do it before using data from outside your program.",
    ],
    simpleCode: py`
import json

# 1. Python value -> JSON text.
order = {"id": "A7", "paid": True, "note": None}
text = json.dumps(order)
print(text)
print(type(text).__name__)

# 2. JSON text -> Python value.
print(json.loads(text) == order)

# 3. Some types change on the round trip.
original = {1: (10, 20)}
print(json.loads(json.dumps(original)))

# 4. Single quotes are not valid JSON.
try:
    json.loads("{'id': 1}")
except json.JSONDecodeError as error:
    print("bad JSON at column", error.colno)

# 5. Valid JSON can still hold the wrong data.
data = json.loads('{"quantity": "two"}')
print(isinstance(data["quantity"], int))
`,
    simpleOutput: `{"id": "A7", "paid": true, "note": null}
str
True
{'1': [10, 20]}
bad JSON at column 2
False`,
    codeNotes: [
      "`json.dumps(order)` builds a string. Notice that `True` became `true` and `None` became `null` in the printed text.",
      "`json.loads(text)` builds a new dictionary. It equals the original because text, `True` and `None` all survive the trip.",
      "In step 3, the key `1` comes back as `'1'` and the tuple comes back as a list. JSON has no integer keys and no tuples.",
      "Step 4 fails because JSON text needs double quotes. The error object says where parsing stopped, which helps with long documents.",
      "Step 5 parses without an error, but `isinstance` shows that the quantity isn't an `int`. Only your own check catches that.",
    ],
    exampleNotes: [
      "`payload` is a Python string that contains JSON. The outer single quotes belong to Python; the inner double quotes belong to the JSON.",
      "`json.loads(payload)` returns a normal `dict`, so `record[\"name\"]` and `record[\"active\"]` work as they would on any dictionary.",
      "`true` in the text became `True`, which is why the first line prints `Ada True`.",
      "`sort_keys=True` writes the keys in sorted order. With one key it changes nothing, but with several it keeps the text the same however the dictionary was built, which helps when you compare files.",
    ],
    mistakes: [
      { text: "Using `str()` to make JSON. It gives Python's own notation, with single quotes, `True` and `None`, which JSON parsers reject.", wrong: `body = str({"active": True})\n# {'active': True}`, right: `body = json.dumps({"active": True})\n# {"active": true}` },
      { text: "Passing a date to `json.dumps`. It raises a `TypeError` because JSON has no date type. Choose a text form yourself; ISO format is the common choice.", wrong: `json.dumps({"day": date(2025, 5, 1)})`, right: `json.dumps({"day": date(2025, 5, 1).isoformat()})` },
      { text: "Treating parsed data as checked data. A missing field gives a `KeyError` far from the real cause, and a wrong type can travel a long way before it fails.", wrong: `data = json.loads(text)\ntotal = data["count"] + 1`, right: `data = json.loads(text)\ncount = data.get("count") if isinstance(data, dict) else None\nif type(count) is not int:\n    raise ValueError("count must be an integer")\ntotal = count + 1` },
    ],
    takeaways: [
      "`dumps` makes text; `loads` reads text. Without the `s`, they work on files.",
      "Tuples become lists and dictionary keys become strings after a round trip.",
      "Dates, sets, bytes and custom objects need converting first.",
      "Parsing checks the grammar; validation checks the meaning. You need both.",
    ],
    interview: {
      question: "What can go wrong when you load JSON from an external service?",
      answer: "There are two layers. The text may not be valid JSON, in which case json.loads raises JSONDecodeError, a subclass of ValueError. Or it parses fine but has the wrong content: a missing field, a string where I expect a number, or a list instead of an object. So I parse, then validate types and ranges right at the boundary, often with Pydantic, so the rest of the code can trust the data.",
    },
    solutionNotes: [
      "`json.loads(text)` needs no `try`. `JSONDecodeError` is already a `ValueError`, so malformed text raises what the prompt asks for.",
      "The first check rejects valid JSON that isn't an object, such as `[1, 2]` or `null`. Without it, `data.get` would fail with an `AttributeError`.",
      "`data.get(\"id\")` returns `None` for a missing field, and `None` fails the `isinstance` test. One check therefore covers both missing and wrongly typed values.",
      "`isinstance(True, int)` is `True`, because `bool` is a subclass of `int`. That is why quantity tests for `bool` first and rejects it. The order also keeps `quantity < 1` from running on text.",
      "`data.get(\"gift\", False)` supplies the default only when the key is absent. The final dictionary is built by hand, so extra keys are dropped.",
    ],
  },
  "exceptions": {
    level: "Beginner",
    analogy: "Think of a shop assistant who gets a request they can't handle. They stop and pass it to their supervisor, who may pass it to the manager. Someone who knows what to do deals with it. If nobody does, the shop closes for the day. An exception travels up through the calling functions in the same way.",
    explain: [
      "Sometimes a function can't do its job. `int(\"abc\")` has no sensible answer. Returning a made-up number would hide the problem, so Python **raises an exception**: it stops the normal flow and reports what went wrong. An exception is an object with a type, such as `ValueError`, and usually a message.",
      "When an exception is raised, the rest of the function is skipped. Python looks for code that handles that type, first in the current function, then in its caller, then in the caller's caller. If nothing handles it, the program stops and prints a **traceback**, a report of the calls that led to the error.",
      "You handle an exception with `try` and `except`. Python runs the `try` block. If a matching exception is raised, it jumps straight to the `except` block and does not come back to finish the `try`. Then the program carries on after the whole statement.",
      "The type you name is a filter. `except ValueError` catches `ValueError` and its subclasses, and lets everything else pass. That is what you want: a **ValueError** means the type was right but the value was unusable, as in `int(\"abc\")`. A **TypeError** means the wrong kind of object was passed, as in `int(None)`, and that usually points to a bug you want to see.",
      "You raise your own exceptions with `raise ValueError(\"port out of range\")`. This tells callers clearly that the input was refused. Put the offending value in the message, because the person reading it will want to know what was sent.",
      "Catch an exception only where you can do something useful, such as ask again, use a fallback or show a clear message. If you can't, let it go up to someone who can. For an ordinary, expected case, a plain `if` is often clearer than an exception.",
    ],
    simpleCode: py`
# 1. A bad value jumps to except; the loop carries on.
for text in ["42", "abc", "7"]:
    try:
        number = int(text)
        print("number:", number)
    except ValueError:
        print("not a number:", text)

# 2. Raise your own exception to refuse bad input.
def half(n):
    if n % 2:
        raise ValueError(f"{n} is odd")
    return n // 2

try:
    print(half(8))
    print(half(7))
    print("this line never runs")
except ValueError as error:
    print("problem:", error)

# 3. A handler only catches the types it names.
try:
    try:
        int(None)
    except ValueError:
        print("this line never runs either")
except TypeError:
    print("TypeError went past the ValueError handler")
`,
    simpleOutput: `number: 42
not a number: abc
number: 7
4
problem: 7 is odd
TypeError went past the ValueError handler`,
    codeNotes: [
      "For `\"abc\"`, `int` raises before `number` gets a value, so the `print` below it is skipped. The loop then moves on to `\"7\"` as normal.",
      "`half(7)` raises instead of returning. The exception leaves `half` and arrives at the `except` around the call.",
      "`as error` gives the exception object a name. Printing it shows the message, `7 is odd`.",
      "`int(None)` raises a `TypeError`. The inner handler only names `ValueError`, so the exception keeps going until the outer handler catches it.",
    ],
    exampleNotes: [
      "`parse_port` has two ways to fail. `int(text)` raises a `ValueError` for text that isn't a whole number, and the function raises its own for a number outside the range.",
      "`1 <= port <= 65535` is a chained comparison. It is true only when `port` is inside both limits.",
      "The first call returns 9000, which is printed. The second call converts `\"0\"` without trouble, but fails the range check.",
      "Both kinds of failure are `ValueError`, so one `except` handles them. `error` carries the message, and the output is `Invalid: port out of range`.",
    ],
    mistakes: [
      { text: "Catching everything and carrying on. A typo inside the block raises a `NameError`, and this code hides it. A bare `except:` even catches Ctrl+C.", wrong: `try:\n    port = int(text)\nexcept:\n    pass`, right: `try:\n    port = int(text)\nexcept ValueError:\n    print("Port must be a whole number")\n    port = 8080` },
      { text: "Putting too much in the `try` block. Here a `KeyError` from inside `send_invoice` would be reported as a missing email. Keep only the line you expect to fail inside.", wrong: `try:\n    email = user["email"]\n    send_invoice(email)\nexcept KeyError:\n    print("no email on file")`, right: `try:\n    email = user["email"]\nexcept KeyError:\n    print("no email on file")\nelse:\n    send_invoice(email)` },
      { text: "Returning a special value such as `-1` for bad input. Callers can forget to check it and use it as a real port. An exception can't be ignored by accident.", wrong: `def parse_port(text):\n    return int(text) if text.isdigit() else -1`, right: `def parse_port(text):\n    return int(text)  # ValueError for bad text` },
    ],
    takeaways: [
      "An exception stops the current function and travels up the callers until something handles it.",
      "Name the specific exception you expect, and keep the `try` block small.",
      "`ValueError`: right type, bad value. `TypeError`: wrong type of object.",
      "Raise with a message that includes the bad value.",
    ],
    interview: {
      question: "Why is a bare `except:` considered bad practice?",
      answer: "Because it catches far more than the failure I had in mind. It hides programming errors such as NameError, and it even catches KeyboardInterrupt and SystemExit, so the program can become hard to stop. I catch the specific exception I can recover from and let the rest go up. At the top level of a service, except Exception can be reasonable, as long as it logs the full traceback.",
    },
    solutionNotes: [
      "`class ConfigError(ValueError)` creates a new exception type. Because it is a subclass, old code that catches `ValueError` still works, while new code can catch `ConfigError` specifically.",
      "The `try` holds only the conversion. `int(\"http\")`, `int(\"\")` and `int(\"80.5\")` all raise `ValueError`, so none of them needs its own check.",
      "`raise ConfigError(...) from error` records the original exception in `__cause__`. In the message, `{text!r}` shows the text with quotes, so an empty string stays visible as `''`.",
      "The range check sits after the `try`. If it were inside, its `ConfigError` would be caught by the same `except ValueError` and wrapped again with the wrong message.",
      "`None.strip()` raises an `AttributeError`. Nothing here catches that, so a caller's bug shows up as itself.",
    ],
  },
  "exception-flow": {
    level: "Intermediate",
    analogy: "Think of borrowing a friend's kitchen. You try a recipe. If it burns, you follow the plan for that. If it works, you serve it. Either way you wash up before you leave. Those four parts are `try`, `except`, `else` and `finally`.",
    explain: [
      "A plain `try` and `except` answers one question: what do I do if this fails? Real code has two more: what should happen only if it worked, and what must happen no matter what? Python has a block for each.",
      "The `else` block runs only when the `try` block finished without an exception. You could put that code at the end of the `try`, but then its errors would be caught by the same `except`. Moving it to `else` keeps the `try` down to the one step you expect to fail.",
      "The `finally` block runs on the way out, whatever happened: success, a handled error, an unhandled error, or a `return`. That makes it the place for **cleanup**, such as closing a connection or releasing a lock. If the function has reached a `return`, Python works out the return value, runs `finally`, and then hands the value back.",
      "That order has a trap. A `return` inside `finally` replaces the value on its way out, and it throws away any exception that was travelling up. The failure vanishes. From Python 3.14 this gives a `SyntaxWarning`. Use `finally` for cleanup only.",
      "Low-level errors are often unhelpful to callers. `KeyError: 'age'` says little; `row has no age` says more. **Exception chaining** lets you give the better message without losing the first one. `raise NewError(...) from error` stores the original in the new exception's `__cause__`, and the traceback prints both.",
      "If you raise a new exception inside `except` without `from`, Python still remembers the old one, in `__context__`. The traceback then says \"During handling of the above exception, another exception occurred\", which reads as if your handler itself broke. With `from` it says the first was \"the direct cause\" of the second. To pass the same exception up unchanged, write `raise` on its own.",
    ],
    simpleCode: py`
def divide(a, b):
    try:
        result = a / b
    except ZeroDivisionError:
        print("except: cannot divide")
        return None
    else:
        print("else: it worked")
        return result
    finally:
        print("finally: always runs")

print(divide(10, 4))
print("---")
print(divide(1, 0))
print("---")

# Chaining: a clearer error that remembers the first one.
def read_age(row):
    try:
        return row["age"]
    except KeyError as error:
        raise ValueError("row has no age") from error

try:
    read_age({"name": "Ada"})
except ValueError as error:
    print(error)
    print("caused by:", repr(error.__cause__))
`,
    simpleOutput: `else: it worked
finally: always runs
2.5
---
except: cannot divide
finally: always runs
None
---
row has no age
caused by: KeyError('age')`,
    codeNotes: [
      "`divide(10, 4)` succeeds, so `else` runs and reaches `return result`. The message from `finally` appears before 2.5 is printed, because `finally` runs before the value reaches the caller.",
      "`divide(1, 0)` skips `else` and runs `except`. Its `return None` also waits for `finally`.",
      "In `read_age`, the missing key raises a `KeyError`. The handler turns it into a `ValueError` that describes the problem in the caller's terms.",
      "`error.__cause__` is the original exception object. `repr` shows its type and content: `KeyError('age')`.",
    ],
    exampleNotes: [
      "`parse_positive(\"4\")` converts the text, runs `else`, and is about to return 4. `finally` prints `finished parsing` first, then 4 is returned and printed.",
      "`parse_positive(\"oops\")` fails inside `int`. The handler raises a clearer `ValueError`, and `from error` keeps the original.",
      "`finally` still runs while that new exception is leaving the function. That is why `finished parsing` appears a second time.",
      "The range check is in `else`, outside the reach of `except ValueError`. If it were inside `try`, `must be positive` would be caught and replaced by `expected an integer`.",
      "The last line prints the new message and the type of `__cause__`. Both exceptions happen to be `ValueError`, but they are different objects.",
    ],
    mistakes: [
      { text: "Returning from `finally`. The exception is discarded, and the caller sees a normal result.", wrong: `def load(path):\n    file = open(path, encoding="utf-8")\n    try:\n        return file.read()\n    finally:\n        file.close()\n        return ""`, right: `def load(path):\n    file = open(path, encoding="utf-8")\n    try:\n        return file.read()\n    finally:\n        file.close()` },
      { text: "Replacing an exception with only its text. The original type and traceback are no longer marked as the cause, which makes debugging harder.", wrong: `try:\n    port = int(text)\nexcept ValueError as error:\n    raise ConfigError(str(error))`, right: `try:\n    port = int(text)\nexcept ValueError as error:\n    raise ConfigError("bad port") from error` },
      { text: "Using a name in `finally` that may not exist. If `open` fails, `file` was never assigned, so `file.close()` raises an `UnboundLocalError` or `NameError` of its own. Open first, then start the `try`.", wrong: `try:\n    file = open(path)\n    use(file)\nfinally:\n    file.close()`, right: `file = open(path)\ntry:\n    use(file)\nfinally:\n    file.close()` },
    ],
    takeaways: [
      "`else` runs only after success; `finally` runs every time.",
      "`finally` runs before a pending `return` or exception leaves the function.",
      "Never `return` from `finally`: it swallows errors.",
      "Use `raise New(...) from error` to translate an error and keep its cause.",
    ],
    interview: {
      question: "What happens if both the try block and the finally block contain a return?",
      answer: "The one in finally wins. Python evaluates the return in try, then runs finally before leaving the function, and a return there replaces the pending value. It also discards any exception in flight, so failures disappear silently. That's why I keep finally for cleanup, and why Python 3.14 warns about it.",
    },
    solutionNotes: [
      "Only `int(text)` is inside the `try`, so `invalid integer` can only mean that the conversion failed.",
      "`from error` sets `__cause__` to the conversion error, which is what the test inspects.",
      "`int(\" 24 \")` ignores spaces around the digits, so the text needs no `strip()`.",
      "`not 0 <= value <= 130` accepts both ends, 0 and 130. The range error has no `from`, because no earlier exception caused it.",
      "There is no `finally`, because nothing was opened that needs cleaning up. Use the blocks you need, not all four.",
    ],
  },
  "context-managers": {
    level: "Intermediate",
    analogy: "Think of a hotel room with a key card. Checking in gives you the card, and checking out gives the room back. A good receptionist checks you out even if you leave in a hurry because of a fire alarm. A `with` block is that receptionist: however you leave, check-out happens.",
    explain: [
      "Some things have to be given back when you finish: an open file, a lock, a database connection. These are often called **resources**. If you forget to release one, a file may miss its last writes, or another thread may wait forever for a lock. Forgetting is easy, because an exception or an early `return` can skip your cleanup line.",
      "The `with` statement ties cleanup to a block of code. In `with open(path, encoding=\"utf-8\") as file:`, the file is closed when the block ends. It doesn't matter whether the block finished, returned early or raised an exception.",
      "An object that works with `with` is a **context manager**. It has two special methods. `__enter__` runs at the start, and whatever it returns is given to the name after `as`. `__exit__` runs at the end and does the cleanup. A file object's `__exit__` closes the file.",
      "If the block raises, Python passes the details of the exception to `__exit__`. After the cleanup, the exception continues to the caller, unless `__exit__` returns a true value, which hides it. Most context managers should not hide errors.",
      "You can write your own with less code using `@contextmanager` from `contextlib`. You write a function with one `yield`. The code before the `yield` is the setup, the yielded value goes to `as`, and the code after it is the cleanup. If the block raises, the exception appears at the `yield` line, so the cleanup must sit in a `finally` or it will be skipped.",
      "For text files, always pass `encoding=\"utf-8\"`. Before Python 3.15 the default depends on the machine, so a file that reads correctly on your laptop can fail or show wrong characters on a server. `pathlib.Path` helps in the same spirit, because it joins folders correctly on every system.",
    ],
    simpleCode: py`
from contextlib import contextmanager

# 1. The two methods behind "with".
class Door:
    def __enter__(self):
        print("open")
        return "hallway"

    def __exit__(self, exc_type, exc, traceback):
        print("close")
        return False          # do not hide exceptions

with Door() as place:
    print("inside the", place)

# 2. The same idea written as a function.
@contextmanager
def step(name):
    print("start", name)
    try:
        yield
    finally:
        print("end", name)

# 3. Cleanup still happens when the block fails.
try:
    with step("import"):
        raise ValueError("bad row")
except ValueError as error:
    print("caught:", error)
`,
    simpleOutput: `open
inside the hallway
close
start import
end import
caught: bad row`,
    codeNotes: [
      "`with Door() as place` creates a `Door`, calls `__enter__`, and stores what it returns. So `place` is the text `hallway`, not the `Door` object.",
      "`__exit__` receives three values that describe the exception, or three `None` values if there wasn't one. Returning `False` lets an exception carry on.",
      "In `step`, the function pauses at `yield` while the `with` block runs, then continues into `finally`.",
      "The `ValueError` is raised inside the block. `end import` prints before `caught: bad row`, which shows that cleanup runs first and the exception still reaches the caller.",
    ],
    exampleNotes: [
      "`StringIO` is text held in memory that behaves like an open file. It lets the example run without touching the disk.",
      "Looping over a file gives one line at a time, and each line keeps its newline character. `strip()` removes it, along with any other whitespace at the ends.",
      "`lines` is still available after the block. A `with` block closes the resource, but it doesn't create a new scope for names.",
      "`file.closed` is `True` once the block ends. The object still exists, but reading from it now raises a `ValueError`.",
    ],
    mistakes: [
      { text: "Closing by hand. If `read()` raises, the `close()` line never runs.", wrong: `file = open("notes.txt", encoding="utf-8")\ntext = file.read()\nfile.close()`, right: `with open("notes.txt", encoding="utf-8") as file:\n    text = file.read()` },
      { text: "Using the file after the block. It is already closed, so this raises `ValueError: I/O operation on closed file`. Read what you need inside.", wrong: `with open("notes.txt", encoding="utf-8") as file:\n    pass\ntext = file.read()`, right: `with open("notes.txt", encoding="utf-8") as file:\n    text = file.read()\nprint(len(text))` },
      { text: "Leaving out `try` and `finally` around the `yield`. It works until the block raises, and then the cleanup is skipped.", wrong: `@contextmanager\ndef locked(lock):\n    lock.acquire()\n    yield\n    lock.release()`, right: `@contextmanager\ndef locked(lock):\n    lock.acquire()\n    try:\n        yield\n    finally:\n        lock.release()` },
    ],
    takeaways: [
      "`with` guarantees cleanup on success, early return and exceptions.",
      "`__enter__` supplies the value for `as`; `__exit__` cleans up.",
      "With `@contextmanager`, put the `yield` in a `try` with a `finally`.",
      "Open text files with an explicit `encoding=\"utf-8\"`.",
    ],
    interview: {
      question: "How does the with statement work under the hood?",
      answer: "It calls __enter__ on the context manager and binds the result to the name after as. When the block ends for any reason, it calls __exit__ with the exception type, value and traceback, or three Nones if nothing went wrong. If __exit__ returns a true value the exception is suppressed; otherwise it carries on. It's a reusable form of try and finally.",
    },
    solutionNotes: [
      "`had_key` is recorded before anything changes. `mapping.get(key)` returns `None` both for a missing key and for a key that holds `None`, so it can't answer that question alone.",
      "Everything before `yield` is the setup. The `yield` has no value because the block doesn't need one after `as`.",
      "`finally` runs whether the block succeeds or raises. There is no `except`, so the exception still reaches the caller.",
      "`mapping.pop(key, None)` removes the key but doesn't complain if the block already deleted it. A plain `del` could raise a `KeyError` and hide the real error.",
      "Nested uses work because each call has its own `previous`, and the inner block ends first. The key goes from `debug` to `test`, then back to `prod`.",
    ],
  },
  "classes-dataclasses": {
    level: "Beginner",
    analogy: "Think of a blank membership form and the filled-in cards made from it. The form says which details every member has. Each card holds one person's own details, and stamping one card doesn't mark the others. The class is the form, and each object is a card.",
    explain: [
      "Suppose a task has a title and a list of tags. You could keep them in separate variables or a dictionary, but nothing would tie them together or say which fields must exist. A **class** defines a new type that keeps related data and the functions that work on it in one place. An object made from the class is called an **instance**.",
      "The data stored on an instance lives in **attributes**, such as `task.title`. A function defined inside a class is a **method**. Its first parameter, `self`, is the instance the method was called on. When you write `task.finish()`, Python passes `task` in as `self`, so the method changes that task and no other.",
      "A plain class needs an `__init__` method to store its starting values, and more methods if you want useful printing and comparison. That code looks the same every time. The `@dataclass` **decorator**, a line above the class that modifies it, writes those methods for you from a list of typed fields.",
      "From `title: str` and `done: bool = False`, a dataclass creates an `__init__` that takes both, a `__repr__` that prints them, and an `__eq__` that compares two objects field by field. Fields without a default must come before fields with one, because they become the parameters of `__init__`, in the same order.",
      "Lists, dictionaries and sets need care. They are **mutable**, meaning they can be changed in place, so one list used as the default for every instance would be shared by all of them. A dataclass refuses `tags: list = []` with a `ValueError`. Write `field(default_factory=list)` instead. It means \"call `list()` for each new instance\".",
      "The types in a dataclass are notes for readers and tools. Python doesn't check them, so `Task(title=5)` works. For data from outside, check it yourself or use a validation library such as Pydantic.",
    ],
    simpleCode: py`
from dataclasses import dataclass

@dataclass
class Point:
    x: int
    y: int = 0          # used when the caller gives no y

    def move_right(self, steps):
        self.x += steps  # changes this point only

first = Point(1)
second = Point(1)

# __repr__ and __eq__ were written for us.
print(first)
print(first == second)
print(first is second)

# Changing one instance leaves the other alone.
first.move_right(5)
print(first.x, second.x)
print(first == second)

# The type hint is not checked.
print(Point("oops"))
`,
    simpleOutput: `Point(x=1, y=0)
True
False
6 1
False
Point(x='oops', y=0)`,
    codeNotes: [
      "`@dataclass` reads the two typed fields and generates `__init__`, `__repr__` and `__eq__`. That is why `Point(1)` works without us writing `__init__`.",
      "`first == second` is `True` because all their fields match. `first is second` is `False` because they are two separate objects.",
      "`first.move_right(5)` passes `first` as `self`. Its `x` becomes 6, while `second.x` stays 1, so the two are no longer equal.",
      "`Point(\"oops\")` creates a point holding text. The hint `x: int` was never enforced.",
    ],
    exampleNotes: [
      "`title: str` has no default, so every `Task` must be given one. `tags` has a default, so `Task(\"Review\")` is enough.",
      "`field(default_factory=list)` stores the function `list`, not a list. The generated `__init__` calls it once for each new task.",
      "`a.tags.append(\"python\")` changes the list that belongs to `a`.",
      "The output `['python'] []` proves that the two tasks have separate lists. With one shared list, both would show `python`.",
    ],
    mistakes: [
      { text: "Giving a list as the default. A dataclass stops you with a `ValueError` when the class is defined, because all instances would share it.", wrong: `@dataclass\nclass Task:\n    tags: list[str] = []`, right: `@dataclass\nclass Task:\n    tags: list[str] = field(default_factory=list)` },
      { text: "Forgetting `self.` inside a method. `done = True` creates a local variable that disappears when the method ends, so the object never changes.", wrong: `def finish(self):\n    done = True`, right: `def finish(self):\n    self.done = True` },
      { text: "Leaving out the type annotation. Without it, the line is an ordinary class attribute and not a field, so `Task(\"Review\", True)` raises a `TypeError`.", wrong: `@dataclass\nclass Task:\n    title: str\n    done = False`, right: `@dataclass\nclass Task:\n    title: str\n    done: bool = False` },
    ],
    takeaways: [
      "A class defines a type; each instance has its own data.",
      "`self` is the instance a method was called on.",
      "`@dataclass` writes `__init__`, `__repr__` and `__eq__` from annotated fields.",
      "Use `field(default_factory=list)` for a mutable default.",
      "Type hints on fields are not checked at runtime.",
    ],
    interview: {
      question: "When would you use a dataclass instead of a normal class or a dictionary?",
      answer: "I use a dataclass when an object is mostly a fixed set of named fields. Compared with a dictionary, it documents the fields, and a mistyped name fails when I construct or read the object. Compared with a normal class, it saves writing __init__, __repr__ and __eq__. If the class is mostly behaviour or needs an unusual constructor, I write a normal class. If the data is untrusted, I use something that validates, because dataclasses don't check types.",
    },
    solutionNotes: [
      "`history: list[int] = field(default_factory=list)` gives every account a new list, so a deposit to one can't appear in another.",
      "Each method checks the amount first and changes state last. When a check raises, no line that changes `balance` or `history` has run, so a rejected call leaves no trace.",
      "`amount <= 0` rejects both zero and negative amounts. Without it, withdrawing -5 would add money.",
      "`amount > self.balance` allows an exact withdrawal: taking 10 from a balance of 10 leaves 0.",
      "A withdrawal is stored as `-amount`, so if the account starts at 0, the sum of `history` equals the balance.",
    ],
  },
  "classes-properties": {
    level: "Intermediate",
    analogy: "Think of the fuel gauge in a car. You can read it whenever you like, but you can't add fuel by pushing the needle. You use the pump, which has its own checks. A property is the gauge, and a method such as `add_fuel` is the pump.",
    explain: [
      "An object often has rules about its data. A counter should never be negative, for example. If any code can write `counter.value = -10`, the class can't keep that promise. The job here is to let outside code read the value freely while every change goes through one place that checks it.",
      "First, know where data lives. An **instance attribute** is set on one object, usually with `self.value = 0` in `__init__`, and belongs to that object only. A **class attribute** is written directly in the class body and is shared by all instances. When you read ordinary data with `obj.name`, Python looks on the instance first and then on the class.",
      "Assigning is different from reading. `obj.name = \"x\"` creates or replaces an attribute on that one instance and leaves the class alone. The instance's value then **shadows**, or hides, the class's value. Changing a shared list in place, such as `obj.items.append(1)`, does affect every instance, because there is still only one list.",
      "A leading underscore, as in `_value`, tells other programmers \"this is internal, please don't touch it\". Python doesn't enforce it. The name can still be read and written from outside, so treat it as an agreement and not as security.",
      "A **property** is a method that you read like an attribute. Put `@property` above `def value(self)`, and `counter.value` runs the method, without brackets. With no more code, the property is read-only, and assigning to it raises an `AttributeError`. To allow checked assignment, add a second method marked `@value.setter`.",
      "Properties mean you can start with a plain attribute and add a check later without changing the code that uses it. That is why Python code rarely has `get_value()` methods. Keep properties fast and free of surprises, because readers expect attribute access to be cheap.",
    ],
    simpleCode: py`
class Thermostat:
    unit = "C"                    # class attribute: shared

    def __init__(self, celsius):
        self.celsius = celsius    # goes through the setter below

    @property
    def celsius(self):
        return self._celsius

    @celsius.setter
    def celsius(self, value):
        if value < 5:
            raise ValueError("too cold")
        self._celsius = value

    @property
    def fahrenheit(self):         # worked out on every read
        return self._celsius * 9 / 5 + 32

hall, attic = Thermostat(20), Thermostat(10)
hall.celsius = 25                 # looks like an attribute
print(hall.fahrenheit, attic.fahrenheit)

try:
    hall.celsius = -3
except ValueError as error:
    print(error, "- still", hall.celsius)

try:
    hall.fahrenheit = 70
except AttributeError:
    print("fahrenheit is read-only")

attic.unit = "K"                  # shadows the class attribute
print(hall.unit, attic.unit, Thermostat.unit)
`,
    simpleOutput: `77.0 50.0
too cold - still 25
fahrenheit is read-only
C K C`,
    codeNotes: [
      "`self.celsius = celsius` in `__init__` calls the setter, so the starting value gets the same check as later ones. The number itself is stored in `_celsius`.",
      "`hall.celsius = 25` also runs the setter. The `attic` object has its own `_celsius` and doesn't change.",
      "`fahrenheit` is not stored anywhere. It is computed from `_celsius` on each read, so it can never be out of date.",
      "Setting -3 raises before the assignment, so the old value, 25, is still there. Assigning to `fahrenheit` fails because it has no setter.",
      "`attic.unit = \"K\"` creates an attribute on `attic` only. `hall` and the class still say `C`.",
    ],
    exampleNotes: [
      "`__init__` rejects a negative start before storing anything, so a `Counter` with a bad value is never handed to the caller.",
      "`value` is a read-only property. `first.value` runs the method and returns `_value`.",
      "`increment` is the intended way to change the count, and it checks the amount first. The default of 1 lets you write `first.increment()`.",
      "`first` goes from 0 to 3, while `second` stays at 2. Each object has its own `_value`.",
      "`print(first)` uses `__repr__`, because the class defines no `__str__`. The text looks like code that would rebuild the object, which is a good habit for debugging.",
    ],
    mistakes: [
      { text: "Putting a list in the class body when each object needs its own. Every bag shares one list, so an item added to one appears in all.", wrong: `class Bag:\n    items = []`, right: `class Bag:\n    def __init__(self):\n        self.items = []` },
      { text: "Giving the property and its storage the same name. The setter assigns to itself, calls itself again, and ends in a `RecursionError`. Store the value under a different name.", wrong: `@value.setter\ndef value(self, new):\n    self.value = new`, right: `@value.setter\ndef value(self, new):\n    self._value = new` },
      { text: "Calling a property like a method. `counter.value` already gives the number, so the brackets try to call an `int` and raise a `TypeError`.", wrong: `total = counter.value()`, right: `total = counter.value` },
    ],
    takeaways: [
      "Set per-object data on `self` in `__init__`, not in the class body.",
      "`@property` gives read-only access with attribute syntax; add a setter for checked writes.",
      "Check first, change state second.",
      "A leading underscore is a convention, not a lock.",
    ],
    interview: {
      question: "Why do Python developers use properties instead of getter and setter methods?",
      answer: "Because attribute access and property access look the same to the caller. I can start with a plain attribute, and if I later need validation or a computed value, I turn it into a property without breaking any code that uses it. Writing getters and setters up front adds noise for a problem Python doesn't have. If the work is slow or has side effects, though, I use a normal method so the cost is visible.",
    },
    solutionNotes: [
      "The start value is checked before it is stored, so `Counter(-1)` raises and no usable object is created.",
      "`self._value` is set in `__init__`, so every counter has its own number.",
      "`value` has `@property` but no setter. That alone makes `counter.value = 5` raise an `AttributeError`.",
      "`amount < 0` lets zero through, as the prompt asks. The check runs before `+=`, so a rejected call leaves the count as it was.",
    ],
  },
  "typing": {
    level: "Intermediate",
    analogy: "Think of the labels on kitchen jars. A jar marked \"flour\" tells every cook what to expect, and an inspector can spot a recipe that uses the wrong jar. But the label doesn't stop you from filling it with salt. Type hints are the labels, and a type checker is the inspector.",
    explain: [
      "When you read `def find(data, key):`, you have to guess what `data` is and what comes back. A **type hint** (or annotation) writes that down: `def find(data: dict[str, int], key: str) -> int | None:`. The part after `:` describes a parameter, and the part after `->` describes the result.",
      "Python stores hints but does not check them when the program runs. Passing text where the hint says `int` raises no error by itself. The checking is done by a separate tool called a **type checker**, such as mypy or Pyright, which reads the code without running it. Your editor uses the same information for completion and warnings.",
      "Containers say what they hold in square brackets: `list[int]` is a list of integers, and `dict[str, int]` maps text to integers. The `|` means \"or\", so `int | None` says the function may return an integer or nothing. A checker will then warn you if you use the result without handling `None`, which is a very common bug.",
      "Ask for as little as you need. If a function only loops over its input once, `Iterable[int]` is better than `list[int]`, because lists, tuples, sets and generators all work. An **iterable** is anything a `for` loop can go over. Return types are the other way round: be specific, so the caller knows what they can do with the result.",
      "Sometimes you care about what an object can do, not which class it comes from. A **Protocol** describes that. `class Priced(Protocol)` with a `price()` method means \"any object with a matching `price` method\". The object doesn't have to inherit from `Priced`. This is called **structural typing**, and it is duck typing that a tool can check.",
      "Since hints are not enforced, they can't protect you from bad outside data. A hint of `int` on a value from a web request is only a hope until something checks it. Validate at the edge, and use hints inside.",
    ],
    simpleCode: py`
from typing import Protocol

# 1. Hints are not checked while the program runs.
def double(n: int) -> int:
    return n * 2

print(double(4))
print(double("ab"))       # a type checker would complain

# 2. "int | None" warns readers that the result may be missing.
def find_age(ages: dict[str, int], name: str) -> int | None:
    return ages.get(name)

age = find_age({"Ada": 36}, "Lin")
print("unknown" if age is None else age + 1)

# 3. A Protocol asks for a method, not for a parent class.
class Speaker(Protocol):
    def speak(self) -> str: ...

class Dog:
    def speak(self) -> str:
        return "woof"

class Robot:
    def speak(self) -> str:
        return "beep"

def announce(thing: Speaker) -> None:
    print(thing.speak())

announce(Dog())
announce(Robot())
`,
    simpleOutput: `8
abab
unknown
woof
beep`,
    codeNotes: [
      "`double(\"ab\")` breaks the hint, but Python runs it and prints `abab`. Only a type checker would report the problem.",
      "`find_age` can return `None`, and its hint says so. The caller tests for `None` before adding 1.",
      "`Speaker` lists one method. The `...` is a placeholder body, because a protocol describes a shape and does no work.",
      "`Dog` and `Robot` never mention `Speaker`. They fit because they have a `speak` method that takes no extra arguments and returns text.",
    ],
    exampleNotes: [
      "`Iterable[int]` says that `total` needs something it can loop over that yields integers. `sum` needs nothing more.",
      "`-> int` says the result is an integer, so an editor knows what `total(...)` gives you.",
      "The first call passes a list and the second passes a tuple. Both match the hint. With `list[int]`, a checker would reject the tuple.",
      "`typing.Iterable` still works, but it is a deprecated alias. New code usually writes `from collections.abc import Iterable`.",
    ],
    mistakes: [
      { text: "Expecting a hint to convert or reject values. `count: int` changes nothing, and text stays text.", wrong: `def add_one(count: int) -> int:\n    return count + 1\n\nadd_one(input("Count? "))`, right: `def add_one(count: int) -> int:\n    return count + 1\n\nadd_one(int(input("Count? ")))` },
      { text: "Hiding `None` from the hint. This function returns `None` for an unknown name, so the hint misleads both readers and the checker.", wrong: `def find(ages: dict[str, int], name: str) -> int:\n    return ages.get(name)`, right: `def find(ages: dict[str, int], name: str) -> int | None:\n    return ages.get(name)` },
      { text: "Looping twice over an `Iterable`. A generator is empty after the first pass, so `sum` uses it up and `max` raises a `ValueError`. Make a list first, or ask for a `Sequence`.", wrong: `def stats(values: Iterable[int]):\n    return sum(values), max(values)`, right: `def stats(values: Iterable[int]):\n    items = list(values)\n    return sum(items), max(items)` },
    ],
    takeaways: [
      "Hints inform people and tools; Python doesn't enforce them.",
      "Write `T | None` when a value can be missing, and handle that case.",
      "Accept general types such as `Iterable`; return specific ones.",
      "A `Protocol` matches any object with the right methods, with no inheritance.",
    ],
    interview: {
      question: "What is the difference between a Protocol and an abstract base class?",
      answer: "An abstract base class is nominal: a class normally satisfies it by inheriting from it, and Python refuses to instantiate a subclass that is missing an abstract method. A Protocol is structural: any class with matching methods satisfies it, even one from a library I can't edit, and the check is mostly done by a static type checker. I use a Protocol to describe what a function needs, and an ABC when I want shared code and an explicit family of classes.",
    },
    solutionNotes: [
      "`Priced` declares one method, `price(self) -> float`. Any object with that method fits, so the test's book class doesn't need to inherit from it.",
      "`key=lambda item: item.price()` tells `min` to compare prices. `min` still returns the item itself, not the price.",
      "When several items tie, `min` keeps the first one it saw, which is the rule in the prompt.",
      "`default=None` covers the empty case. Without it, `min` raises a `ValueError` for an empty iterable.",
      "`min` goes through `items` once, so a one-pass generator works. Checking `if not items` first would not help, because a generator is always truthy.",
    ],
  },
  "testing": {
    level: "Beginner",
    analogy: "Think of testing a new smoke alarm. You check that it sounds when there is smoke, and also that it stays quiet when there isn't. An alarm that never sounds passes the second check. You need both to trust it, and you want to find out before a real fire.",
    explain: [
      "You can run a function by hand and look at the result. But you would have to do it again after every change, and nobody does. A **test** is code that runs your code and checks the answer, so you can repeat it in seconds. Its main value comes later, when someone edits the function and a test shows what they broke.",
      "The basic tool is `assert condition`. If the condition is true, nothing happens. If it is false, Python raises an `AssertionError`. Test runners such as pytest look for functions whose names start with `test_`, call each one, and report those that raise.",
      "A clear test has three steps: **arrange** the input, **act** by calling the function, and **assert** on the result. Keep each test about one behaviour and name it after that behaviour. When `test_empty_list_has_no_pair` fails, you know what broke before you read any code.",
      "Most bugs live at the edges, not in the middle. An **edge case** is an input at the limit of what is allowed: an empty list, one element, duplicates, zero, a negative number. For a rule like \"free from 50 up\", test 50 itself and the values next to it, because mixing up `>` and `>=` only shows there.",
      "Test failures too. If bad input should raise a `ValueError`, write a test that expects it. And check that a test can fail. If you break the function on purpose and the tests still pass, they aren't checking what you think.",
      "Test what the function promises, not how it does it. If a test checks the result, you can rewrite the inside freely. For slow or unreliable parts, such as a network, pass in a **fake**: a small stand-in with a fixed answer. Outside tests, don't rely on `assert` to check user input, because `python -O` removes every assert.",
    ],
    simpleCode: py`
def shipping(total):
    """Free from 50 up, otherwise 5."""
    if total < 0:
        raise ValueError("total cannot be negative")
    return 0 if total >= 50 else 5

# Each test checks one behaviour, named in the function name.
def test_small_order_pays():
    assert shipping(20) == 5

def test_boundary_is_free():
    assert shipping(49) == 5
    assert shipping(50) == 0

def test_negative_total_is_rejected():
    try:
        shipping(-1)
    except ValueError:
        return                      # this is what we wanted
    raise AssertionError("expected a ValueError")

for test in [test_small_order_pays, test_boundary_is_free, test_negative_total_is_rejected]:
    test()
    print("passed:", test.__name__)

# Break the function on purpose: does a test notice?
def shipping(total):
    return 0 if total > 50 else 5   # bug: > instead of >=

for test in [test_small_order_pays, test_boundary_is_free]:
    try:
        test()
        print("missed the bug:", test.__name__)
    except AssertionError:
        print("caught the bug:", test.__name__)
`,
    simpleOutput: `passed: test_small_order_pays
passed: test_boundary_is_free
passed: test_negative_total_is_rejected
missed the bug: test_small_order_pays
caught the bug: test_boundary_is_free`,
    codeNotes: [
      "Each `test_` function calls `shipping` and asserts on the result. A test that returns without raising has passed.",
      "`test_boundary_is_free` checks 49 and 50, the two sides of the rule.",
      "`test_negative_total_is_rejected` expects an error. If `shipping(-1)` returned normally, the last line would raise and the test would fail. In pytest you would write `with pytest.raises(ValueError):` instead.",
      "The second `shipping` has a bug, and the tests use it because they look the name up when they run. The ordinary test passes anyway. Only the boundary test notices.",
    ],
    exampleNotes: [
      "`n % 2` is the remainder after dividing by 2. It is 0 for every even number, so `is_even` compares it with 0.",
      "`assert is_even(0)` tests zero, and `assert is_even(-2)` tests a negative number. These are the inputs people tend to forget.",
      "`assert not is_even(3)` tests the \"no\" answer. Without it, a function that always returned `True` would pass.",
      "The `print` runs only if all three asserts pass, because a failed `assert` would stop the program first.",
    ],
    mistakes: [
      { text: "Writing a test with no `assert`. It only proves that the function didn't crash, and it passes for a wrong answer.", wrong: `def test_total():\n    total([1, 2])`, right: `def test_total():\n    assert total([1, 2]) == 3` },
      { text: "Putting brackets around the condition and the message. That makes a tuple with two items, which always counts as true, so the test can never fail. Python gives a `SyntaxWarning`.", wrong: `assert (result == 3, "wrong total")`, right: `assert result == 3, "wrong total"` },
      { text: "Repeating the function's own formula in the test. If the formula is wrong, both sides are wrong together. Write the expected answer as a plain value.", wrong: `assert add_tax(100) == 100 * TAX_RATE`, right: `assert add_tax(100) == 105` },
      { text: "Using `assert` to check user input in production code. Running Python with `-O` removes asserts, and the check goes with them.", wrong: `def withdraw(amount):\n    assert amount > 0`, right: `def withdraw(amount):\n    if amount <= 0:\n        raise ValueError("amount must be positive")` },
    ],
    takeaways: [
      "Arrange, act, assert: one behaviour per test, named after it.",
      "Test empty, single, duplicate, zero, negative and boundary inputs.",
      "Test both the yes and the no answer, and the errors too.",
      "A test you have never seen fail may not be testing anything.",
    ],
    interview: {
      question: "How do you decide which test cases to write for a function?",
      answer: "I start with one normal case that shows what the function is for. Then I go through the edges: empty input, a single element, duplicates, zero, negatives, and the values on both sides of any limit. I add cases where it should say no or raise an error. For each one I ask which bug it would catch, and I drop any that repeat another. When someone reports a bug, I first write a test that reproduces it.",
    },
    solutionNotes: [
      "`test_finds_a_pair` covers the normal case: 4 and 6 add up to 10.",
      "`has_pair([], 5)` catches the version that crashes, because it reads `values[0]` and raises an `IndexError` on an empty list.",
      "`has_pair([5], 10)` catches the version that pairs an element with itself. There is only one 5, so the correct answer is no. The second assert checks the same thing when another value is present.",
      "`has_pair([3, 3], 6)` catches the version that misses duplicates. These are two different positions with the same value, so the answer is yes.",
      "The last two tests pull in opposite directions. Together they pin down the real rule, which is about different positions and not different values.",
    ],
  },
  "environments": {
    level: "Beginner",
    analogy: "Think of cooks who each have their own labelled shelf of ingredients. One needs mild chillies and another needs hot ones. With a single shared shelf, somebody's dish goes wrong. A virtual environment is a separate shelf for each project, and the requirements file is the shopping list that lets someone else fill an identical one.",
    explain: [
      "A **module** is a Python file. A **package** is a folder of modules. You use one from another file with `import`. Splitting code this way keeps related things together, and it is also how you use code written by others.",
      "The first time a module is imported, Python runs the whole file from top to bottom, then remembers the result. Later imports in the same program reuse it without running the file again. So anything at the top level, such as opening a connection, happens as a side effect of `import`. Keep the top level to definitions.",
      "Every module has a name in the variable `__name__`. In the file you start directly, that name is `\"__main__\"`. In an imported file, it is the module's own name. That is the reason for `if __name__ == \"__main__\":`. Code under it runs when you start the file, but not when another file or a test imports it.",
      "Code from others is a **dependency**, and `pip` installs it. One Python installation can hold only one version of a package at a time. If project A needs version 1 of a library and project B needs version 2, installing for one breaks the other. A **virtual environment** solves this by giving each project its own folder of installed packages.",
      "Create one with `python -m venv .venv`. Activate it with `.venv\\Scripts\\Activate.ps1` in Windows PowerShell, or `source .venv/bin/activate` on macOS and Linux. Then `python -m pip install ...` puts packages there. Don't commit the `.venv` folder. Record what you installed instead, so anyone can rebuild it.",
      "A line such as `fastapi==0.115.0` **pins** an exact version. Without a pin, a fresh install next month may pick a newer release that behaves differently. Keep passwords and API keys out of the code entirely. Read them from environment variables, because anything committed to Git stays in its history.",
    ],
    simpleCode: py`
import sys
import tempfile
from pathlib import Path

# Write a tiny module to a temporary folder.
folder = tempfile.mkdtemp()
source = """
print("running the file as", __name__)
TAX = 5
if __name__ == "__main__":
    print("only when started directly")
"""
Path(folder, "prices.py").write_text(source, encoding="utf-8")

# Tell Python to look for modules in that folder.
sys.path.insert(0, folder)
sys.modules.pop("prices", None)   # forget any earlier import

print("this program is", __name__)

import prices                     # runs the file
print("first import done")
import prices                     # already loaded: nothing runs
print("second import done")
print(100 + prices.TAX)
`,
    simpleOutput: `this program is __main__
running the file as prices
first import done
second import done
105`,
    codeNotes: [
      "The program writes a real module, `prices.py`. Normally you would create that file yourself next to your program.",
      "`sys.path` is the list of folders that `import` searches. We add ours to the front so that `prices` can be found.",
      "The program you start is called `__main__`. Inside the imported file, `__name__` is `prices`, so the guarded line doesn't run.",
      "The second `import prices` prints nothing. Python found the module in `sys.modules`, its record of what is already loaded.",
      "`prices.TAX` reads a name from the module. The prefix shows where it came from.",
    ],
    exampleNotes: [
      "`import sys` loads a standard library module. It comes with Python, so there is nothing to install.",
      "`from pathlib import Path` brings in one name, so you can write `Path` instead of `pathlib.Path`.",
      "`sys.version_info.major` is the first part of the version number, 3. Programs can use it to check that they are on a supported Python.",
      "`Path(\"data/events.json\").name` takes the last part of the path. The file doesn't have to exist, because only the path text is examined.",
    ],
    mistakes: [
      { text: "Doing real work at the top level of a module. Importing it in a test would start the server.", wrong: `def main():\n    start_server()\n\nmain()`, right: `def main():\n    start_server()\n\nif __name__ == "__main__":\n    main()` },
      { text: "Naming your own file after a library, such as `random.py` or `json.py`. The folder of the script you start is searched first, so `import random` can load your file and then fail with a confusing `AttributeError`. Pick another name." },
      { text: "Running a bare `pip install`. The `pip` command may belong to a different Python than the one that runs your code, so the package seems to be missing. `python -m pip` always installs for the `python` you name." },
      { text: "Writing a secret in the source file. Everyone with access to the repository can read it, now and in the history. If it happens, replace the key; deleting the line isn't enough.", wrong: `API_KEY = "live-3f9a..."`, right: `import os\nAPI_KEY = os.environ["API_KEY"]` },
    ],
    takeaways: [
      "Importing a module runs its top-level code once per program.",
      "`if __name__ == \"__main__\":` separates \"start this\" from \"import this\".",
      "Use one virtual environment per project, and don't commit it.",
      "Record versions so that the project can be rebuilt; keep secrets out of Git.",
    ],
    interview: {
      question: "Why use a virtual environment, and how do you make a project reproducible?",
      answer: "Two projects can need different versions of the same package, and one Python installation can only hold one of them. A virtual environment gives each project its own set. To make it reproducible, I commit a file listing the dependencies with their versions, ideally a lock file that also covers the indirect ones, and never the environment folder. Then I prove it works by installing from that file in a clean environment, usually in CI, and running the tests.",
    },
    solutionNotes: [
      "`line.split(\"#\", 1)[0]` keeps the text before the first `#`. A line that is only a comment becomes empty, so the same `if not line` check skips comments and blank lines.",
      "`line.partition(\"==\")` always returns three parts. With no `==`, the version part is an empty string, and `version.strip() or None` turns that into `None`.",
      "`re.sub(r\"[-_.]+\", \"-\", ...)` replaces a run of one or more separators with a single `-`. Together with `lower()`, it makes `Pydantic_Core` and `pydantic-core` the same name, which is how pip treats them.",
      "The duplicate check uses the normalized name. That is why `Flask` and `flask` count as the same package and raise a `ValueError`.",
      "`splitlines()` handles both `\\n` and Windows `\\r\\n` line endings.",
    ],
  },
};
