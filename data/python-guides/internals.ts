import type { PyGuide } from "./types";

const py = (strings: TemplateStringsArray, ...values: unknown[]) => String.raw(strings, ...values).replace(/^\n/, "");

export const INTERNALS_GUIDES: Record<string, PyGuide> = {
  "object-model": {
    level: "Intermediate",
    analogy: "Two copies of the same book have the same words, but they are two books. Write a note in one and the other stays clean. `==` asks whether the words are the same. `is` asks whether you are holding the very same copy.",
    explain: [
      "Everything in Python is an **object**: numbers, strings, lists, functions, even classes. Each object has three things. Its **type** says what it can do, its **value** is the data, and its **identity** says which object it is. The identity never changes while the object exists.",
      "A variable is a name that points to an object. `b = a` does not copy anything; it makes `b` point to the same object as `a`. If that object is a list and you change it through `b`, you see the change through `a` too, because there is only one list.",
      "`==` compares values, and a class can decide what equal means by defining `__eq__`. `is` compares identities, and no class can change that. Two lists built separately can be equal, but they are never the same object. `id(obj)` returns the identity as a number. It is only unique among objects that exist at the same time, so a later object may get the id of one that is gone.",
      "Use `is` when there is exactly one object you could mean. `None` is the common case, since there is only one `None`. Another is a **sentinel**: a marker object you create with `object()`. A function can use one to tell \"the caller passed `None`\" from \"the caller passed nothing\", because no other object can be that marker.",
      "Don't use `is` for numbers or strings. To save memory, CPython keeps one shared copy of small integers and many short strings, so `a is b` may happen to be `True`. For a larger number, or text built while the program runs, it may be `False` even though the values are equal. The answer depends on the version and on how the value was created.",
      "Sharing immutable objects like this is safe, because nobody can change them. It is never done for lists or dicts: each `[]` you write creates a new list when it runs. If you want equal strings to share one object, `sys.intern(text)` gives you the shared copy.",
    ],
    simpleCode: py`
mine = ["milk"]
yours = mine            # a second name, same list
theirs = ["milk"]       # a new list with an equal value

yours.append("eggs")
print(mine)             # changed too: it is the same list
print(theirs)           # a separate object, not affected

print(mine is yours, id(mine) == id(yours))

theirs.append("eggs")
print(mine == theirs, mine is theirs)

class Agreeable:
    def __eq__(self, other):
        return True     # claims to equal everything

thing = Agreeable()
print(thing == None, thing is None)
`,
    simpleOutput: `['milk', 'eggs']
['milk']
True True
True False
True False`,
    codeNotes: [
      "`yours = mine` creates no new list. After `yours.append(\"eggs\")`, both names show two items.",
      "`theirs` started with an equal value but is its own list, so it still has only `milk`.",
      "`mine is yours` is `True`, and comparing ids says the same thing in a longer way.",
      "After `theirs` gets eggs as well, the values match, so `==` is `True`. They are still two lists, so `is` is `False`.",
      "`Agreeable` shows why `is None` is the safe test. `==` runs the class's own `__eq__`, which can answer anything; `is` can't be fooled.",
    ],
    exampleNotes: [
      "`a is b` is `True` because `b = a` shares one list. `a == c` is `True` because the values match, and `a is c` is `False` because `c` is a separate list.",
      "`MISSING = object()` creates a marker that exists only once. As the default, it means \"the caller gave no default\".",
      "`mapping.get(key, MISSING)` returns the marker only when the key is absent. A stored `None` is a real value, so `get({\"a\": None}, \"a\")` returns `None`.",
      "`get({}, \"b\", 0)` finds nothing, sees that a default was passed, and returns 0. With no default it would raise `KeyError`.",
      "The two strings are built with `join` at run time, so they are equal without any promise that they are one object. `sys.intern` returns the same shared copy for both, so that `is` check is `True`.",
    ],
    mistakes: [
      { text: "Comparing numbers or strings with `is`. It may work in a small test because of caching and then fail with other values. Python even prints a `SyntaxWarning` when one side is a literal.", wrong: `if status is "done":\n    finish()`, right: `if status == "done":\n    finish()` },
      { text: "Using `None` as the default when `None` is a valid argument. You can no longer tell \"set it to `None`\" from \"leave it alone\".", wrong: `def update(user, phone=None):\n    if phone is not None:\n        user.phone = phone`, right: `MISSING = object()\ndef update(user, phone=MISSING):\n    if phone is not MISSING:\n        user.phone = phone` },
      { text: "Expecting assignment to copy a list. Both names point to one list, so a change through either one shows up in both.", wrong: `backup = scores\nscores.clear()`, right: `backup = scores.copy()\nscores.clear()` },
    ],
    takeaways: [
      "Every object has an identity, a type and a value.",
      "`==` compares values; `is` compares identities.",
      "Use `is` for `None` and your own sentinels, and `==` for everything else.",
      "Shared integers and strings are a CPython optimization, not a rule.",
    ],
    interview: {
      question: "What is the difference between == and is?",
      answer: "== asks whether two objects have equal values, and a class can define that with __eq__. is asks whether two names refer to the very same object, and it can't be customized. I use is for None and for sentinel objects. For numbers and strings I always use ==, because CPython reuses some of them, so is can give the right answer by accident.",
    },
    solutionNotes: [
      "`if key in mapping` tests for the key, not for a truthy value, so a stored `None` or `0` is returned as it is.",
      "`default is MISSING` is true only when the caller passed nothing. An explicit `None`, `0` or `False` is a different object, so it is returned.",
      "`unique_objects` stores `id(item)` in a set. Integers are hashable even when the items are not, so lists and dicts work.",
      "Using ids is safe here because `result` holds a reference to every object whose id is stored. None of them can disappear and have its id reused during the loop.",
      "Two equal lists have different ids, so both are kept. The same list seen twice is kept once, in its first position.",
    ],
  },

  "memory-gc": {
    level: "Advanced",
    analogy: "A shared office keeps a room lit while at least one person is signed in. When the last person signs out, the lights go off at once. Two people who each sign in only because the other is there would keep it lit forever, so now and then a guard checks for rooms like that. A weak reference is looking through the window: you can see inside, but you aren't signed in.",
    explain: [
      "You never free memory by hand in Python. Every time a name, a list or an attribute points to an object, that is a **reference**. CPython counts them for each object. When the count reaches zero, nothing can use the object any more, so it is freed immediately. This is **reference counting**.",
      "`del name` removes a name, not an object. The object only disappears if that was the last reference to it. If memory won't go down after a `del`, something else still points to the object: a cache, a list, or a closure.",
      "Counting has one gap. If A points to B and B points back to A, each keeps the other's count above zero even when your program can't reach either of them. This is a **reference cycle**. CPython has a second tool for it, the **cycle collector** in the `gc` module, which runs from time to time and frees groups of objects that only point to each other. `gc.collect()` runs a full pass now.",
      "A **weak reference** lets you find an object without keeping it alive. `weakref.ref(obj)` gives you something you can call: it returns the object, or `None` once the object is gone. A `WeakValueDictionary` drops an entry when its value is freed, which suits a registry or cache that shouldn't decide how long things live.",
      "To run code when an object goes away, use `weakref.finalize(obj, func, ...)`. The arguments must not include the object itself, because the finalizer would then keep it alive. Some built-in types, such as `int`, `list` and `dict`, don't support weak references, but normal classes do.",
      "Immediate freeing is a CPython detail; PyPy, for example, frees objects later. Even in CPython a cycle can delay it. So never depend on this timing for things like files, locks or network connections. Close them with a `with` block.",
    ],
    simpleCode: py`
import weakref

class Photo:
    pass

photo = Photo()
album = [photo]                      # a second reference
weakref.finalize(photo, print, "photo was freed")
peek = weakref.ref(photo)            # looks, but doesn't hold

del photo                            # removes the name only
print("still in the album:", peek() is album[0])

album.clear()                        # the last reference is gone
print("peek returns:", peek())
`,
    simpleOutput: `still in the album: True
photo was freed
peek returns: None`,
    codeNotes: [
      "The `Photo` object has two references: the name `photo` and the place in the `album` list.",
      "`weakref.finalize` asks Python to call `print(\"photo was freed\")` when the object goes away. It doesn't count as a reference.",
      "`del photo` removes one reference. The list still holds the object, so nothing is freed and `peek()` still finds it.",
      "`album.clear()` drops the last reference. CPython frees the object right there, so the message is printed before the next line runs.",
      "Now `peek()` returns `None`, the signal that the object no longer exists.",
    ],
    exampleNotes: [
      "`probe` is a weak reference, so it lets the code check on `a` without keeping it alive. After `del a`, the count is zero and `probe()` is `None` at once.",
      "`b` and `c` point at each other through `peer`. Deleting both names leaves two unreachable objects that still have one reference each.",
      "`gc.collect()` finds that pair and frees both, so the second line is `True`. Without the call it would still happen, but at some later time.",
      "The `WeakValueDictionary` has one entry while `d` exists. After `del d` the entry disappears by itself, which prints `1 -> 0`.",
    ],
    mistakes: [
      { text: "Building a cache as a normal dict and never removing anything. The dict holds a strong reference to every value, so memory only grows. Use weak values, or a cache with a size limit.", wrong: `cache = {}\ncache[user.id] = user`, right: `cache = weakref.WeakValueDictionary()\ncache[user.id] = user` },
      { text: "Relying on an object being freed to close a file. It often works in CPython, but the timing isn't promised, and data may not be written when you expect.", wrong: `open("log.txt", "w").write(text)`, right: `with open("log.txt", "w") as file:\n    file.write(text)` },
      { text: "Giving `finalize` a method of the object itself. A bound method holds a reference to its object, so the object can't be freed and the callback doesn't run until the program exits.", wrong: `weakref.finalize(session, session.close)`, right: `weakref.finalize(session, close_by_id, session.id)` },
    ],
    takeaways: [
      "CPython frees an object as soon as its last reference is gone.",
      "`del` removes a name, not the object.",
      "Reference cycles are freed later, by the cycle collector.",
      "A weak reference finds an object without keeping it alive.",
      "Use `with` for files and locks, not object lifetime.",
    ],
    interview: {
      question: "How does Python manage memory?",
      answer: "CPython mainly uses reference counting: each object knows how many references point to it, and it is freed when that reaches zero. Counting can't free objects that refer to each other, so a cycle collector looks for those groups from time to time. Leaks still happen, usually because something like a global cache keeps a reference. I'd look for them with tracemalloc.",
    },
    solutionNotes: [
      "A `WeakValueDictionary` maps each id to its session without keeping the session alive. When the last outside reference goes, the entry is removed.",
      "That gives you `get` and `len` almost for free: `.get` returns `None` for a missing or collected session, and `len` counts only entries that still exist.",
      "`weakref.finalize(session, self._on_evict, session.id)` reads the id now and stores only that value. Passing the session would keep it alive forever.",
      "A `finalize` object runs its callback at most once, so each `add` leads to one call. Adding the same session twice would register two callbacks, so register each session once.",
      "If `on_evict` is `None`, no finalizer is created, so there is nothing to call later.",
    ],
  },

  "slots-memory": {
    level: "Advanced",
    analogy: "A normal object is like a tote bag: you can drop anything into it, and the bag itself takes up some room. An object with slots is like an egg carton: a fixed number of places, less wasted space, and no way to add a seventh egg to a carton of six.",
    explain: [
      "When you write `self.x = 1`, Python has to store that value somewhere. A normal object has a **`__dict__`**, a dictionary from attribute names to values. That is why you can add any attribute to an object at any time, even one the class never mentions.",
      "That freedom has two costs. The first is memory, which matters when you have millions of small objects. The second is typos: `config.tiemout = 5` creates a new attribute without any complaint, and the real `timeout` keeps its old value.",
      "Writing `__slots__ = (\"x\", \"y\")` in a class tells Python the full list of attributes. Each object then gets a fixed place for each name and no `__dict__`. Assigning any other name raises an `AttributeError`. On a 64-bit CPython 3.13, an object with two attributes took about 56 bytes with slots and 96 without. The exact numbers change between versions.",
      "Subclasses need care. If a subclass doesn't declare `__slots__`, its objects get a `__dict__` again and lose the benefit. Declare `__slots__` in every class of the hierarchy, and list only the new names, because the parent's slots are inherited. A subclass with nothing to add uses `__slots__ = ()`.",
      "There are limits. A class attribute can't have the same name as a slot, so a class-level default like `x = 0` fails. You can't inherit from two classes that both have non-empty slots. Weak references stop working unless you add `\"__weakref__\"` to the list.",
      "Most classes don't need slots. Use them when a measurement shows many instances taking real memory, or when you want a strict small record. `@dataclass(slots=True)` writes them for you and does allow default values. For millions of plain numbers, an `array` or NumPy saves far more, because the numbers are stored directly and not as separate objects.",
    ],
    simpleCode: py`
class LooseConfig:
    def __init__(self):
        self.timeout = 30

class StrictConfig:
    __slots__ = ("timeout",)      # the only attribute allowed

    def __init__(self):
        self.timeout = 30

loose = LooseConfig()
loose.tiemout = 5                 # typo: silently makes a new attribute
print(loose.timeout, vars(loose))

strict = StrictConfig()
try:
    strict.tiemout = 5            # same typo, caught at once
except AttributeError:
    print("no such attribute")

strict.timeout = 5                # declared names work as usual
print(strict.timeout, hasattr(strict, "__dict__"))
`,
    simpleOutput: `30 {'timeout': 30, 'tiemout': 5}
no such attribute
5 False`,
    codeNotes: [
      "`vars(loose)` shows the object's `__dict__`. It holds both `timeout` and the misspelled `tiemout`, and the real setting is still 30.",
      "`(\"timeout\",)` has a trailing comma because it is a tuple with one item.",
      "`StrictConfig` has no `__dict__`, so there is nowhere to put `tiemout`, and Python raises `AttributeError`.",
      "Reading and changing a declared attribute looks the same as in any class. Only the storage is different.",
    ],
    exampleNotes: [
      "`Point` declares two slots, so `hasattr(p, \"__dict__\")` is `False`. `type(Point.x).__name__` is `member_descriptor`, the object Python puts on the class to read and write that slot.",
      "`p.z = 3` fails because `z` isn't in `__slots__`.",
      "`Point3` adds no code, but it also has no `__slots__`. That alone gives its instances a `__dict__` again, so the check prints `True`.",
      "`@dataclass(slots=True)` builds `Pixel` with slots for `x` and `y`, and still writes `__init__` and `__repr__`. So the last line shows no `__dict__` and a readable `Pixel(x=3, y=4)`.",
    ],
    mistakes: [
      { text: "Forgetting `__slots__` in a subclass. Its objects have a `__dict__` again, so most of the memory saving and the typo protection are gone.", wrong: `class Point3(Point):\n    def move(self): ...`, right: `class Point3(Point):\n    __slots__ = ()\n    def move(self): ...` },
      { text: "Giving a slot a default at class level. Python raises a `ValueError` while creating the class, because both want the same name.", wrong: `class Job:\n    __slots__ = ("tries",)\n    tries = 0`, right: `class Job:\n    __slots__ = ("tries",)\n    def __init__(self):\n        self.tries = 0` },
      { text: "Judging memory with `sys.getsizeof`. It counts only the object itself, not its `__dict__` or the values it refers to. Create many instances and compare the totals from `tracemalloc`." },
    ],
    takeaways: [
      "Normal objects keep attributes in a `__dict__`; slotted objects use fixed places.",
      "Slots save memory with many small objects and turn typos into errors.",
      "Every class in the hierarchy needs `__slots__`, listing only its new names.",
      "Measure first. Most classes don't need slots.",
    ],
    interview: {
      question: "What does __slots__ do, and when would you use it?",
      answer: "It replaces the per-instance dictionary with a fixed set of attributes, so each object is smaller and unknown attributes raise an error. I'd use it for small classes with a very large number of instances, after measuring that memory is a problem. The cost is flexibility: no extra attributes, every subclass has to declare slots too, and multiple inheritance gets harder.",
    },
    solutionNotes: [
      "`__slots__ = (\"x\", \"y\")` is the only change `Vector2` needs to lose its `__dict__`. `__init__` stays the same.",
      "`__add__` builds a new `Vector2`, so neither original changes. For an unsupported type it returns `NotImplemented`, and Python then raises a `TypeError`.",
      "`__repr__` uses `!r`, which shows each value the way Python code would write it, so text coordinates would appear with quotes.",
      "`Vector3` declares only `(\"z\",)`. The places for `x` and `y` come from `Vector2`, and repeating them would waste space.",
      "`super().__init__(x, y)` fills the inherited slots, then `self.z = z` fills the new one. Both classes declare slots, so there is still no `__dict__`.",
    ],
  },

  "data-model": {
    level: "Advanced",
    analogy: "A wall socket doesn't care whether you plug in a lamp or a kettle, only that the plug has the right shape. Python's syntax works the same way. `len()`, `+`, `in` and `sorted()` each look for a method with a particular name, and any object that has it can be plugged in.",
    explain: [
      "`len(x)` works on lists, strings and dicts, and it can work on your own classes too. Python doesn't have a list of approved types. It calls a method with an agreed name, `__len__`. These names with two underscores on each side are called **special methods** or **dunder methods**, and all the agreements together are the **data model**.",
      "Each piece of syntax has its method: `a + b` uses `__add__`, `a == b` uses `__eq__`, `a < b` uses `__lt__`, `item in x` uses `__contains__`, and `print` uses `__str__` or `__repr__`. Python looks for the method on the class, not on the instance, so attaching a `__len__` to one object has no effect.",
      "What if your method gets a type it doesn't know? Return the special value **`NotImplemented`**. It tells Python \"I can't handle this, ask the other object\". For `a + b`, Python then tries `b.__radd__(a)`, and raises a `TypeError` if that fails too. For `==`, the final fallback is an identity check, so unrelated objects are normally unequal.",
      "Sets and dict keys add one strict rule. A **hash** is a number computed from an object, and a set uses it to decide where to look. So **objects that are equal must have equal hashes**, or the set will look in the wrong place. The usual way is to hash a tuple of the same fields that `__eq__` compares.",
      "If you define `__eq__` and not `__hash__`, Python makes the class **unhashable**, so it can't be put in a set. That is protection, not a bug. If an object's hash changes after it is stored, the set can no longer find it, even though it is still inside. Hash only fields that never change.",
      "For sorting, `<` is enough. For all four comparisons, write `__eq__` and `__lt__` and let `functools.total_ordering` add the others. For plain records, `@dataclass(frozen=True, order=True)` creates all of this for you.",
    ],
    simpleCode: py`
class Basket:
    def __init__(self, items):
        self.items = list(items)

    def __len__(self):                  # used by len(basket)
        return len(self.items)

    def __contains__(self, item):       # used by: item in basket
        return item in self.items

    def __eq__(self, other):            # used by basket == other
        if not isinstance(other, Basket):
            return NotImplemented       # let Python ask the other side
        return self.items == other.items

basket = Basket(["milk", "eggs"])
print(len(basket), "milk" in basket)
print(basket == Basket(["milk", "eggs"]), basket == "milk")
print(bool(Basket([])))                 # no __bool__, so len decides

try:
    {basket}                            # try to put it in a set
except TypeError:
    print("not hashable")
`,
    simpleOutput: `2 True
True False
False
not hashable`,
    codeNotes: [
      "`len(basket)` calls `Basket.__len__`, and `\"milk\" in basket` calls `__contains__`. You never call these methods by name.",
      "Two baskets with the same items are equal because `__eq__` compares their lists. Without it, `==` would check identity and return `False`.",
      "For `basket == \"milk\"`, `__eq__` returns `NotImplemented`. The string can't compare itself with a basket either, so Python falls back to identity and gives `False`.",
      "`Basket([])` counts as false because there is no `__bool__` and its length is 0.",
      "Defining `__eq__` without `__hash__` made the class unhashable. That is sensible here, because the items can change.",
    ],
    exampleNotes: [
      "`self.parts` turns `\"1.10.0\"` into `(1, 10, 0)`. Tuples compare item by item as numbers, so 1.10 sorts after 1.2. As text, `\"1.10.0\"` would come first.",
      "`@total_ordering` uses `__eq__` and `__lt__` to supply `<=`, `>` and `>=`. That is where `Version(\"2.0\") >= Version(\"1.9\")` comes from.",
      "`__hash__` uses the same `parts` that `__eq__` compares. So the two `1.2.3` objects count as one in the set, and only two releases are printed.",
      "`Version(\"1.0\") == \"1.0\"` is `False`: `__eq__` returns `NotImplemented`, and the string doesn't know versions either.",
      "`__repr__` is what `print` shows for items inside a list. Without it you would see a class name and an address.",
      "`Mutable` defines `__eq__` only, so Python set its `__hash__` to `None`, and the last line prints `True`.",
    ],
    mistakes: [
      { text: "Reading the other object's fields without checking its type. Comparing with a number or `None` then raises an `AttributeError` instead of giving `False`.", wrong: `def __eq__(self, other):\n    return self.id == other.id`, right: `def __eq__(self, other):\n    if not isinstance(other, User):\n        return NotImplemented\n    return self.id == other.id` },
      { text: "Hashing different fields from the ones `__eq__` compares. Two equal objects can then have different hashes, and a set may keep both.", wrong: `def __eq__(self, other):\n    return self.id == other.id\ndef __hash__(self):\n    return hash((self.id, self.name))`, right: `def __eq__(self, other):\n    return self.id == other.id\ndef __hash__(self):\n    return hash(self.id)` },
      { text: "Changing a hashed field while the object is in a set. The set stored it under the old hash, so `item in items` becomes `False` although the item is still there. Make objects you hash immutable." },
    ],
    takeaways: [
      "Operators and built-ins call special methods on the object's class.",
      "Return `NotImplemented` for types you don't support.",
      "Equal objects must have equal hashes, computed from the same unchanging fields.",
      "`__eq__` without `__hash__` makes a class unhashable.",
      "A dataclass can write these methods for you.",
    ],
    interview: {
      question: "Why must you think about __hash__ when you define __eq__?",
      answer: "Because sets and dicts use the hash to find where to look, and only then use equality. If two equal objects had different hashes, a lookup could miss one that is there. So equal objects must hash equally, and I hash the same fields that __eq__ compares. Python sets __hash__ to None when I define only __eq__, which is right for mutable objects.",
    },
    solutionNotes: [
      "`_key()` returns one tuple that both `__eq__` and `__hash__` use, so they can't drift apart if a field is added later.",
      "`__eq__` returns `NotImplemented` for other types, so `Money(100, \"USD\") == 100` ends up as `False` and not as an error.",
      "`__hash__` is written explicitly. Without it, defining `__eq__` would make `Money` unhashable.",
      "`__lt__` checks the currency before the amounts. `total_ordering` builds `<=`, `>` and `>=` by calling `__lt__`, so they raise the same `ValueError`.",
      "Money in different currencies can still be compared with `==`, which gives `False`. Only ordering it makes no sense.",
    ],
  },

  "attribute-lookup": {
    level: "Advanced",
    analogy: "When a clerk is asked for a form, there is a fixed order to follow. First check the rules on the wall, which always win. Then look in this customer's folder, then in the shared cabinet. Only if all of that fails, ask the supervisor. Python looks for `obj.name` in the same way.",
    explain: [
      "`obj.name` looks like a plain read, but it is a search. An object can have its own attributes, stored in its `__dict__`, and it also sees everything on its class and the classes above it. Python needs a fixed order for the cases where the same name exists in more than one place.",
      "The simple version is: first the object, then its class, then the parent classes. That is why a class attribute works as a default. `robot.wheels = 6` puts a value on that one object and hides the class's value for it, while other robots still see the default.",
      "Some class attributes take part in the search. A **descriptor** is an object on a class with a `__get__` method, and usually `__set__`, so it runs code when the attribute is read or written. You already use them: `property` is a descriptor, and functions are too. A function's `__get__` is what fills in `self` when you write `obj.method`.",
      "A descriptor with `__set__` or `__delete__` is a **data descriptor**, and it wins even over the object's own `__dict__`. So the full order is: data descriptors on the class, then the object's `__dict__`, then other class attributes. If nothing is found, Python calls `__getattr__(name)` when the class has one, and otherwise raises `AttributeError`.",
      "One descriptor object serves every instance of the class. So never store an instance's value on the descriptor itself, or all instances will share it. Store it on the instance. `__set_name__` tells the descriptor which attribute name it was given.",
      "With several parent classes, Python puts them in one line, the **method resolution order** or **MRO**, which you can see in `Class.__mro__`. Children come before parents, and parents keep the order you listed. `super()` means \"the next class in that line\", which isn't always your own parent. That is how each class in a diamond runs exactly once.",
    ],
    simpleCode: py`
class Robot:
    wheels = 4                        # on the class, shared by all

    def __init__(self, name):
        self.name = name              # on this object

    @property
    def label(self):                  # a data descriptor on the class
        return "robot " + self.name

    def __getattr__(self, name):      # only when the search fails
        raise AttributeError("robots have no " + name)

r = Robot("Ada")
print(r.wheels)                       # not on r, so found on the class

r.wheels = 6                          # creates an attribute on r only
print(r.wheels, Robot.wheels)

r.__dict__["label"] = "fake"          # put the name on the object by force
print(r.label)                        # the property still wins

try:
    r.wings
except AttributeError as error:
    print(error)
`,
    simpleOutput: `4
6 4
robot Ada
robots have no wings`,
    codeNotes: [
      "`r.wheels` isn't in the object's `__dict__`, so Python continues to the class and finds 4.",
      "`r.wheels = 6` stores a value on `r`. The class still has 4, so any other robot is unaffected.",
      "Writing directly to `r.__dict__` gives `label` a value on the object. `property` is a data descriptor, which comes earlier in the search, so the result is still `robot Ada`.",
      "`wings` is nowhere, so Python calls `__getattr__`. It was not called for `wheels`, `label` or `name`, because the normal search found those.",
    ],
    exampleNotes: [
      "`quantity = Positive()` puts one descriptor on the class. Python calls `__set_name__`, which saves `_quantity` as the name to store values under.",
      "`self.quantity = quantity` in `__init__` already goes through `__set__`. The value is checked and then stored on the instance as `_quantity`.",
      "`order.__dict__[\"quantity\"] = -1` tries to go around the check. `Positive` has `__set__`, so it is a data descriptor and wins: reading gives 3. `vars(order)` shows that both entries exist.",
      "`order.quantity = 0` calls `__set__`, which raises `ValueError` before anything is stored. `self.private[1:]` removes the underscore for the message.",
      "The MRO of `Child` is `Child`, `Left`, `Right`, `Base`. So `super()` inside `Left` goes to `Right`, not to `Base`, and every class appears exactly once.",
    ],
    mistakes: [
      { text: "Storing the value on the descriptor. There is one descriptor per class, so the last assignment changes every instance.", wrong: `def __set__(self, obj, value):\n    self.value = value`, right: `def __set__(self, obj, value):\n    obj.__dict__[self.name] = value` },
      { text: "Changing a shared list through an instance. `append` doesn't assign anything, so no attribute is created on the object, and every instance sees the change.", wrong: `class Team:\n    members = []\n    def add(self, name):\n        self.members.append(name)`, right: `class Team:\n    def __init__(self):\n        self.members = []\n    def add(self, name):\n        self.members.append(name)` },
      { text: "Returning a value for every name in `__getattr__`. `hasattr` is then always `True`, and typos pass silently. Raise `AttributeError` for names you don't know.", wrong: `def __getattr__(self, name):\n    return None`, right: `def __getattr__(self, name):\n    if name.startswith("opt_"):\n        return None\n    raise AttributeError(name)` },
      { text: "Naming a parent class directly in multiple inheritance. That skips the MRO, so some classes may not run, or may run twice.", wrong: `class Left(Base):\n    def save(self):\n        Base.save(self)`, right: `class Left(Base):\n    def save(self):\n        super().save()` },
    ],
    takeaways: [
      "Search order: data descriptors, the object's `__dict__`, other class attributes, then `__getattr__`.",
      "`property` and methods both work through descriptors.",
      "Keep a descriptor's values on the instance, never on the descriptor.",
      "`super()` means the next class in the MRO.",
    ],
    interview: {
      question: "What is the difference between __getattr__ and __getattribute__?",
      answer: "__getattribute__ runs on every attribute access and does the normal search. __getattr__ runs only when that search fails with an AttributeError, so it is the usual choice for fallbacks and proxies. I avoid overriding __getattribute__, because it affects every access, and using self.something inside it calls it again without end unless I go through super().",
    },
    solutionNotes: [
      "`__set_name__` receives the attribute's name, so two `Bounded` attributes on one class store under different names and stay independent.",
      "`__set__` checks the limits first and stores afterwards, so a rejected value leaves the old one in place. The chained comparison includes both ends.",
      "The value goes into `obj.__dict__` under the same name as the descriptor. That is safe because a data descriptor wins the search, so reads still go through `__get__`.",
      "`if obj is None: return self` handles `Model.attr`, where there is no instance to read from.",
      "A missing value raises `KeyError` in the dict, and the code turns it into `AttributeError`. That is what `hasattr` and `getattr` defaults expect. `from None` hides the internal `KeyError` from the traceback.",
    ],
  },

  "profiling": {
    level: "Intermediate",
    analogy: "Your trip to work takes an hour, and you want it shorter. You could buy faster shoes for the five-minute walk. Or you could write down how long each part takes and notice that you wait thirty minutes for a bus. Profiling is writing it down first.",
    explain: [
      "People are bad at guessing which part of a program is slow. **Profiling** means measuring where the time or the memory goes, so you change the part that matters. If a function takes 5% of the time, making it twice as fast saves you 2.5%, whatever you do.",
      "There are two separate questions. \"Which part is slow?\" needs a profiler. \"Is version A faster than version B?\" needs a stopwatch. Python has a tool for each, and mixing them up gives misleading numbers.",
      "For the stopwatch, use `timeit`. One run of a small piece of code is too short to time well, so `timeit` runs it many times. `timeit.repeat` does this several times and gives you a list; take the **minimum**. Your code can't run faster than it really is, so higher numbers mostly show other programs using the machine.",
      "To find the slow part, use `cProfile`. It records every function call. **ncalls** is how often a function ran, **tottime** is the time in the function itself, and **cumtime** also includes the functions it called. A huge ncalls is often the best clue. The recording slows the program down, so don't quote these times as real speed.",
      "For memory, `tracemalloc` tracks what Python allocates. `get_traced_memory()` returns two numbers: what is in use now, and the **peak**, the highest it reached. The peak matters because a function can use a lot for a moment and give it all back. Memory that a C library allocates on its own may not be counted.",
      "Always measure with a realistic amount of data, and with more than one size. With ten items almost everything is fast. Growth tells you more: if ten times the data takes a hundred times as long, you have found the problem.",
    ],
    simpleCode: py`
import timeit

def best_time(func):
    # 3 rounds of 50 calls; the fastest round has the least noise
    return min(timeit.repeat(func, number=50, repeat=3))

small = list(range(1_000))
large = list(range(100_000))
large_set = set(large)

# Look for a value that isn't there: the slowest case for a list.
list_small = best_time(lambda: -1 in small)
list_large = best_time(lambda: -1 in large)
set_large = best_time(lambda: -1 in large_set)

print("list slows down as it grows:", list_large > 10 * list_small)
print("set is faster on large data:", set_large < list_large)
`,
    simpleOutput: `list slows down as it grows: True
set is faster on large data: True`,
    codeNotes: [
      "`timeit.repeat(func, number=50, repeat=3)` calls the function 50 times and times the whole group, three times over. It returns three totals.",
      "`min(...)` keeps the fastest round, the one that other programs disturbed the least.",
      "Python has to check every item before it can say -1 isn't in a list. With 100 times more items the search takes roughly 100 times longer, so a limit of 10 is passed easily.",
      "A set goes almost straight to the right place, so its size hardly matters.",
      "The program prints comparisons and not seconds, because seconds differ on every machine and every run.",
    ],
    exampleNotes: [
      "`timeit.repeat(..., number=5, repeat=3)` gives three totals of five calls each. The code prints only that the best one is above zero, since the exact time changes.",
      "`profiler.runcall(count_primes, 2_000)` runs the function once while `cProfile` records every call.",
      "`get_stats_profile()` turns the records into an object you can read. `is_prime` was called 2000 times, once for each number from 0 to 1999. Call counts like this are the same on every run, unlike times.",
      "`tracemalloc.start()` begins tracking just before the list of squares is built, so `current` is roughly the memory of that list and its numbers.",
      "`peak` can never be lower than `current`, because it is the highest value reached. That is what the last line checks.",
    ],
    mistakes: [
      { text: "Timing one run with `time.time()`. A single short run is mostly noise, and the system clock can be adjusted while you measure. Use `timeit`, or `time.perf_counter()` for longer sections.", wrong: `start = time.time()\nwork()\nprint(time.time() - start)`, right: `runs = timeit.repeat(work, number=1000, repeat=5)\nprint(min(runs) / 1000)` },
      { text: "Forgetting that `number` multiplies the result. `timeit` returns the total for all calls. Divide by `number` to get the time of one call.", wrong: `per_call = timeit.timeit(work, number=1000)`, right: `per_call = timeit.timeit(work, number=1000) / 1000` },
      { text: "Optimizing before profiling. You make the code harder to read, and often in a place that takes almost none of the time. Measure, change one thing, then measure again." },
    ],
    takeaways: [
      "Measure first, then change the part that takes the most time.",
      "`timeit` compares versions; `cProfile` finds the slow function.",
      "Take the minimum of several rounds.",
      "`tracemalloc` reports current and peak memory.",
      "Test with several realistic sizes to see how the cost grows.",
    ],
    interview: {
      question: "An endpoint became slow. How do you find out why?",
      answer: "First I'd check that it is slow and since when, using latency data and not only the average. Then I'd find out whether the time goes to waiting or calculating: logs or traces show slow queries and calls to other services. If it is Python itself, I'd attach a sampling profiler such as py-spy, or run cProfile with realistic data. I'd fix the biggest item and measure again to prove it helped.",
    },
    solutionNotes: [
      "`profiler.runcall(func, *args)` profiles exactly one call and passes its return value back, so `count_calls` can return both.",
      "In `pstats`, each entry holds the primitive call count first and the total second. The code uses the second, so recursive calls are included: `fib(10)` counts as 177.",
      "`calls.get(name, 0) + total` adds up functions that share a name but come from different files or lines.",
      "`was_tracing` remembers whether tracing was already on. The `finally` block stops it only if this function started it, even when `func` raises.",
      "`reset_peak()` forgets earlier peaks, so the number belongs to this call. If tracing was already on, memory that was in use before is still included.",
      "`min(timeit.repeat(...)) / number` takes the best round and converts its total to the time of one call.",
    ],
  },

  "bytecode-gil": {
    level: "Advanced",
    analogy: "\"Add one to the number on the whiteboard\" sounds like one action, but it is three: read it, add one, write the new number. If a colleague does the same between your reading and your writing, one of the two additions is lost. Python also breaks a short line of code into smaller steps like these.",
    explain: [
      "Python doesn't run your text directly. It first **compiles** it to **bytecode**, a list of small instructions such as \"load this name\" or \"add these two\". The **interpreter** is the loop that carries those instructions out. For imported modules, the bytecode is saved in `__pycache__`, so the next start is quicker.",
      "The result of compiling is a **code object**. Every function has one in `func.__code__`, holding the bytecode, the constants and the names it uses. The `dis` module shows the instructions. They change in every Python version, so read them to understand something, and never write code that depends on the exact list.",
      "Bytecode shows that one line can be several steps. `counter += 1` loads the value, adds one, and stores the result. This matters with **threads**, which can take turns between steps.",
      "In the standard build, the **global interpreter lock** (GIL) lets one thread run bytecode at a time. It exists to protect CPython's own data, such as the reference counts of objects. A thread releases it while it waits for I/O, and is asked to give it up after about 5 milliseconds if another thread wants to run.",
      "The GIL does not make your code safe. Two threads can both load the old value before either one stores a new one. In current standard builds, CPython only switches at certain points, such as function calls and the end of a loop round, so a plain `counter += 1` on integers often survives. That is luck you shouldn't build on: a small change to the line or to Python can break it. Use a **lock**.",
      "Since Python 3.13 there is also a **free-threaded** build without the GIL, where threads run Python code in parallel. You have to install it separately: it is officially supported since 3.14 but not the default. Importing an extension that isn't marked as ready for it can turn the GIL back on. There, unlocked updates really do get lost, so correct locking matters even more.",
    ],
    simpleCode: py`
def price(amount, count):
    fee = 2
    return amount * count + fee

code = price.__code__               # the compiled form of the function
print(code.co_name, code.co_argcount, code.co_varnames)

# counter += 1 written as its separate steps.
counter = 0

def add_one():
    global counter
    loaded = counter                # 1. load
    yield                           #    another thread may run here
    counter = loaded + 1            # 2. add, then store

def finish(worker):
    for _ in worker:                # run the remaining steps
        pass

a, b = add_one(), add_one()
next(a)                             # a loads 0
next(b)                             # b loads 0 as well
finish(a)                           # a stores 1
finish(b)                           # b stores 1 again
print("after two additions:", counter)
`,
    simpleOutput: `price 2 ('amount', 'count', 'fee')
after two additions: 1`,
    codeNotes: [
      "`price.__code__` is the code object. It knows the function's name, that it takes 2 arguments, and its local names, with the arguments first and then `fee`.",
      "`add_one` is a generator, used here to imitate a thread. The `yield` marks a place where another worker could get its turn.",
      "Both workers load 0 before either one stores. `next(a)` and `next(b)` run each of them as far as the `yield`.",
      "Then `a` stores 1, and `b` stores 1 over it. Two additions, but the counter shows 1. This is called a **lost update**.",
      "No real threads are involved, so the bad order happens on every run. With real threads it would happen rarely, which makes it much harder to find.",
    ],
    exampleNotes: [
      "`dis.get_instructions(bump)` returns the instructions of `bump`. The code checks only that the load comes before the store, because the full list differs between versions.",
      "`LOAD_GLOBAL` and `STORE_GLOBAL` are two separate instructions. The gap between them is why `counter += 1` isn't one step.",
      "`compile(...)` turns text into a code object without running it. `greeting` and `name` don't exist yet, and that is fine.",
      "`co_names` lists the names the code uses, in the order they were first needed: `name` is loaded before `greeting` is stored. The text `\"hi \"` is in `co_consts`.",
      "`gil_enabled` uses `getattr` with a default because `sys._is_gil_enabled` was only added in 3.13. Older versions always have the GIL, so `True` is the right answer there.",
    ],
    mistakes: [
      { text: "Believing the GIL makes updates safe. It protects the interpreter, not your rule. This function can hand the same number to two threads.", wrong: `def next_id():\n    global last\n    last = make_id(last)\n    return last`, right: `def next_id():\n    global last\n    with lock:\n        last = make_id(last)\n        return last` },
      { text: "Checking and then acting without a lock. Each line may be fine by itself, but another thread can run between them.", wrong: `if key not in cache:\n    cache[key] = load(key)`, right: `with lock:\n    if key not in cache:\n        cache[key] = load(key)` },
      { text: "Writing code or tests that expect an exact list of instructions from `dis`. The next Python version will change it. Test what the function does instead." },
    ],
    takeaways: [
      "Python compiles source to bytecode, then the interpreter runs it step by step.",
      "One line of code can be several instructions.",
      "The GIL protects the interpreter, not your multi-step updates.",
      "Free-threaded builds have existed since 3.13, but they are not the default.",
    ],
    interview: {
      question: "What is the GIL, and what does it protect?",
      answer: "It is a lock in standard CPython that lets only one thread run Python bytecode at a time. It protects the interpreter's internal data, such as reference counts. It doesn't protect my own logic, because a thread can be paused in the middle of an update, so I still need locks. It limits CPU-heavy threads but not I/O, since it is released while waiting. Python 3.13 added a separate build without it.",
    },
    solutionNotes: [
      "`dis.get_instructions(func)` gives one object per instruction. `opname` is the kind of instruction, and `argval` is the name it works on.",
      "Checking for `LOAD_GLOBAL` and `STORE_GLOBAL` ignores local variables and attributes, because they use other instructions. `co_names` would mix global and attribute names.",
      "Built-ins such as `len` are included, because Python loads them with `LOAD_GLOBAL` too: it looks in the module first, then in the built-ins.",
      "A nested function has its own code object. `get_instructions` doesn't go into it, so names used only there are not reported.",
      "Two sets remove duplicates, and `sorted` gives a stable order. `COUNT += 1` appears in both lists, because it reads and writes.",
    ],
  },
};
