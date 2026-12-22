import type { PyGuide } from "./types";

const py = (strings: TemplateStringsArray, ...values: unknown[]) => String.raw(strings, ...values).replace(/^\n/, "");

export const PYDANTIC_GUIDES: Record<string, PyGuide> = {
  "pydantic-models": {
    level: "Intermediate",
    analogy: "Think of the check-in desk at an airport. Staff compare each passenger with a fixed list of requirements, fix small things such as a missing bag tag, and turn away anyone who doesn't qualify, saying why. Past the desk, nobody has to ask again. A Pydantic model is that desk for your data.",
    explain: [
      "Data from a web request, a file or a queue can contain anything. You could check each field by hand with `isinstance` and `if`, but that code is long, and it is easy to miss a case. **Pydantic** is a library that does the checking for you, based on type hints. It isn't part of Python, so you install it with pip. This course uses version 2.",
      "You describe the data as a class that inherits from `BaseModel`. Each annotated name is a **field**. `retries: int = 0` means the field is an integer and may be left out; `name: str` has no default, so it is required. In an ordinary class, hints are only notes. Here, Pydantic reads them and enforces them.",
      "You create an instance with `Event(name=\"email\")`, or from a dictionary with `Event.model_validate(data)`. For JSON text there is `Event.model_validate_json(text)`. Either you get a finished object whose supplied fields passed every check, or you get an exception. You never get a half-valid object.",
      "By default Pydantic also **coerces**, which means it converts a value when the meaning is clear. For an `int` field, `\"2\"` becomes 2, and so does 2.0. But `2.5` and `\"many\"` are refused, because converting them would lose or invent information. An `int` is not turned into a `str` either. This default is called **lax mode**.",
      "When something is wrong, Pydantic raises a `ValidationError`. It collects all the problems instead of stopping at the first. `error.errors()` returns a list of dictionaries, where `loc` is a tuple saying where the problem is, `type` is a short code, and `msg` is a sentence for people.",
      "Going the other way, `model_dump()` turns a model into a dictionary, and `model_dump_json()` turns it into JSON text. One limit to know: by default the checks run when the object is created. Assigning a bad value to a field later is not checked, unless you turn on `validate_assignment` in the model's config.",
    ],
    simpleCode: py`
from pydantic import BaseModel, ValidationError

class Book(BaseModel):
    title: str                    # required
    pages: int                    # required
    lent_to: str | None = None    # may be left out

# 1. Good data: "412" is converted to the number 412.
book = Book.model_validate({"title": "Dune", "pages": "412"})
print(repr(book))
print(book.pages + 1)

# 2. Back out to JSON text.
print(book.model_dump_json())

# 3. Bad data: every problem is reported at once.
try:
    Book.model_validate({"pages": "many"})
except ValidationError as error:
    for detail in error.errors():
        print(detail["loc"], detail["type"])
`,
    simpleOutput: `Book(title='Dune', pages=412, lent_to=None)
413
{"title":"Dune","pages":412,"lent_to":null}
('title',) missing
('pages',) int_parsing`,
    simpleRuntime: "pydantic",
    codeNotes: [
      "`title` and `pages` have no default, so they are required. `lent_to` can be text or `None`, and the `= None` is what makes it possible to leave out.",
      "`model_validate` receives `\"412\"` as text and stores the integer 412. That is why `book.pages + 1` prints 413.",
      "`model_dump_json()` writes `lent_to` as `null`, because JSON has no `None`.",
      "The last input has two problems, and both are reported. `loc` names the field, and `type` says whether it was missing or could not be read as an integer.",
    ],
    exampleNotes: [
      "`Event` declares two fields: `name` is required, and `retries` falls back to 0.",
      "The input has `\"retries\": \"2\"`, which is text. `model_validate` converts it, so the first line prints `2 int`.",
      "`event.retries` is an attribute, not a dictionary key. Your editor can complete it and spot a misspelling.",
      "`model_dump()` returns a plain dictionary with the converted values, so `retries` is the number 2, not the text.",
    ],
    mistakes: [
      { text: "Thinking that `str | None` makes a field optional to provide. It only allows the value `None`. Without a default, leaving the field out is still an error.", wrong: `class User(BaseModel):\n    nickname: str | None`, right: `class User(BaseModel):\n    nickname: str | None = None` },
      { text: "Passing a dictionary straight to the constructor. A model takes keyword arguments, so this raises a `TypeError`.", wrong: `event = Event({"name": "email"})`, right: `event = Event.model_validate({"name": "email"})` },
      { text: "Using the version 1 names you find in older tutorials. In version 2, `parse_obj` and `dict` are deprecated in favour of names that start with `model_`.", wrong: `event = Event.parse_obj(data)\nprint(event.dict())`, right: `event = Event.model_validate(data)\nprint(event.model_dump())` },
    ],
    takeaways: [
      "A `BaseModel` turns type hints into checks that run when the object is created.",
      "Lax mode converts `\"2\"` to 2, but refuses `\"many\"` and 2.5 for an `int`.",
      "No default means required, even for `str | None`.",
      "A `ValidationError` lists every problem, with its location in `loc`.",
    ],
    interview: {
      question: "What does Pydantic give you that a dataclass does not?",
      answer: "Runtime validation. A standard dataclass stores whatever you pass and ignores the type hints. A Pydantic model checks each value against its hint, converts it where that's safe, and raises one error listing every bad field with its location. It also handles JSON and can produce a JSON schema. I use Pydantic at the edges, for requests and config, and plain dataclasses for internal data that I already trust, because validation has a cost.",
    },
    solutionNotes: [
      "`id` and `customer` have no default, so they are required. `quantity` and `notes` have defaults, so a row can leave them out.",
      "The `try` is inside the loop. A bad row raises, is recorded, and the loop goes on to the next row. With the `try` outside, one bad row would end the whole job.",
      "`error.errors()` has one entry for each failing field. `detail[\"loc\"]` is a tuple such as `(\"quantity\",)`, and `[0]` takes the field name from it.",
      "`errors.extend(...)` adds several pairs at once, which matters when one row has more than one problem.",
      "With no rows, the loop never runs and both lists stay empty. If a row weren't a dictionary at all, `loc` would be an empty tuple and `[0]` would fail; the prompt rules that out.",
    ],
  },
  "pydantic-fields": {
    level: "Intermediate",
    analogy: "Think of a parcel counter with a size limit. A label saying \"box\" isn't enough; the box must also fit between a smallest and a largest size. One clerk will retype a scruffy label for you, while a stricter clerk hands it back. Constraints are the size limits, and strict mode is the stricter clerk.",
    explain: [
      "A type alone is often too loose. `priority: int` accepts 0, -7 and a million, but your program may only support 1 to 5. A **constraint** is an extra rule on a field's value, and Pydantic lets you state it right next to the field instead of in a separate `if`.",
      "You add constraints with `Field(...)`. For numbers, `ge` means greater than or equal, `le` means less than or equal, and `gt` and `lt` are the versions that leave out the limit itself. For text and lists there are `min_length` and `max_length`. The type is handled first, then the constraint, so in the default lax mode `\"9\"` becomes 9 and is then compared with the limit.",
      "Whether a field is required depends only on whether it has a default. `Field(ge=1)` is still required. `Field(default=3, ge=1)` is not. A type of `str | None` says that `None` is an allowed value; it doesn't give the field a default, so it must still be provided.",
      "Sometimes every object needs a newly made default, such as an empty list, a new id or the current time. `Field(default_factory=list)` calls `list()` for each object that needs it. Pydantic does copy a plain `[]` default for you, unlike a normal class or function, but the factory shows your intent and also works for values that must be created fresh.",
      "The settings in `model_config = ConfigDict(...)` apply to the whole model. With `strict=True`, Pydantic mostly stops converting, so `\"2\"` is refused for an `int` field. With `extra=\"forbid\"`, an unknown field is an error. The default is to ignore unknown fields silently, so a misspelled `priorty` would vanish and the default would be used in its place.",
      "Which mode is right depends on the source. Values from query strings and environment variables are always text, so lax mode fits. An internal API that should send real numbers can be strict, so mistakes show early. Strict mode is a little softer for JSON text, because JSON has no date type: `model_validate_json` accepts `\"2025-01-01\"` for a `date`, while `model_validate` refuses the same string.",
    ],
    simpleCode: py`
from pydantic import BaseModel, ConfigDict, Field, ValidationError

class Loose(BaseModel):
    seats: int = Field(ge=1, le=4)

class Strict(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid")
    seats: int = Field(ge=1, le=4)

class Guest(BaseModel):
    nickname: str | None          # None is allowed, but still required

def attempt(model, **data):
    try:
        print("ok:", model(**data))
    except ValidationError as error:
        first = error.errors()[0]
        print("no:", first["loc"], first["type"])

attempt(Loose, seats="2")               # converted
attempt(Loose, seats=9)                 # over the limit
attempt(Loose, seats=2, color="red")    # extra field ignored

attempt(Strict, seats="2")              # no conversion
attempt(Strict, seats=2, color="red")   # extra field refused

attempt(Guest)
attempt(Guest, nickname=None)
`,
    simpleOutput: `ok: seats=2
no: ('seats',) less_than_equal
ok: seats=2
no: ('seats',) int_type
no: ('color',) extra_forbidden
no: ('nickname',) missing
ok: nickname=None`,
    simpleRuntime: "pydantic",
    codeNotes: [
      "`Field(ge=1, le=4)` allows 1, 2, 3 and 4. There is no default, so `seats` is required in both models.",
      "`attempt` builds a model and prints either the result or the first error, so each call below shows one rule.",
      "`Loose` turns `\"2\"` into 2, refuses 9, and drops `color` without a word. The printed model doesn't show it at all.",
      "`Strict` refuses the text `\"2\"` with `int_type`, and refuses the unknown field with `extra_forbidden`.",
      "`Guest()` fails with `missing`, although `None` is an allowed value. Passing `nickname=None` works.",
    ],
    exampleNotes: [
      "`model_config` is a special name that Pydantic reads as settings. It isn't a field of the model.",
      "`priority: int = Field(ge=1, le=5)` has limits but no default, so every job must give a priority.",
      "`tags` uses `default_factory=list`, so `Job(priority=2)` gets its own empty list. `model_dump()` includes it in the output.",
      "`Job(priority=\"2\")` fails because of `strict=True`. In lax mode the same call would succeed and store 2.",
    ],
    mistakes: [
      { text: "Letting misspelled fields disappear. The default is to ignore unknown names, so a typo quietly gives you the default value.", wrong: `class Job(BaseModel):\n    priority: int = 3\n\nJob(priorty=1).priority  # 3`, right: `class Job(BaseModel):\n    model_config = ConfigDict(extra="forbid")\n    priority: int = 3` },
      { text: "Trusting a default to be checked. Pydantic doesn't validate defaults unless you ask, so this model happily stores 99. Choose a default inside your own limits.", wrong: `priority: int = Field(default=99, ge=1, le=5)`, right: `priority: int = Field(default=3, ge=1, le=5)` },
      { text: "Using strict mode for data that is always text. Environment variables and query strings never arrive as integers, so every request fails.", wrong: `class Query(BaseModel):\n    model_config = ConfigDict(strict=True)\n    page: int`, right: `class Query(BaseModel):\n    page: int = Field(default=1, ge=1)` },
    ],
    takeaways: [
      "`Field` holds the rules: `ge`, `le`, `gt`, `lt`, `min_length`, `max_length`.",
      "A default is what makes a field optional to provide, not `| None`.",
      "`strict=True` stops most conversions; `extra=\"forbid\"` catches typos.",
      "Defaults are not validated by default.",
    ],
    interview: {
      question: "When would you turn on strict mode in Pydantic?",
      answer: "When a wrong type means the sender has a bug that I want to see. For an internal service or a typed JSON API, accepting \"2\" for a number hides a mistake, so strict is a good fit. For query strings, forms or environment variables everything is text anyway, so I leave it lax. Separately, I often set extra to forbid on request models, because silently ignoring a misspelled field is worse than rejecting it.",
    },
    solutionNotes: [
      "`strict=True` makes Pydantic refuse `priority=\"2\"`. `name=12345` fails too, though that one would fail even in lax mode, because an `int` is never turned into a `str` by default.",
      "`extra=\"forbid\"` turns the unexpected `owner` into a `ValidationError`.",
      "`min_length=3, max_length=40` includes both ends, so names of exactly 3 and exactly 40 characters pass.",
      "`Field(default=3, ge=1, le=5)` makes the field optional to provide while keeping the limits for any value that is given.",
      "`default_factory=list` creates a new list for each job, so adding a tag to one job can't change another.",
    ],
  },
  "pydantic-validators": {
    level: "Intermediate",
    analogy: "Think of someone checking a paper application form. First they go line by line: is this a date, is this name filled in? Then they look at the form as a whole: does the end date come after the start date? You can't do the second check by looking at one line. Field validators check lines, and model validators check the form.",
    explain: [
      "Types and constraints cover simple rules, such as \"an integer from 1 to 5\". Real rules are often more particular: a city can't be only spaces, or a check-out date must come after the check-in date. A **validator** is a method you add to a model for a rule like that. Pydantic calls it for you during validation.",
      "A **field validator** looks at one field. You mark a class method with `@field_validator(\"city\")`. By default it runs after Pydantic has converted the value to the right type, so for a `str` field you know you have text. You can change the value as well as check it, which is a good way to tidy input, such as stripping spaces.",
      "Two rules matter. Return the value, because whatever you return is what gets stored. If you forget, the field becomes `None`. And report a problem by raising `ValueError`. Pydantic catches it and adds it to the `ValidationError` with the field's location. A `TypeError` is not caught, so it escapes as an ordinary crash.",
      "A **model validator** with `mode=\"after\"` runs once all the fields are done, so it can compare them through `self`. It must return `self`. If any field failed, it doesn't run at all, which means you never compare dates that don't exist.",
      "Models can contain other models. If `Stay` has a field `address: Address`, then a nested dictionary is checked against `Address`, with all of its validators. An error inside gets a path as its location: `(\"address\", \"city\")` means the `city` field inside `address`. An API can use that path to highlight the right box on a form.",
      "Keep validators predictable: the same input should always give the same answer. Don't call a database or a network from one, because creating a simple object would become slow and could fail for unrelated reasons. A question like \"is this username taken?\" belongs in your application code, after the shape of the data has been checked.",
    ],
    simpleCode: py`
from pydantic import BaseModel, ValidationError, field_validator, model_validator

class Slot(BaseModel):
    start: int
    end: int

    @field_validator("start", "end")     # one field at a time
    @classmethod
    def within_day(cls, hour: int) -> int:
        if not 0 <= hour <= 24:
            raise ValueError("hour must be 0 to 24")
        return hour                      # this value is stored

    @model_validator(mode="after")       # all fields together
    def in_order(self):
        if self.end <= self.start:
            raise ValueError("end must be after start")
        return self

class Meeting(BaseModel):
    title: str
    slot: Slot                           # a model inside a model

def report(start, end):
    data = {"title": "Demo", "slot": {"start": start, "end": end}}
    try:
        print(Meeting.model_validate(data).slot)
    except ValidationError as error:
        for detail in error.errors():
            print(detail["loc"], detail["msg"])

report("9", 10)
report(9, 99)
report(10, 9)
`,
    simpleOutput: `start=9 end=10
('slot', 'end') Value error, hour must be 0 to 24
('slot',) Value error, end must be after start`,
    simpleRuntime: "pydantic",
    codeNotes: [
      "`@field_validator(\"start\", \"end\")` uses one method for two fields. It is called once for each, and it receives an `int` because the type was handled first.",
      "`in_order` needs both values, so it is a model validator. It reads them from `self` and returns `self`.",
      "`report(\"9\", 10)` passes: the text becomes 9, and both rules hold.",
      "`report(9, 99)` fails in the field validator, so the location is `('slot', 'end')`. The model validator doesn't run.",
      "`report(10, 9)` has two good hours in the wrong order. That error belongs to the whole slot, so its location is `('slot',)`.",
    ],
    exampleNotes: [
      "`@field_validator(\"name\")` connects `clean_name` to the `name` field. `@classmethod` goes under it, because the check runs before the `User` object exists. That is why the first parameter is `cls`.",
      "`value.strip()` runs before the blank check, so a name made only of spaces is also rejected.",
      "`return value` sends back the cleaned text, and that is what the model stores.",
      "`Request` has a field of type `User`. The inner dictionary is validated as a `User`, including the validator.",
      "The input name has spaces around it, and the output is `Ada` without them.",
    ],
    mistakes: [
      { text: "Forgetting to return the value. The method returns `None`, and Pydantic stores that without an error.", wrong: `@field_validator("name")\n@classmethod\ndef clean(cls, value: str) -> str:\n    value.strip()`, right: `@field_validator("name")\n@classmethod\ndef clean(cls, value: str) -> str:\n    return value.strip()` },
      { text: "Raising `TypeError` for bad data. Pydantic lets it through as a crash, so code that catches `ValidationError` misses it. Raise `ValueError` with a clear message, and Pydantic will add the location.", wrong: `if not value:\n    raise TypeError("blank")`, right: `if not value:\n    raise ValueError("name cannot be blank")` },
      { text: "Expecting a field validator to run on a default. It runs only on values that were provided, so this field can stay blank. Leave the default out if a real value is needed.", wrong: `class User(BaseModel):\n    name: str = ""  # clean_name never sees it`, right: `class User(BaseModel):\n    name: str  # must be provided, so it is checked` },
    ],
    takeaways: [
      "Field validators check or clean one field; model validators compare several.",
      "Always return the value, or `self` for an after-mode model validator.",
      "Raise `ValueError`, and Pydantic adds the location.",
      "Nested models are validated too, and `loc` gives the full path.",
    ],
    interview: {
      question: "How would you validate a rule that involves two fields, such as an end date after a start date?",
      answer: "I'd use a model validator in after mode. By then every field has been parsed and checked, so both are real date objects and I can compare them on self. If the rule fails I raise ValueError, and otherwise I return self. If one of the dates was invalid, the validator doesn't run, so I don't need to guard against that. A field validator is the wrong tool, because it is meant to look at one value.",
    },
    solutionNotes: [
      "`strip_city` strips first and checks second, so `\"   \"` becomes empty and is rejected. A valid city is stored without the extra spaces.",
      "`normalize_postcode` never rejects anything. It removes every space and upper-cases the letters, so `sw1a 1aa` is stored as `SW1A1AA`.",
      "`address: Address` makes Pydantic validate the nested dictionary. That is what gives the blank city the location `(\"address\", \"city\")`; no extra code is needed.",
      "`check_in: date` accepts ISO text such as `\"2025-05-01\"` and stores a real `date`. Comparing dates is then correct by calendar order.",
      "`self.check_out <= self.check_in` rejects equal dates as well as reversed ones, because the prompt asks for check-out to be after check-in.",
    ],
  },
};
