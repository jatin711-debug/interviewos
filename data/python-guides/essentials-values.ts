import type { PyGuide } from "./types";

const py = (strings: TemplateStringsArray, ...values: unknown[]) => String.raw(strings, ...values).replace(/^\n/, "");

export const VALUES_GUIDE: Record<string, PyGuide> = {
  "values": {
    level: "Beginner",
    analogy: "Think of a luggage tag. The tag is not the suitcase; it only tells you which suitcase you mean. You can move the tag to a different suitcase, or tie two tags to the same one. A Python variable is the tag, and the value is the suitcase.",
    explain: [
      "A **value** is a piece of data, such as `7`, `2.5` or `\"hello\"`. Every value has a **type**, which decides what you can do with it. Four types cover most beginner code: `int` for whole numbers, `float` for numbers with a decimal point, `str` for text, and `bool` for `True` or `False`.",
      "A **variable** is a name that points to a value. `count = 7` means \"let the name `count` refer to the value 7\". The type belongs to the value, not to the name, so writing `count = \"seven\"` afterwards is legal. It is usually a bad idea though, because readers expect a name to keep meaning the same kind of thing.",
      "An **expression** is anything Python can work out to produce a value: `count * 2.5`, `len(\"hello\")`, or just `7`. Python works out the right-hand side of `=` first, and only then points the name at the result. That is why `count = count + 1` makes sense: read the old value, add one, then move the name to the new value.",
      "Text that looks like a number is still text. `\"7\"` is a `str`, so `\"7\" * 2` gives `\"77\"` and `\"7\" + 2` is an error. Python will not guess which one you meant. Data from a user, a file or a web request usually arrives as text, so you **convert** it yourself with `int(...)` or `float(...)`. If the text isn't a valid number, the conversion raises a `ValueError`.",
      "`None` is a special value meaning \"there is nothing here\". It is not the same as `0` or an empty string, which are real values. A discount of `0` says \"we checked, and there is no discount\"; a discount of `None` says \"we don't have one recorded\".",
      "To compare values, use `==`, which asks \"are these equal?\". The keyword `is` asks a different question: \"are these the very same object?\". There is only ever one `None` object, so the normal way to test for it is `x is None`. For numbers and text, always use `==`.",
    ],
    simpleCode: py`
# 1. A name points to a value, and the value has a type.
age = 30
print(age, type(age).__name__)

# 2. The right side is worked out first, then the name moves.
age = age + 1
print(age)

# 3. Text that looks like a number is still text.
typed = "30"
print(typed * 2)          # repeats the text
print(int(typed) * 2)     # converts first, then does arithmetic

# 4. None means "no value"; it is not zero.
discount = None
print(discount == 0)
print(discount is None)
`,
    simpleOutput: `30 int
31
3030
60
False
True`,
    codeNotes: [
      "`age = 30` creates the name `age` and points it at the integer 30. `type(age).__name__` asks the value what type it is, and prints `int`.",
      "`age = age + 1` works out `30 + 1` first. The name `age` then points at the new value, 31.",
      "`typed * 2` repeats the text because `typed` is a string. `int(typed) * 2` gives 60 because the text became a number before the multiplication.",
      "`discount == 0` is `False`, because \"no value\" is different from zero. `discount is None` is the standard way to check for a missing value.",
    ],
    exampleNotes: [
      "`count_text` holds text. `int(count_text)` creates a new integer, 7. The original string is unchanged, and both names stay usable.",
      "`count * price` multiplies an `int` by a `float`. Python gives back a `float`, 17.5.",
      "In the f-string, `{total:.2f}` means \"show `total` with exactly two digits after the decimal point\", so 17.5 prints as `17.50`. Only the printed text changes, not the number.",
      "The second `print` shows that the text and the number really are different types: `str` and `int`.",
      "The last line prints two answers: `count == 7` compares values, and `discount is None` checks for a missing value.",
    ],
    mistakes: [
      { text: "Doing arithmetic on input before converting it. `input()` always returns text, even when the user types digits, so this raises a `TypeError`.", wrong: `age = input("Age? ")\nprint(age + 1)`, right: `age = int(input("Age? "))\nprint(age + 1)` },
      { text: "Calling `int` on text with a decimal point. `int(\"2.50\")` raises a `ValueError`, because `int` only accepts whole-number text. Use `float` for prices and measurements.", wrong: `price = int("2.50")`, right: `price = float("2.50")` },
      { text: "Using `is` to compare numbers or text. It checks whether two names point to the same object, which can be `False` even when the values are equal.", wrong: `if count is 1000:\n    ...`, right: `if count == 1000:\n    ...` },
    ],
    takeaways: [
      "A name points to a value; the type belongs to the value.",
      "Python never turns text into a number for you. Use `int()` or `float()`, and expect a `ValueError` for bad text.",
      "Use `==` to compare values, and `is None` to check for a missing one.",
      "`None`, `0` and `\"\"` mean different things.",
    ],
    interview: {
      question: "Is Python strongly typed or dynamically typed?",
      answer: "Both; they describe different things. It is dynamically typed because types belong to values and are checked while the program runs, so a name can point to an int now and a string later. It is strongly typed because it won't silently mix unrelated types: \"7\" + 2 raises a TypeError instead of guessing.",
    },
    solutionNotes: [
      "`quantity.strip()` removes spaces around the text, then `int(...)` converts it. The price gets the same treatment with `float(...)` because it can have a decimal part.",
      "Blank text needs no special case: `int(\"\")` already raises a `ValueError`, just like `int(\"abc\")`.",
      "Both conversions sit inside one `try`, so if either fails, `except ValueError` returns `None`.",
      "`round(count * price, 2)` returns a number rounded to two decimal places. It returns a number, not formatted text, so the caller can keep calculating with it.",
    ],
  },
};
