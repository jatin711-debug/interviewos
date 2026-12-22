import type { PyGuide } from "./types";

const py = (strings: TemplateStringsArray, ...values: unknown[]) => String.raw(strings, ...values).replace(/^\n/, "");

export const COLLECTIONS_GUIDES: Record<string, PyGuide> = {
  "strings": {
    level: "Beginner",
    analogy: "Think of a printed sign. You can read any letter on it, but you can't repaint one letter; if you want different words, you print a new sign. A Python string is the printed sign: every \"change\" gives you a new one and leaves the old one as it was.",
    explain: [
      "A **string** (`str`) is a sequence of characters in a fixed order. Each position has a number called an **index**, starting at 0, so `\"python\"[0]` is `\"p\"`. Negative indexes count from the end, so `\"python\"[-1]` is `\"n\"`. A **slice** such as `\"python\"[0:3]` takes a range and leaves out the stop position, giving `\"pyt\"`.",
      "Strings are **immutable**, which means they can't be changed after they are created. Methods such as `upper()`, `strip()` and `replace()` return a new string. If you don't store that result, it is lost. The benefit is safety: once you hand a string to other code, nothing can alter it behind your back.",
      "Immutability has a cost when you build long text. `result += piece` may copy everything collected so far each time, so for `n` pieces the total work can grow like n squared. That is called **quadratic** time. CPython can sometimes avoid the copy, but you shouldn't rely on it. The dependable way is to collect the pieces in a list and call `\"\".join(pieces)` once, which copies each piece a single time.",
      "`split` and `join` are opposites. `\"a-b\".split(\"-\")` cuts text into the list `[\"a\", \"b\"]`, and `\"-\".join([\"a\", \"b\"])` glues it back together. The string you call `join` on is the **separator**, the text placed between the pieces. Every item in the list must already be a string.",
      "Files and networks don't carry characters; they carry **bytes**, which are numbers from 0 to 255. An **encoding** is the rule that maps characters to bytes, and UTF-8 is the usual choice. `text.encode(\"utf-8\")` turns a `str` into `bytes`, and `data.decode(\"utf-8\")` turns it back. Decode when data comes in, work with `str` inside your program, and encode when data goes out.",
      "Each position in a `str` holds one **code point**, the number Unicode assigns to a character. One code point can take between 1 and 4 bytes in UTF-8. So `len(\"né\")` is 2, while `len(\"né\".encode(\"utf-8\"))` is 3, because `é` needs two bytes.",
    ],
    simpleCode: py`
# 1. Read one character, or a range of them.
word = "python"
print(word[0], word[-1], word[0:3], len(word))

# 2. Methods return a new string. The original stays the same.
shout = word.upper()
print(word, shout)

# 3. Cut text into a list, then glue it back with a new separator.
colors = "red,green,blue".split(",")
print(colors)
print(" + ".join(colors))

# 4. Bytes are what files and networks carry.
data = "né".encode("utf-8")
print(len("né"), len(data), list(data))
print(data.decode("utf-8"))
`,
    simpleOutput: `p n pyt 6
python PYTHON
['red', 'green', 'blue']
red + green + blue
2 3 [110, 195, 169]
né`,
    codeNotes: [
      "`word[0]` is the first character and `word[-1]` is the last. `word[0:3]` takes positions 0, 1 and 2, because the stop position is left out.",
      "`word.upper()` builds a second string. Printing both shows that `word` is still lowercase.",
      "`split(\",\")` cuts at every comma and returns a list. `\" + \".join(colors)` puts `\" + \"` between the items, not after the last one.",
      "`\"né\"` has 2 code points but 3 bytes: 110 is `n`, and the pair 195, 169 is `é`. Decoding with the same encoding gives the original text back.",
    ],
    exampleNotes: [
      "`text.strip()` returns a copy without the two spaces at each end. `split()` with no argument then cuts at whitespace, giving a list of four words.",
      "`\"-\".join(words)` glues the four words together with hyphens between them.",
      "`.casefold()` runs on the joined text and returns a lowercase version meant for comparing, so `DSA` prints as `dsa`.",
      "The last line sends `\"café\"` through bytes and back. Nothing is lost, because the same encoding is used in both directions.",
    ],
    mistakes: [
      { text: "Calling a method and ignoring its result. Strings never change in place, so the first line below has no lasting effect.", wrong: `name = "  Ada  "\nname.strip()\nprint(name)      # still has the spaces`, right: `name = "  Ada  "\nname = name.strip()\nprint(name)` },
      { text: "Turning bytes into text with `str()`. That gives you the printed form of the bytes object, including the letter `b` and the quotes. Use `decode` instead.", wrong: `data = b"hello"\ntext = str(data)      # "b'hello'"`, right: `data = b"hello"\ntext = data.decode("utf-8")   # "hello"` },
      { text: "Joining values that aren't strings. `join` raises a `TypeError` for numbers, so convert each item first.", wrong: `",".join([1, 2, 3])`, right: `",".join(str(n) for n in [1, 2, 3])` },
      { text: "Building long text with `+=` in a loop. It can copy the growing string again and again. Collect the parts and join them once.", wrong: `out = ""\nfor row in rows:\n    out += row + "\\n"`, right: `parts = []\nfor row in rows:\n    parts.append(row + "\\n")\nout = "".join(parts)` },
    ],
    takeaways: [
      "Strings are immutable: every method returns a new string, so keep the result.",
      "Use `split` to cut text into a list and `separator.join(list)` to glue it together.",
      "Build long text by collecting pieces and joining once.",
      "`str` is text and `bytes` is encoded data. Convert with `encode` and `decode`, and name the encoding.",
    ],
    interview: {
      question: "Why is building a string with += in a loop a problem, and what would you do instead?",
      answer: "Strings are immutable, so each += may have to create a new string and copy everything built so far. Over n pieces that can add up to quadratic time. CPython sometimes optimizes this, but I wouldn't depend on it. I'd append the pieces to a list and call \"\".join at the end, which is linear in the total length.",
    },
    solutionNotes: [
      "`title.casefold()` runs first, so everything after it works on lowercase text. It also turns `ß` into `ss`, which is why `Straße` becomes `strasse`.",
      "The generator inside `\"\".join(...)` visits each character and keeps it only if `isalnum()` (a letter or digit) or `isspace()` is true. Punctuation is dropped, so `3.12` becomes `312`.",
      "Whitespace is kept on purpose at this stage. It marks where one word ends and the next begins.",
      "`kept.split()` with no argument cuts at any run of spaces or tabs and never produces an empty word. That is why `Rock & Roll` gives `rock-roll` with one hyphen, not two.",
      "If nothing is left, `split()` returns an empty list, and `\"-\".join([])` is `\"\"`. The empty title needs no special case.",
    ],
  },
  "text-processing": {
    level: "Intermediate",
    analogy: "Imagine sorting handwritten name cards. Before you can tell whether two cards name the same person, you rewrite both in one standard style: same spacing, same letter case, same way of writing accents. Cleaning text in Python works the same way: put both sides into one agreed form, then compare.",
    explain: [
      "Text from people is untidy. It has extra spaces, tabs, mixed upper and lower case, and accents stored in different ways. `==` compares strings exactly, so `\"Hello \" == \"hello\"` is `False`. **Normalizing** text means converting it to one agreed form, so that strings you consider equal really are equal.",
      "Start with **whitespace**, meaning spaces, tabs, newlines and similar characters. `strip()` removes it from the two ends only. `split()` with no argument cuts at every *run* of whitespace and ignores the ends. So `\" \".join(text.split())` trims the ends and also shrinks every inner gap to one space. `split(\" \")` is different: it cuts at each single space and gives you empty strings where spaces repeat.",
      "Next is letter case. `lower()` is for showing text in lowercase. `casefold()` is for comparing, and it goes further. In German, `ß` in capitals is usually written `SS`. `\"weiß\".casefold()` gives `\"weiss\"`, which matches `\"WEISS\".casefold()`; `lower()` leaves the `ß` alone, so the two don't match. Notice that `casefold()` can make a string longer.",
      "Accents are trickier. A **code point** is one numbered entry in Unicode, the standard list of the world's characters. An `é` can be stored as one code point, or as a plain `e` followed by a separate **combining accent**. Both look the same on screen but aren't equal in Python. `unicodedata.normalize(\"NFC\", text)` converts to the short form where possible, so both versions of `é` become equal.",
      "So a string has three different lengths. `len(text)` counts code points. `len(text.encode(\"utf-8\"))` counts bytes, which matters for storage and network limits. The number of characters a person sees can be smaller than both, because one visible symbol may be built from several code points. Say which one you mean when a requirement mentions \"length\".",
    ],
    simpleCode: py`
import unicodedata

# 1. split(" ") and split() treat repeated spaces differently.
messy = " big   red bus "
print(messy.split(" "))
print(messy.split())

# 2. casefold() is made for comparing; lower() is not enough here.
typed, stored = "WEISS", "weiß"
print(typed.lower() == stored.lower())
print(typed.casefold() == stored.casefold())

# 3. The same visible word can be stored in two ways.
one_piece = "caf\u00e9"      # the accented e is one code point
two_pieces = "cafe\u0301"    # a plain e, then a combining accent
print(one_piece == two_pieces, len(one_piece), len(two_pieces))
print(unicodedata.normalize("NFC", two_pieces) == one_piece)
`,
    simpleOutput: `['', 'big', '', '', 'red', 'bus', '']
['big', 'red', 'bus']
False
True
False 4 5
True`,
    codeNotes: [
      "`split(\" \")` returns empty strings, because there is \"nothing\" between two neighboring spaces and before the first one. `split()` returns only the three words.",
      "`lower()` keeps the `ß`, so the first comparison is `False`. `casefold()` turns it into `ss`, so the second is `True`.",
      "`\\u00e9` and `\\u0301` are escape codes that name a code point by its number. They make the difference visible in the source code.",
      "The two spellings of the word look alike but have lengths 4 and 5, and `==` says they differ. After NFC normalization they are equal.",
    ],
    exampleNotes: [
      "`text.strip().split()` gives a clean list of words, even though the text has three spaces in the middle. The `strip()` isn't strictly needed, because `split()` with no argument already ignores the ends.",
      "`\" \".join(words)` puts exactly one space between words, and `casefold()` lowers the case for comparison.",
      "`\"Straße\".casefold()` and `\"STRASSE\".casefold()` are both `strasse`, so the comparison prints `True`.",
      "`len(name)` is 4 because there are four code points. `len(encoded)` is 5 because `é` takes two bytes in UTF-8 and the other letters take one each.",
    ],
    mistakes: [
      { text: "Using `split(\" \")` to get words. Repeated spaces give empty strings, and tabs or newlines aren't cut at all.", wrong: `words = "a  b\\tc".split(" ")\n# ['a', '', 'b\\tc']`, right: `words = "a  b\\tc".split()\n# ['a', 'b', 'c']` },
      { text: "Passing a word to `strip()`. The argument is a *set of characters* to remove from both ends, not a prefix or suffix. Use `removeprefix` or `removesuffix` for whole words.", wrong: `"test.txt".strip(".txt")   # "es"`, right: `"test.txt".removesuffix(".txt")   # "test"` },
      { text: "Normalizing only one side of a comparison. Both strings need the same treatment, or a match can be missed.", wrong: `if query.casefold() == title:\n    ...`, right: `if query.casefold() == title.casefold():\n    ...` },
    ],
    takeaways: [
      "`\" \".join(text.split())` trims the ends and collapses every inner gap.",
      "Use `casefold()` to compare and `lower()` to display.",
      "Text that looks identical can be stored differently. `unicodedata.normalize` puts it in one form.",
      "Code points, bytes and visible characters are three different counts.",
    ],
    interview: {
      question: "How would you compare two user-entered names without caring about case, spacing or how accents are stored?",
      answer: "I'd write one normalize function and apply it to both sides. It would run unicodedata.normalize with NFC so accents have one form, collapse whitespace with \" \".join(text.split()), and call casefold rather than lower. For the strictest matching I'd normalize again after casefold, since casefolding can produce new sequences. I'd also keep the original text for display, because the normalized form is only for matching.",
    },
    solutionNotes: [
      "`text.split()` does the whitespace work: it ignores both ends and treats spaces, tabs and newlines as gaps between words.",
      "`\" \".join(...)` puts the words back with exactly one space between them.",
      "`.casefold()` is applied to the finished text. It handles `Straße`, which `lower()` would leave as `straße`.",
      "For whitespace-only input, `split()` gives an empty list, joining it gives `\"\"`, and `\"\".casefold()` is still `\"\"`. No `if` is needed.",
      "Punctuation is safe because nothing here looks at it: `Hi,` is one word to `split()`, comma included.",
    ],
  },
  "lists": {
    level: "Beginner",
    analogy: "Picture a row of numbered coat hooks. You can go straight to hook 3, swap what hangs there, or add a coat at the far end without disturbing anyone. But if you insert a coat at the front, every other coat has to move along by one. A Python list has the same easy end and the same expensive front.",
    explain: [
      "A **list** holds values in order: `[\"milk\", \"eggs\"]`. Each value sits at an **index** that starts from 0, so the first item is `items[0]` and the last is `items[-1]`. A list is **mutable**, meaning you can change it after creating it: replace an item, add one, or remove one.",
      "Some operations are cheap and some are not. Reading `items[i]` takes the same time whatever the list's size, which is written **O(1)**. `append` and `pop()` at the end are also O(1) on average; now and then Python has to move the list to a bigger block of memory, but that cost is spread over many appends. That is what **amortized** O(1) means.",
      "Working at the front is slower. `items.insert(0, x)` and `items.pop(0)` must shift every other item by one place, so the time grows with the length of the list. That is **O(n)**. Searching with `x in items` is also O(n), because Python may have to look at every item.",
      "A **slice** takes a range of items: `items[1:3]` gives the items at positions 1 and 2, because the stop position is left out. A slice of a list is always a new list, so `items[:]` is a quick way to copy the whole thing. The copy is **shallow**: the outer list is new, but the items in it are the same objects as before.",
      "A **tuple**, written `(3, 4)`, is an ordered group that can't be changed. Use a list for a collection that grows or shrinks, and a tuple for a fixed record where each position has a meaning, such as `(x, y)`. Because it can't change, a tuple can be used as a dictionary key, as long as everything inside it can be a key too. A list can't.",
    ],
    simpleCode: py`
# 1. A list can be changed in place.
cart = ["milk", "eggs"]
cart.append("tea")
cart[0] = "oat milk"
print(cart)

# 2. pop() removes the last item and hands it back.
last = cart.pop()
print(last, cart)

# 3. A tuple is a fixed record. You can unpack it into names.
point = (3, 4)
x, y = point
print(x + y)

# 4. Trying to change a tuple is an error.
try:
    point[0] = 9
except TypeError as error:
    print("TypeError:", error)

# 5. A tuple can be a dictionary key; a list can't.
places = {(3, 4): "home"}
print(places[point])
`,
    simpleOutput: `['oat milk', 'eggs', 'tea']
tea ['oat milk', 'eggs']
7
TypeError: 'tuple' object does not support item assignment
home`,
    codeNotes: [
      "`append` and `cart[0] = ...` both change the same list. No new list is made, so there is nothing to assign back.",
      "`pop()` does two things: it removes the last item, and it returns that item so you can use it.",
      "`x, y = point` is **unpacking**. Python puts the first value in `x` and the second in `y`. The number of names must match the number of values.",
      "`point[0] = 9` raises a `TypeError`, because tuples are immutable. The program catches it and prints the message.",
      "`places[point]` finds `\"home\"`, because `point` is equal to the key `(3, 4)`.",
    ],
    exampleNotes: [
      "`items[:]` is a slice with no start and no stop, so it takes everything. The result is a new list, stored as `copy`.",
      "`copy.append(\"d\")` changes only the new list. The first line of output shows `items` still has three values while `copy` has four.",
      "If the code had said `copy = items`, both names would refer to one list, and `\"d\"` would appear in both.",
      "`items[-1]` is the last item, `c`. `items[1:]` means \"from position 1 to the end\", so it gives `['b', 'c']`.",
    ],
    mistakes: [
      { text: "Assigning the result of a method that changes the list. `append`, `sort`, `reverse` and `extend` work in place and return `None`, so the name ends up holding `None`.", wrong: `items = items.append(4)`, right: `items.append(4)` },
      { text: "Removing items while looping over the same list. The later items shift left, so the loop skips some. Build a new list instead.", wrong: `nums = [2, 4, 5]\nfor n in nums:\n    if n % 2 == 0:\n        nums.remove(n)   # leaves [4, 5]`, right: `nums = [2, 4, 5]\nnums = [n for n in nums if n % 2 != 0]` },
      { text: "Forgetting the comma in a one-item tuple. The comma makes the tuple, not the parentheses, so `(5)` is the integer 5.", wrong: `single = (5)`, right: `single = (5,)` },
      { text: "Using a list as a queue with `pop(0)`. Each call shifts all remaining items. `collections.deque` removes from the front in O(1).", wrong: `queue = [1, 2, 3]\nfirst = queue.pop(0)`, right: `from collections import deque\nqueue = deque([1, 2, 3])\nfirst = queue.popleft()` },
    ],
    takeaways: [
      "Lists are fast at the end and slow at the front.",
      "Methods that change a list in place return `None`.",
      "A slice is a new list, but it holds the same item objects.",
      "Use a tuple for a fixed record or a dictionary key, and a list for a collection that changes.",
    ],
    interview: {
      question: "When would you use a tuple instead of a list?",
      answer: "When the data is a fixed record rather than a growing collection, such as an (x, y) point or a row returned from a function. A tuple can't be modified, so callers can't change it by accident, and it can be a dictionary key or set member if its contents are hashable. The immutability is only one level deep, though: a tuple can contain a list, and that list can still change.",
    },
    solutionNotes: [
      "The empty list is handled first. Without that check, `k %= len(items)` would be `k % 0`, which raises a `ZeroDivisionError`.",
      "`k %= len(items)` drops full turns. Shifting 3 items by 7 is the same as shifting them by 1. For a positive length, Python's `%` never gives a negative result, so `-1 % 3` is 2: one step left equals two steps right.",
      "`items[-k:]` is the last `k` items and `items[:-k]` is everything before them. Joining them in that order moves the tail to the front.",
      "When `k` is 0 the slices still work. `-0` is 0, so `items[0:]` is the whole list and `items[:0]` is empty.",
      "Slices and `+` always build new lists, so the input isn't changed, and the result is a separate list even for `k = 0`.",
    ],
  },
  "slicing-aliasing": {
    level: "Intermediate",
    analogy: "Suppose two people have the same address for a shared storage unit. If one of them moves a box, the other sees the change, because there is only one unit. Copying the outer list is like writing a new address book: you can add or remove addresses in your own book, but each address still leads to the same unit as before.",
    explain: [
      "A list doesn't contain its items directly. It contains **references**, which are links to objects stored elsewhere in memory. A variable is also a reference. So `b = a` doesn't copy a list; it gives the same list a second name. Two names for one object are called **aliases**, and a change made through one is visible through the other.",
      "To ask whether two names mean the same object, use `is`, which checks **identity**. To ask whether two objects have equal contents, use `==`, which checks **equality**. A copy of a list is equal to the original (`==` is `True`) but isn't the same object (`is` is `False`).",
      "A **slice** is written `items[start:stop:step]`. It begins at `start`, ends just before `stop`, and moves `step` places each time. Leave out a part to use its default. A negative step walks backwards, so `items[::-1]` is a reversed copy. A step of 0 makes no sense and raises a `ValueError`.",
      "Slices are forgiving about range. `items[3:99]` stops at the end, and `items[10:]` on a short list gives an empty list. A single index isn't forgiving: `items[10]` raises an `IndexError`. This is useful, because `items[:3]` means \"up to three items\" without a length check. It can also hide a wrong boundary, because you get a short list instead of an error.",
      "Slicing a list builds a new outer list and copies `k` references into it, so it costs O(k) time and memory. Only the references are copied. This is a **shallow copy**: adding or removing items in the copy is private, but if an item is itself a list, both outer lists still link to that one inner list.",
      "That sharing explains a famous trap. `[[0] * 2] * 2` looks like a grid with two rows, but `*` repeats the reference, so both rows are the same list. Changing one row changes \"both\". A comprehension such as `[[0] * 2 for _ in range(2)]` creates a new inner list on each pass.",
    ],
    simpleCode: py`
letters = ["a", "b", "c", "d", "e"]

# 1. start:stop:step, where stop is left out.
print(letters[1:3])
print(letters[-2:])      # the last two
print(letters[::2])      # every second item
print(letters[10:])      # past the end: empty, not an error

# 2. Assignment adds a name. A slice makes a new list.
alias = letters
copied = letters[:]
letters[0] = "Z"
print(alias[0], copied[0])
print(alias is letters, copied is letters)

# 3. Multiplying a list repeats references to the same row.
rows = [[0] * 2] * 2
rows[0][0] = 5
print(rows)

# 4. A comprehension builds a new row each time.
rows = [[0] * 2 for _ in range(2)]
rows[0][0] = 5
print(rows)
`,
    simpleOutput: `['b', 'c']
['d', 'e']
['a', 'c', 'e']
[]
Z a
True False
[[5, 0], [5, 0]]
[[5, 0], [0, 0]]`,
    codeNotes: [
      "`letters[1:3]` gives positions 1 and 2 only. `letters[-2:]` starts two places from the end. `letters[10:]` is an empty list.",
      "After `letters[0] = \"Z\"`, `alias[0]` is `Z` because `alias` is the same list. `copied[0]` is still `a`, because the slice made a separate list first.",
      "`is` confirms it: `alias is letters` is `True` and `copied is letters` is `False`.",
      "In step 3 one assignment shows up in both rows, because there is only one inner list. In step 4 each row is its own list, so only the first one changes.",
      "`[0] * 2` on its own is safe. The repeated item is a number, and a number can't be changed in place.",
    ],
    exampleNotes: [
      "The first line shows three slices: a middle range, a reversed copy, and one whose stop is past the end and gets cut back to the length of the list.",
      "`original[:]` creates a new outer list, but both outer lists refer to the same two inner lists, `[1]` and `[2]`.",
      "`outer_copy[0].append(9)` follows the reference to a shared inner list and changes it. That is why the `9` shows up in both.",
      "`outer_copy.append([3])` changes the outer list itself. The outer lists are separate, so `original` still has two items.",
      "The last line checks identity. The outer lists are different objects (`False`), while the first inner list is shared (`True`).",
    ],
    mistakes: [
      { text: "Thinking `b = a` makes a copy. It creates a second name for the same list, so sorting one sorts \"both\".", wrong: `backup = scores\nscores.sort()       # backup is sorted too`, right: `backup = scores[:]\nscores.sort()` },
      { text: "Building a grid with `*` on the outer list. Every row is the same object.", wrong: `grid = [[0] * 3] * 3`, right: `grid = [[0] * 3 for _ in range(3)]` },
      { text: "Expecting `items[-n:]` to give the last `n` items when `n` is 0. `-0` is 0, so the slice returns the whole list.", wrong: `tail = items[-n:]`, right: `tail = items[len(items) - n:]   # for 0 <= n <= len(items)` },
    ],
    takeaways: [
      "`b = a` adds a name; `b = a[:]` makes a new outer list.",
      "`is` checks for the same object, and `==` checks for equal contents.",
      "Slices stop at the ends of the list without an error; single indexes raise an `IndexError`.",
      "A slice is a shallow copy: nested lists are still shared.",
    ],
    interview: {
      question: "What does a[:] copy, and when is that not enough?",
      answer: "It creates a new outer list holding the same references, in O(n) time and space. Adding, removing or replacing items in the copy won't affect the original. It isn't enough when the items are mutable, such as a list of lists, because changing an inner list is visible from both. In that case I'd copy each row, for example with a comprehension, or use copy.deepcopy if the nesting is arbitrary.",
    },
    solutionNotes: [
      "`values[::-1]` leaves out start and stop and uses a step of -1, so it walks from the last item to the first.",
      "The slice builds a new outer list, so the caller's list keeps its order. `values.reverse()` would change the input and return `None`.",
      "The new list holds references to the original items, not copies of them. That is why the check that a nested list is still the same object passes.",
      "An empty list needs no special case: slicing `[]` gives a new empty list.",
    ],
  },
  "maps-sets": {
    level: "Beginner",
    analogy: "A cloakroom gives you a ticket number, and the attendant walks straight to that hook instead of checking every coat. A dictionary works like this: Python computes a number from your key and uses it to go almost directly to the right place. A set is the same system with tickets but no coats: all it tells you is whether a ticket is there.",
    explain: [
      "Finding a value in a list means checking items one at a time. With a million items, that can be a million checks. A **dictionary** (`dict`) solves this by storing **key** and **value** pairs, such as `{\"tea\": 3}`, so you can jump from a key to its value. A **set** stores only keys, with no duplicates, and answers the question \"is this in here?\".",
      "Both are built on **hashing**. A hash function turns a key into a number, and Python uses that number to choose where in its table to look. Sometimes two keys lead to the same place, which is called a **collision**, and Python then has to check another spot. Lookups, inserts and deletes are O(1) on average. In the unlikely worst case, with many collisions, they are O(n).",
      "Reading a key that isn't there with `d[key]` raises a `KeyError`. If a missing key is normal for your problem, use `d.get(key, default)`, which returns the default and doesn't change the dictionary. To ask only whether the key exists, use `key in d`.",
      "A key must be **hashable**: its hash must never change while it exists. Numbers, strings, and tuples made of hashable values all qualify. Lists, sets and dictionaries don't, because their contents can change. If a key's hash changed after it was stored, Python would look in the wrong place and never find it.",
      "A dictionary remembers the order in which keys were first added, and looping over it follows that order. A set makes no promise about order, so use `sorted(my_set)` when you need the same result every time.",
      "Sets also support combining: `a & b` gives the values in both, `a | b` gives the values in either, and `a - b` gives the values only in `a`. In interviews, a set of values already seen is a common way to turn a slow double loop into one pass.",
    ],
    simpleCode: py`
# 1. A dictionary goes from a key to a value.
prices = {"tea": 3, "cake": 5}
prices["milk"] = 2
print(prices["tea"], prices)

# 2. Ask before reading a key that may be missing.
print("soup" in prices, prices.get("soup", 0))

# 3. A set keeps each value once.
seen = {"a", "b"}
seen.add("a")
print(len(seen), "b" in seen)

# 4. Compare two sets. sorted() gives a fixed order.
monday = {"Ann", "Bo"}
tuesday = {"Bo", "Cy"}
print(sorted(monday & tuesday), sorted(monday | tuesday))

# 5. A list can change, so it can't be a key.
try:
    prices[["tea", "large"]] = 4
except TypeError as error:
    print(type(error).__name__)
`,
    simpleOutput: `3 {'tea': 3, 'cake': 5, 'milk': 2}
False 0
2 True
['Bo'] ['Ann', 'Bo', 'Cy']
TypeError`,
    codeNotes: [
      "`prices[\"milk\"] = 2` adds a new pair, because the key wasn't there. The same syntax would replace the value of an existing key.",
      "`\"soup\" in prices` is `False`, and `get` returns the default, 0. Neither one adds `soup` to the dictionary.",
      "Adding `\"a\"` a second time does nothing, so the set still has 2 values.",
      "`monday & tuesday` keeps the names in both sets, and `|` keeps every name. `sorted` returns a list in alphabetical order.",
      "The list key raises a `TypeError`, because a list isn't hashable. The tuple `(\"tea\", \"large\")` would work.",
    ],
    exampleNotes: [
      "`counts.get(word, 0)` reads the current count, or 0 the first time a word appears. Adding 1 and storing the result covers both cases in one line.",
      "The keys print in the order they were first added, so `tree` comes before `graph`.",
      "`\"graph\" in counts` checks the keys, not the values. It takes O(1) time on average.",
      "`set(words)` drops the repeated `tree`, so `len` gives 2, the number of different words.",
    ],
    mistakes: [
      { text: "Writing `{}` for an empty set. It creates an empty dictionary, because dictionaries had that syntax first.", wrong: `seen = {}\nseen.add("a")   # AttributeError`, right: `seen = set()\nseen.add("a")` },
      { text: "Adding or removing keys while looping over a dictionary. This raises a `RuntimeError`. Loop over a list of the keys instead.", wrong: `for name in stock:\n    if stock[name] == 0:\n        del stock[name]`, right: `for name in list(stock):\n    if stock[name] == 0:\n        del stock[name]` },
      { text: "Testing membership in a list inside a loop. Each test scans the list, so the loop is O(n * m). Build a set once first.", wrong: `for user in users:\n    if user in banned_list:\n        print(user)`, right: `banned = set(banned_list)\nfor user in users:\n    if user in banned:\n        print(user)` },
    ],
    takeaways: [
      "Dictionary and set lookups are O(1) on average, not in every case.",
      "Use `get` when a missing key is expected, and `d[key]` when a missing key is a bug.",
      "Keys must be hashable: use a tuple instead of a list.",
      "Dictionaries keep insertion order; sets have no order you can rely on.",
    ],
    interview: {
      question: "How does a Python dictionary find a value so quickly?",
      answer: "It hashes the key to get a number and uses that number to pick a slot in a table, so it doesn't have to scan the other entries. If another key is in that slot, it compares the keys and tries further slots. The table grows as it fills, which keeps lookups O(1) on average, with an O(n) worst case. This is also why keys must be hashable: if a key's hash changed after insertion, the lookup would go to the wrong slot.",
    },
    solutionNotes: [
      "`sorted((origin, destination))` puts the two names in alphabetical order, so `(\"B\", \"A\")` and `(\"A\", \"B\")` both become `A` then `B`. Choosing one standard form like this is how two spellings of a route share a key.",
      "`sorted` returns a list, and a list can't be a key. `tuple(...)` turns it into something hashable.",
      "`counts.get(route, 0) + 1` starts a new route at 1 and adds one to a known route.",
      "A frozenset would also ignore direction, but a trip from `A` to `A` would become a set with one name. A sorted tuple keeps both names, as in `(\"A\", \"A\")`.",
      "With no trips, the loop never runs and the empty dictionary is returned.",
    ],
  },
  "dictionary-patterns": {
    level: "Intermediate",
    analogy: "Think of sorting mail into labeled trays. For each letter you look for the tray with the right label, and if there isn't one yet, you put out an empty tray first. Counting is the same job, except that each tray holds a tally instead of letters. All the patterns here are ways to say \"put out a tray if it's missing\".",
    explain: [
      "Many interview problems come down to two questions: \"how many of each?\" and \"which ones belong together?\". A dictionary answers both in one pass. The key is what you group by, and the value is either a number (counting) or a list (grouping).",
      "The awkward part is the first time you see a key, because there is nothing to add to yet. `d[key] += 1` reads the old value first, so it raises a `KeyError` when the key is missing. Every pattern below is a way to supply a starting value.",
      "For counting, `counts[key] = counts.get(key, 0) + 1` is enough. `get` returns the stored value, or the default you pass if the key is missing. It only reads; the assignment is what stores something.",
      "For grouping, `groups.setdefault(key, []).append(item)` is the one-line form. **`setdefault`** returns the value already stored, or stores your default and returns that. Either way you get the list that lives in the dictionary, so `append` changes the right one. With `get(key, [])` you would append to a temporary list that is never stored.",
      "A **`defaultdict`** builds the starting value itself. You give it a **factory**, a function to call when a key is missing: `defaultdict(list)` makes empty lists and `defaultdict(int)` makes zeros. The catch is that only reading `d[key]` is enough to create the entry. `get` and `in` don't call the factory, so use those when you only want to look.",
      "Finally, `d.get(key)` returns `None` both when the key is missing and when the stored value is `None`. If that difference matters, for example \"no answer yet\" versus \"never asked\", test with `key in d`.",
    ],
    simpleCode: py`
from collections import defaultdict

# 1. Count: start from 0 when the key is new.
tally = {}
for vote in ["yes", "no", "yes"]:
    tally[vote] = tally.get(vote, 0) + 1
print(tally)

# 2. Group: store an empty list when the key is new, then append.
by_length = {}
for word in ["hi", "cat", "yo"]:
    by_length.setdefault(len(word), []).append(word)
print(by_length)

# 3. A defaultdict creates an entry when you read with [].
auto = defaultdict(list)
auto.get("x")
print(len(auto))
auto["x"]
print(len(auto))

# 4. get() can't tell "missing" from "stored None".
ages = {"Ada": None}
print(ages.get("Ada"), ages.get("Bob"))
print("Ada" in ages, "Bob" in ages)
`,
    simpleOutput: `{'yes': 2, 'no': 1}
{2: ['hi', 'yo'], 3: ['cat']}
0
1
None None
True False`,
    codeNotes: [
      "The first `yes` finds nothing, so `get` returns 0 and 1 is stored. The second `yes` finds 1 and stores 2.",
      "`setdefault(2, [])` stores a list for length 2 when it sees `hi`. For `yo` the key exists, so it returns that same list, and the new `[]` is thrown away.",
      "`auto.get(\"x\")` leaves the dictionary empty, so the length is 0. `auto[\"x\"]` calls `list()` and stores the result, so the length becomes 1.",
      "Both `get` calls return `None`, but `in` shows the difference: Ada is recorded without an age, and Bob isn't recorded at all.",
    ],
    exampleNotes: [
      "The first loop is the counting pattern. `tea` appears twice and `cake` once, and the keys stay in the order they first appeared.",
      "The second loop unpacks each pair into `name` and `team`. `groups[team]` creates an empty list the first time a team is seen, and `append` adds the name to it.",
      "`dict(groups)` makes a plain dictionary from the `defaultdict`. It is there for a cleaner printout, without the `defaultdict(...)` wrapper.",
      "`record` has the key `score` with the value `None`. `in` reports `True` for `score` and `False` for `missing`, while `get(\"score\")` prints the stored `None`.",
    ],
    mistakes: [
      { text: "Appending to the result of `get`. The new list is never stored in the dictionary, so the items disappear.", wrong: `groups.get(key, []).append(item)`, right: `groups.setdefault(key, []).append(item)` },
      { text: "Checking a `defaultdict` with square brackets. The check itself adds the key, which later shows up in loops and in `len`.", wrong: `if groups["red"]:\n    print("has red")`, right: `if "red" in groups:\n    print("has red")` },
      { text: "Passing a value instead of a function to `defaultdict`. It needs something it can call, so `defaultdict([])` and `defaultdict(0)` raise a `TypeError`.", wrong: `counts = defaultdict(0)`, right: `counts = defaultdict(int)` },
      { text: "Using `dict.fromkeys` with a list. Every key gets the same list object, so an append to one group appears in all of them.", wrong: `groups = dict.fromkeys(["a", "b"], [])`, right: `groups = {key: [] for key in ["a", "b"]}` },
    ],
    takeaways: [
      "Counting is `d[k] = d.get(k, 0) + 1`; grouping is `d.setdefault(k, []).append(x)`.",
      "`get` never changes the dictionary; `setdefault` does when the key is missing.",
      "Reading a missing key of a `defaultdict` with `[]` creates it.",
      "Use `in` when a stored `None` and a missing key mean different things.",
    ],
    interview: {
      question: "What is the difference between dict.get, dict.setdefault and defaultdict?",
      answer: "get returns a default for a missing key and leaves the dictionary alone, so it suits reading and counting. setdefault also returns the default but stores it, which makes it useful for grouping into lists. defaultdict moves that decision to creation time: it calls a factory whenever a missing key is read with square brackets. I'd use defaultdict when the whole dictionary has one kind of value, while remembering that a read can add keys.",
    },
    solutionNotes: [
      "`if word:` skips empty strings, because `\"\"` counts as false. Without it, `word[0]` would raise an `IndexError`.",
      "`word[0]` is the group key. Nothing changes its case, so `A` and `a` stay separate, as the task asks.",
      "`setdefault(word[0], [])` returns the list for that letter, creating it if needed. `append` then adds to the list stored in `result`.",
      "The words are read from left to right and always appended at the end, so each group keeps the input order.",
      "The function only reads `words`, so the input isn't changed, and an empty input returns `{}`.",
    ],
  },
  "collections-toolkit": {
    level: "Intermediate",
    analogy: "A kitchen drawer has a knife that can do most jobs, but a peeler and a can opener do two of them better. A plain dictionary and a plain list are the knife. `Counter`, `defaultdict` and `deque` are the special tools: each does one common job with less code or less work.",
    explain: [
      "The `collections` module in the standard library has container types for jobs that come up again and again. Three matter most in interviews. Each replaces a few lines of careful code, so you have fewer places to make a mistake.",
      "A **`Counter`** is a dictionary that counts. Give it any **iterable**, which means anything you can loop over, and it returns how often each value appears. A missing key reads as 0 instead of raising a `KeyError`, and that read doesn't add the key. `most_common(k)` returns the `k` highest counts as pairs; ties stay in the order the values were first seen.",
      "A **`defaultdict`** creates a starting value for a missing key by calling the function you gave it. Use `defaultdict(list)` for grouping and `defaultdict(int)` for running totals. Unlike `Counter`, reading a missing key with `[]` does add it.",
      "A **`deque`** (say \"deck\") is a double-ended queue. `append`, `appendleft`, `pop` and `popleft` are all O(1). A list is fast only at its end, because `list.pop(0)` shifts every remaining item. The trade-off is that reading `d[i]` in the middle of a long deque is O(n), so keep a list when you need random access.",
      "The most common use of a deque is **breadth-first search**, or BFS: exploring a graph one level at a time. You take the oldest page from the front and add its neighbors to the back. \"First in, first out\" order is what makes nearer items come out before farther ones.",
      "`deque(maxlen=n)` keeps only the last `n` items. When it is full, adding on one side drops an item from the other side. That suits \"recent history\" and moving averages.",
    ],
    simpleCode: py`
from collections import Counter, defaultdict, deque

# 1. Counter counts any iterable. A missing key reads as 0.
letters = Counter("banana")
print(letters["a"], letters["z"])
print(letters.most_common(2))

# 2. defaultdict(int) starts every total at 0.
totals = defaultdict(int)
for shop, amount in [("north", 5), ("south", 2), ("north", 4)]:
    totals[shop] += amount
print(dict(totals))

# 3. deque is fast at both ends, so it makes a good queue.
line = deque(["Ann", "Bo"])
line.append("Cy")          # joins at the back
print(line.popleft())      # leaves from the front
print(list(line))

# 4. maxlen keeps only the newest items.
recent = deque(maxlen=2)
for page in ["home", "blog", "about"]:
    recent.append(page)
print(list(recent))
`,
    simpleOutput: `3 0
[('a', 3), ('n', 2)]
{'north': 9, 'south': 2}
Ann
['Bo', 'Cy']
['blog', 'about']`,
    codeNotes: [
      "`Counter(\"banana\")` loops over the letters. `letters[\"z\"]` is 0 because `z` never appears, and no error is raised.",
      "`most_common(2)` returns the two highest counts as a list of `(value, count)` tuples.",
      "`totals[shop] += amount` reads the old total first. For a new shop, `defaultdict` calls `int()`, which returns 0, so the addition works.",
      "`append` adds Cy at the back and `popleft` takes Ann from the front. Bo and Cy are left, in order.",
      "`recent` can hold two items. Adding `about` pushes out `home`, the oldest.",
    ],
    exampleNotes: [
      "`Counter([\"a\", \"b\", \"a\"])` counts the list, so `counts[\"a\"]` is 2.",
      "`groups[\"x\"]` doesn't exist yet. Reading it calls `list()`, stores the empty list, and returns it, so `append(2)` changes the stored list.",
      "`deque([1, 2, 3])` starts with three items, and `popleft()` removes and returns the first one, 1.",
      "`print` shows the three results on one line: the count, the group and the item that was removed.",
    ],
    mistakes: [
      { text: "Using a list as a queue in BFS. `pop(0)` is O(n), so a large graph becomes slow for no good reason.", wrong: `queue = [start]\nwhile queue:\n    page = queue.pop(0)`, right: `queue = deque([start])\nwhile queue:\n    page = queue.popleft()` },
      { text: "Marking a page as seen when it leaves the queue instead of when it joins. Two pages can then add the same target before it is processed, so it is queued twice.", wrong: `page = queue.popleft()\nseen.add(page)`, right: `if target not in seen:\n    seen.add(target)\n    queue.append(target)` },
      { text: "Calling `deque(\"home\")` to start a queue with one string. It loops over the string and gives you four letters. Wrap the value in a list.", wrong: `queue = deque("home")`, right: `queue = deque(["home"])` },
    ],
    takeaways: [
      "`Counter` counts any iterable, and a missing key reads as 0.",
      "`defaultdict(list)` groups, and `defaultdict(int)` keeps totals.",
      "`deque` is O(1) at both ends but slow in the middle.",
      "For BFS, use a `deque` with a `seen` set, and mark items when you add them.",
    ],
    interview: {
      question: "Why use a deque instead of a list for a BFS queue?",
      answer: "BFS removes from the front of the queue for every node it visits. On a list, pop(0) shifts all the remaining elements, so each removal is O(n) and the whole search can become quadratic. A deque's popleft is O(1), so BFS stays at O(V + E). If I needed fast access by position I'd use a list, because indexing into the middle of a deque is O(n).",
    },
    solutionNotes: [
      "The first loop groups the links by page with `defaultdict(list)`. Targets are appended as they are read, so each page keeps its links in the original order.",
      "`seen` starts with `start` in it, and `queue` starts as `deque([start])`. That is why a start page with no links returns `[start]`.",
      "`popleft()` takes the page that has waited longest. New targets join at the back, so everything one link away is finished before anything two links away.",
      "A target is added to `seen` at the moment it is queued. This stops cycles from looping forever and stops a page from being queued twice.",
      "`targets[page]` for a page with no links gives an empty list, so the inner loop does nothing. It also adds an empty entry to `targets`, which is harmless because `targets` is only used inside this function.",
    ],
  },
  "sorting": {
    level: "Intermediate",
    analogy: "Imagine asking people to line up, with a small card in each person's hand that says what to sort by. You compare only the cards, never the people. A **key function** writes the card. If two cards say the same thing, those two people stay in the order they arrived.",
    explain: [
      "Python gives you two ways to sort. `sorted(items)` accepts anything you can loop over and returns a new list. `items.sort()` works only on a list, rearranges it in place, and returns `None`. Use `sorted` when someone else may still need the original order.",
      "By default, items are compared with `<`. Often you want to sort by something else, such as length or age. Pass a **key function** with `key=`. Python calls it once for each item and compares the results instead of the items: `sorted(words, key=len)`.",
      "To sort by several rules, return a tuple from the key function. Tuples are compared from left to right, so the second value matters only when the first values are equal. With `(age, name)` people are sorted by age, and people of the same age by name. For a number that should go from high to low, negate it: `(-score, name)`. `reverse=True` would flip every rule, not one of them.",
      "Python's sort is **stable**: items whose keys are equal keep their original order. So you can also apply several rules by sorting more than once, starting with the least important rule. Sorting takes O(n log n) time in general, and is close to O(n) when the data is already nearly in order.",
      "Once data is sorted, you can search it with **binary search**: look at the middle, throw away the half that can't contain your value, and repeat. The `bisect` module does this in O(log n). `bisect_left(a, x)` returns the first position where `x` could be inserted and keep the list sorted, and `bisect_right` returns the last such position. They are equal when `x` isn't in the list.",
      "Note that `bisect` finds a *position*; it doesn't tell you whether the value is there. To check, test that the position is inside the list and that the item there equals your value. If the list isn't sorted, you get a wrong answer and no error.",
    ],
    simpleCode: py`
from bisect import bisect_left, bisect_right

# 1. sorted() returns a new list and leaves the original alone.
words = ["pear", "fig", "apple"]
print(sorted(words), words)

# 2. sort() changes the list and returns None.
result = words.sort(key=len)
print(result, words)

# 3. Two rules: oldest first, then name.
people = [("Cy", 30), ("Al", 25), ("Bo", 30)]
print(sorted(people, key=lambda person: (-person[1], person[0])))

# 4. bisect finds positions in a list that is already sorted.
marks = [50, 60, 60, 80]
left = bisect_left(marks, 60)
right = bisect_right(marks, 60)
print(left, right, right - left)

# 5. A position is not proof. Check the value too.
spot = bisect_left(marks, 70)
print(spot, spot < len(marks) and marks[spot] == 70)
`,
    simpleOutput: `['apple', 'fig', 'pear'] ['pear', 'fig', 'apple']
None ['fig', 'pear', 'apple']
[('Bo', 30), ('Cy', 30), ('Al', 25)]
1 3 2
3 False`,
    codeNotes: [
      "`sorted(words)` prints in alphabetical order, while `words` keeps its first order.",
      "`words.sort(key=len)` compares lengths 4, 3 and 5. The variable `result` is `None`, because the work happened inside `words`.",
      "The key `(-person[1], person[0])` puts age 30 before 25, because -30 is smaller than -25. Bo and Cy tie on age, so the name decides.",
      "`bisect_left` points at the first 60 (position 1), and `bisect_right` points just after the last one (position 3). The difference is how many 60s there are.",
      "70 isn't in the list, yet `bisect_left` still returns 3, the place where it would go. The comparison shows that a different value is there.",
    ],
    exampleNotes: [
      "The lambda returns `(number, letter)` for each item, so the number is compared first and the letter breaks ties.",
      "`B` and `C` both have 2, so they are ordered by letter. `A` comes last because 3 is larger, even though `A` is first in the alphabet.",
      "`sorted` returns a new list, so `items` itself would still be in its original order.",
      "`bisect_left([1, 3, 3, 8], 3)` returns 1, the position of the first 3. `bisect_right` would return 3 for the same input.",
    ],
    mistakes: [
      { text: "Storing the result of `list.sort()`. It returns `None`, so the variable loses your data.", wrong: `scores = scores.sort()`, right: `scores = sorted(scores)` },
      { text: "Using `reverse=True` when only one rule should be reversed. Here it also puts the names in Z to A order.", wrong: `sorted(rows, key=lambda r: (r.score, r.name), reverse=True)`, right: `sorted(rows, key=lambda r: (-r.score, r.name))` },
      { text: "Sorting numbers that are still text. Strings are compared character by character, so `\"10\"` comes before `\"9\"`.", wrong: `sorted(["9", "10", "2"])\n# ['10', '2', '9']`, right: `sorted(["9", "10", "2"], key=int)\n# ['2', '9', '10']` },
      { text: "Trusting `bisect` as a membership test. It always returns a position, even for a value that isn't in the list.", wrong: `found = bisect_left(a, x) < len(a)`, right: `i = bisect_left(a, x)\nfound = i < len(a) and a[i] == x` },
    ],
    takeaways: [
      "`sorted` returns a new list; `list.sort` changes the list and returns `None`.",
      "Return a tuple from the key for several rules, and negate a number to reverse one rule.",
      "The sort is stable, so equal keys keep their original order.",
      "`bisect` needs a sorted list and returns a position, not a yes or no.",
    ],
    interview: {
      question: "What does it mean that Python's sort is stable, and when is that useful?",
      answer: "Items with equal keys stay in the same relative order as in the input. That means ties are predictable, and I can sort in several passes: first by the least important rule, then by the most important one. It helps when one rule is descending and can't be negated, such as a string. I'd sort by name first, then by the other field with reverse=True, because reverse also keeps equal items in their original order.",
    },
    solutionNotes: [
      "The key is a tuple of two rules. `-entry[1]` negates the score, so 9 becomes -9 and comes before -5. High scores end up first.",
      "`entry[0].casefold()` is used only for comparing. It makes `Carl` sort between `bea` and names after it, instead of before every lowercase name. The names in the result keep their original case.",
      "`sam`, `SAM` and `Sam` with the same score have identical keys. Because the sort is stable, they stay in input order without a third rule.",
      "`sorted` builds a new list, so the input isn't changed. For an empty input it returns a new empty list.",
    ],
  },
  "heapq": {
    level: "Intermediate",
    analogy: "In a hospital waiting room, staff need to know who should be seen next. They don't need a full ranking of everyone waiting. A heap works like that: it always knows the smallest item and does only enough ordering to find the next one when that item leaves.",
    explain: [
      "Suppose items keep arriving and you repeatedly need the smallest one. Sorting again after every arrival repeats a lot of work. A **heap** keeps the smallest item ready at all times and does a small repair after each change. A **priority queue** is a queue where the most important item leaves first, and a heap is the usual way to build one.",
      "Python's `heapq` module works on an ordinary list. It keeps one rule: every item is less than or equal to its two children, where the children of position `i` are at `2i + 1` and `2i + 2`. This guarantees that `heap[0]` is the smallest. It does *not* mean the rest is sorted, so don't read a heap from left to right and expect order.",
      "The costs follow from that shape. Looking at `heap[0]` is O(1). `heappush` and `heappop` move one item along a single path in the tree, so they are O(log n). `heapify(items)` turns an existing list into a heap in place in O(n), which is cheaper than pushing the items one by one.",
      "`heapq` is traditionally a **min-heap**: smallest first. To get the largest first, store negated numbers and negate again when you take them out. Python 3.14 added separate max-heap functions such as `heappush_max`, but negating works in every version.",
      "To store more than a number, push tuples such as `(priority, order, item)`. Tuples are compared from left to right. If two priorities are equal, Python compares the next field, and that raises a `TypeError` for things that have no order, such as two dictionaries. A unique counter in the second place settles every tie before the item is ever compared, and it also keeps equal priorities in arrival order.",
      "Heaps suit problems that ask for \"the k best\" or \"the next one\". For the `k` largest of `n` numbers, keep a min-heap of size `k`: its smallest item is the weakest of your current best, so that is the one to drop. This takes O(n log k) time and O(k) memory. Dijkstra's shortest path uses a heap in a similar way, to choose the nearest place next.",
    ],
    simpleCode: py`
import heapq

# 1. heap[0] is the smallest. The rest is not fully sorted.
heap = []
for number in [7, 2, 9, 4]:
    heapq.heappush(heap, number)
print(heap[0], heap)

# 2. Popping again and again gives the items in order.
print([heapq.heappop(heap) for _ in range(len(heap))])

# 3. Largest first: push negated numbers.
biggest = []
for number in [7, 2, 9]:
    heapq.heappush(biggest, -number)
print(-heapq.heappop(biggest))

# 4. (priority, order, item): the order number settles ties.
tasks = [(2, 0, {"do": "email"}), (1, 1, {"do": "call"}), (1, 2, {"do": "lunch"})]
heapq.heapify(tasks)
while tasks:
    priority, order, task = heapq.heappop(tasks)
    print(priority, task["do"])
`,
    simpleOutput: `2 [2, 4, 9, 7]
[2, 4, 7, 9]
9
1 call
1 lunch
2 email`,
    codeNotes: [
      "The heap prints as `[2, 4, 9, 7]`. The smallest is at the front, but 9 comes before 7, so the list isn't sorted.",
      "Each `heappop` removes the current smallest, so popping until the heap is empty gives sorted output.",
      "Pushing `-9` makes 9 the \"smallest\" stored value. The minus sign in front of `heappop` turns it back into 9.",
      "`call` and `lunch` both have priority 1. The order numbers 1 and 2 decide, so Python never has to compare the dictionaries.",
    ],
    exampleNotes: [
      "`heapq.heapify(heap)` rearranges the list in place in O(n) and returns `None`. After it, `heap[0]` is 1.",
      "`heappush(heap, 2)` adds 2 and moves it to a valid position, in O(log n).",
      "The first `heappop` returns 1 and the second returns 2. The 2 arrived last, yet it leaves second, because a heap orders by value and not by arrival.",
      "The arguments of `print` are worked out from left to right, so the two pops happen in the order you read them.",
    ],
    mistakes: [
      { text: "Reading a heap as if it were sorted. Only position 0 is guaranteed. Pop the items, or use `nsmallest`.", wrong: `top_three = heap[:3]`, right: `top_three = heapq.nsmallest(3, heap)` },
      { text: "Calling `append` on a list you use as a heap. The new item isn't moved into place, so `heap[0]` may be wrong.", wrong: `heap.append(1)`, right: `heapq.heappush(heap, 1)` },
      { text: "Pushing `(priority, dict)`. It works until two priorities are equal, and then Python tries to compare the dictionaries and raises a `TypeError`.", wrong: `heapq.heappush(heap, (priority, job))`, right: `# counter = itertools.count()\nheapq.heappush(heap, (priority, next(counter), job))` },
      { text: "Popping from an empty heap. It raises an `IndexError`, so check that the heap has items first.", wrong: `job = heapq.heappop(heap)`, right: `job = heapq.heappop(heap) if heap else None` },
    ],
    takeaways: [
      "`heap[0]` is the smallest item; the rest is only partly ordered.",
      "Push and pop are O(log n), and `heapify` is O(n).",
      "Negate numbers to take the largest first.",
      "Add a unique counter to the tuple so ties never compare the items.",
      "For the top k of n items, a min-heap of size k takes O(n log k).",
    ],
    interview: {
      question: "How would you find the k largest numbers in a stream that is too big to keep in memory?",
      answer: "I'd keep a min-heap of at most k numbers. For each new number I push it, and if the heap grows past k I pop the smallest, so what remains is always the k largest seen so far. Each step is O(log k), so the total is O(n log k) time and O(k) memory. A min-heap is the right choice because the item I need to remove quickly is the weakest of the current best.",
    },
    solutionNotes: [
      "Each heap entry is `(-urgency, position, name)`. Negating the urgency puts the most urgent job first in a min-heap.",
      "`position` comes from `enumerate`, so it is unique. It keeps equal-urgency jobs in their given order. Because only the name is stored, the `details` dictionaries are never compared either.",
      "The list comprehension builds a new list, so `heapify` rearranges that one and `jobs` stays untouched.",
      "`range(min(n, len(heap)))` limits the pops. If `n` is too large, it stops when the heap is empty; if `n` is 0, it doesn't pop at all.",
      "`heappop(heap)[2]` takes the name out of the tuple. Building the heap costs O(m) for `m` jobs, and each pop costs O(log m), which beats a full sort when `n` is small.",
    ],
  },
};
