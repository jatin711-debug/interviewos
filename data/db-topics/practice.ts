import type { DBTopic } from "../databases";

const src = (strings: TemplateStringsArray, ...values: unknown[]) => String.raw(strings, ...values).replace(/^\n/, "");

export const PRACTICE_TOPICS: DBTopic[] = [
  {
    id: "indexes-query-plans",
    category: "Performance",
    title: "Indexes and query plans",
    summary:
      "How an index lets the database skip most of a table, why column order matters, and how to read the plan to see whether the index is used.",
    guide: {
      level: "Beginner",
      analogy:
        "The index at the back of a book lists topics in alphabetical order with page numbers. You find the word quickly, then turn to the page. Without it you would read every page. But somebody has to keep the index up to date, and it only helps with the words it is sorted by.",
      explain: [
        "Without help, a database answers `WHERE customer_id = 7` by reading every row and checking it. That is a **full table scan**. It is fine for a small table and slow for a large one.",
        "An **index** is a separate, sorted structure, usually a B-tree. It holds the values of one or more columns, and for each a pointer to the row. Because it is sorted, the database can jump to the right place instead of reading everything.",
        "A **composite index** covers several columns in a fixed order. An index on `(customer_id, created)` is sorted by customer first, and by date within each customer. It is excellent for one customer's orders by date. It is a poor fit for finding a date across all customers, because those entries are spread over the whole index.",
        "Indexes have a price. Every insert, delete and many updates must change them too, and they use disk and memory. Add one because a real query needs it, not just in case.",
        "The **query planner** is the part of the database that decides how to run a query. It estimates the cost of several ways and picks the cheapest. The result is the **query plan**, and `EXPLAIN` shows it. Reading the plan is how you find out whether an index is used.",
      ],
      example: {
        title: "The same table with and without a useful index",
        language: "sql",
        code: src`
CREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, created TEXT, total INTEGER);

WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 1000)
INSERT INTO orders
SELECT i, i % 50, date('2026-01-01', '+' || (i % 300) || ' days'), i % 90 FROM n;

-- 1. No index yet: every row is read.
EXPLAIN QUERY PLAN SELECT * FROM orders WHERE customer_id = 7;

CREATE INDEX orders_by_customer ON orders (customer_id, created);

-- 2. Jump to customer 7. The rows are already in date order.
EXPLAIN QUERY PLAN SELECT * FROM orders WHERE customer_id = 7 ORDER BY created DESC LIMIT 3;

-- 3. The index can't give this order, so a sort step is added.
EXPLAIN QUERY PLAN SELECT * FROM orders WHERE customer_id = 7 ORDER BY total;

-- 4. Only the second column of the index is used in the filter.
EXPLAIN QUERY PLAN SELECT * FROM orders WHERE created = '2026-02-01';

-- 5. A calculation hides the indexed column.
EXPLAIN QUERY PLAN SELECT * FROM orders WHERE customer_id + 0 = 7;

-- 6. Everything the query needs is in the index.
EXPLAIN QUERY PLAN SELECT created FROM orders WHERE customer_id = 7;
`,
        output: `id | parent | notused | detail
2 | 0 | 216 | SCAN orders

id | parent | notused | detail
5 | 0 | 63 | SEARCH orders USING INDEX orders_by_customer (customer_id=?)

id | parent | notused | detail
4 | 0 | 63 | SEARCH orders USING INDEX orders_by_customer (customer_id=?)
16 | 0 | 0 | USE TEMP B-TREE FOR ORDER BY

id | parent | notused | detail
2 | 0 | 216 | SCAN orders

id | parent | notused | detail
2 | 0 | 216 | SCAN orders

id | parent | notused | detail
2 | 0 | 56 | SEARCH orders USING COVERING INDEX orders_by_customer (customer_id=?)`,
        notes: [
          "This runs on SQLite. Read the `detail` column: `SCAN` means reading everything, and `SEARCH` means jumping to the matching part.",
          "Plan 2 uses the index for the filter and for the order, so there is no sort step. Plan 3 needs one, shown as `USE TEMP B-TREE FOR ORDER BY`.",
          "Plan 4 scans the table, because the filter skips the first column of the index.",
          "Plan 5 also scans. The index stores `customer_id`, not `customer_id + 0`.",
          "Plan 6 says `COVERING INDEX`: the query is answered from the index without visiting the table.",
          "PostgreSQL's `EXPLAIN` looks different: it shows names such as `Seq Scan` and `Index Scan`, with estimated costs and row counts.",
        ],
      },
      mistakes: [
        "Wrapping an indexed column in a function, such as `WHERE lower(email) = ...`. A plain index on `email` can't be used to jump to the value. Create an index on `lower(email)` instead.",
        "Assuming the planner is wrong when it ignores an index. If a query needs a large part of the table, reading the table in order is often cheaper than jumping back and forth.",
        "Creating one index per column and expecting it to match a composite index. Databases can combine separate indexes, but one index in the right order usually does less work.",
      ],
      takeaways: [
        "An index trades slower writes and more space for faster reads.",
        "In a composite index, put columns compared with `=` first, then the range or sort column.",
        "Keep the indexed column alone on its side of the comparison.",
        "Check with `EXPLAIN`; don't guess.",
      ],
    },
    deepDive: [
      "Selectivity: this is how much a condition narrows the result. An email address picks one row, so an index helps a lot. A status that matches half the table does not.",
      "Partial index: PostgreSQL and SQLite can index only some rows, such as `WHERE status = 'pending'`. It stays small and serves queries that look for exactly those rows.",
      "Covering index: when the index contains every column a query needs, the table can be skipped. PostgreSQL calls this an index-only scan. It may still visit pages that vacuum has not marked as visible to everyone. `INCLUDE (total)` adds a column to the leaves without making it part of the sort order.",
      "Skipping the first column: this isn't always a full table scan. A planner may read the whole index if that is cheaper, and PostgreSQL 18 can jump between values of the first column (a skip scan) when there are few of them. Don't design for it.",
      "EXPLAIN ANALYZE: in PostgreSQL, plain `EXPLAIN` only estimates. `EXPLAIN ANALYZE` runs the query and shows real row counts and times. Take care with `UPDATE` and `DELETE`, because they really happen.",
      "Wrong estimates: the planner relies on statistics about the data. If estimated and actual row counts are far apart, refresh them with `ANALYZE`.",
      "Foreign keys: PostgreSQL does not create an index on the referencing column. Without one, deleting a parent row scans the child table. MySQL's InnoDB does create one.",
    ],
    tradeOffTable: [
      { dimension: "Finding a few rows", optionA: "Index: jumps to them", optionB: "Full scan: reads every row" },
      { dimension: "Returning most rows", optionA: "Index: many separate visits to the table", optionB: "Full scan: one pass in order, often cheaper" },
      { dimension: "Inserting a row", optionA: "Index: each index needs an entry as well", optionB: "No index: only the table is written" },
    ],
    interviewQuestions: [
      {
        question: "A query has become slow in production. How would you investigate?",
        answer:
          "First I'd find the exact query and its parameters, from the slow query log or a tool such as pg_stat_statements. Then I'd run EXPLAIN ANALYZE, on a copy if it changes data. I look for a full scan that returns few rows, a big sort, a loop that runs many times, or estimates far from the real row counts. If the filter has no useful index, I'd design one with equality columns first and the range or sort column after. If the estimates are wrong, I'd refresh the statistics. I'd also ask whether the query returns more than it needs. An index speeds this query up but slows every write, so I'd check the write load before adding it.",
      },
      {
        question: "For a query filtering by customer and sorting by date, which index would you create?",
        answer:
          "A composite index on customer_id, then created_at. The database jumps to that customer's entries and finds them already in date order, so it can stop after the first page of results without sorting. The other order, date first, would mix all customers together, and the database would have to read many entries that don't match. This index also serves queries that filter by customer alone, so a separate index on customer_id is usually unnecessary. If the query needs only one more small column, I might include it so that the table isn't visited at all. The trade-off is a larger index and a bit more work for each insert.",
      },
    ],
  },
  {
    id: "normalization-schema-design",
    category: "Data modeling",
    title: "Normalization and schema design",
    summary:
      "How to divide data into tables so that each fact is stored once, how constraints protect it, and when storing a copy on purpose makes sense.",
    guide: {
      level: "Beginner",
      analogy:
        "If you write a friend's address on every page of a notebook, moving house means correcting every page, and you will miss one. If the address is in one address book and the other pages just say \"see Ana\", there is one place to fix.",
      explain: [
        "A **schema** is the design of your tables: the columns, their types, and how tables refer to each other. A good schema makes wrong data hard to store.",
        "**Normalization** means arranging tables so that each fact is stored in one place. Suppose every order row repeats the customer's city. Changing the city means changing many rows, and if one is missed the database contradicts itself. That is an **update anomaly**.",
        "The fix is to split the data. Customers go in one table with a **primary key**, a column that identifies each row. Orders store only that key. A column that points to another table's key is a **foreign key**, and a **join** puts the pieces back together when you read.",
        "A useful question for each column is: \"what does this describe?\" In an orders table, the order date describes the order. The customer's city describes the customer, so it belongs elsewhere.",
        "**Denormalization** is storing a copy on purpose, usually to avoid a costly join or calculation. It can be a good choice, but you now have to keep the copy correct. Start normalized, and add copies when you have measured a problem.",
      ],
      example: {
        title: "An update anomaly, then a design that prevents it",
        language: "sql",
        code: src`
-- 1. One wide table: Ana's city is stored with every order.
CREATE TABLE flat_orders (id INTEGER PRIMARY KEY, customer TEXT, city TEXT, product TEXT, price INTEGER);
INSERT INTO flat_orders VALUES (1, 'Ana', 'Lisbon', 'lamp', 40), (2, 'Ana', 'Lisbon', 'desk', 200);
UPDATE flat_orders SET city = 'Porto' WHERE id = 2;     -- one row was missed
SELECT DISTINCT customer, city FROM flat_orders;

-- 2. Each fact has one home, and the rules are declared.
CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT NOT NULL, city TEXT NOT NULL);
CREATE TABLE products (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE, price INTEGER NOT NULL CHECK (price >= 0));
CREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL REFERENCES customers(id));
CREATE TABLE order_items (
  order_id INTEGER NOT NULL REFERENCES orders(id),
  product_id INTEGER NOT NULL REFERENCES products(id),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price INTEGER NOT NULL,                          -- the price on that day
  PRIMARY KEY (order_id, product_id)
);
INSERT INTO customers VALUES (1, 'Ana', 'Lisbon');
INSERT INTO products VALUES (1, 'lamp', 40), (2, 'desk', 200);
INSERT INTO orders VALUES (1, 1), (2, 1);
INSERT INTO order_items VALUES (1, 1, 2, 40), (2, 2, 1, 200);

UPDATE customers SET city = 'Porto' WHERE id = 1;       -- one row, one fact
UPDATE products SET price = 55 WHERE name = 'lamp';     -- old orders keep 40

SELECT o.id AS order_id, c.city, p.name, i.quantity * i.unit_price AS amount
FROM orders o
JOIN customers c ON c.id = o.customer_id
JOIN order_items i ON i.order_id = o.id
JOIN products p ON p.id = i.product_id
ORDER BY o.id;

-- 3. A constraint rejects bad data. OR IGNORE (SQLite) skips the row instead of raising an error.
INSERT OR IGNORE INTO order_items VALUES (1, 2, -5, 200);
SELECT changes() AS rows_inserted;
`,
        output: `customer | city
Ana | Lisbon
Ana | Porto

order_id | city | name | amount
1 | Porto | lamp | 80
2 | Porto | desk | 200

rows_inserted
0`,
        notes: [
          "In the flat table, the database now says Ana lives in both Lisbon and Porto. Nothing stopped the partial update.",
          "In the second design the city is stored once, so a single update changes it for every order.",
          "`unit_price` looks like a copy of `products.price`, but it is a different fact: what the customer paid that day. After the price change, order 1 still totals 80.",
          "The quantity of -5 breaks the `CHECK` rule, so no row is inserted.",
          "SQLite checks foreign keys only after `PRAGMA foreign_keys = ON`. PostgreSQL always enforces them once they are declared.",
        ],
      },
      mistakes: [
        "Storing a list in one text column, such as `'red,blue'`. You can't easily search, count or constrain the parts. Use a separate table with one row per item.",
        "Checking rules only in application code. Two requests can both find that an email is free and both insert it. A `UNIQUE` constraint stops the second one.",
        "Joining to the current price or address for an old invoice. History should keep the values that were true at the time.",
        "Denormalizing at the start because \"joins are slow\". Joins on indexed keys are usually quick, and a stale copy is a bug you have to chase.",
      ],
      takeaways: [
        "Store each fact once, in the table for the thing it describes.",
        "Let the database enforce rules with keys, `NOT NULL`, `UNIQUE` and `CHECK`.",
        "A value copied at a point in time, such as the price paid, is history, not duplication.",
        "Every deliberate copy needs an owner: something that keeps it correct.",
      ],
    },
    deepDive: [
      "First normal form: each column holds one value, not a list, and there are no repeated groups such as `phone1`, `phone2`, `phone3`.",
      "Second normal form: when the key has several columns, every other column depends on the whole key. In `order_items`, a product name would depend on `product_id` alone, so it belongs in `products`.",
      "Third normal form: columns depend on the key and not on another ordinary column. A customer's city in `orders` depends on the customer, so it breaks this rule. Most everyday schemas aim for this form.",
      "Relationships: for one-to-many, put the foreign key on the \"many\" side. For many-to-many, such as students and courses, add a **join table** with one row per pair.",
      "Natural and surrogate keys: a **natural key** comes from the data, such as a country code. A **surrogate key** is an id made by the system. Emails and names change, so many designs use a surrogate key plus a `UNIQUE` constraint on the natural one.",
      "Keeping copies correct: update them in the same transaction, use a trigger, or rebuild them with a scheduled job. A **materialized view** stores a query's result; in PostgreSQL you must refresh it yourself.",
      "Changing a live schema: add a nullable column, fill it in small batches, switch the code over, and only then remove the old one. Old and new code can then run side by side.",
    ],
    tradeOffTable: [
      { dimension: "Changing a fact", optionA: "Normalized: one row", optionB: "Denormalized: every copy" },
      { dimension: "Reading a full view", optionA: "Normalized: needs joins", optionB: "Denormalized: fewer joins, or none" },
      { dimension: "Main risk", optionA: "Normalized: heavy queries over many tables", optionB: "Denormalized: copies that disagree" },
    ],
    mermaidDiagram: `erDiagram
    CUSTOMERS ||--o{ ORDERS : places
    ORDERS ||--|{ ORDER_ITEMS : contains
    PRODUCTS ||--o{ ORDER_ITEMS : "is sold as"`,
    interviewQuestions: [
      {
        question: "When would you denormalize a schema?",
        answer:
          "I'd start with a normalized design, because each fact has one home and constraints can protect it. I'd add a copy when I've measured a read that is both frequent and expensive, and indexes haven't solved it. A common example is a comment count stored on a post, so that a list page doesn't count rows each time. Then I'd decide how the copy stays right: in the same transaction, with a trigger, or through a job that rebuilds it. The first is always correct but adds work and locking to each write; the last is cheap but can be out of date. I'd also keep a way to recalculate it from the source rows.",
      },
      {
        question: "Design tables for students enrolling in courses. What constraints would you add?",
        answer:
          "I'd have a students table, a courses table and an enrollments table, because it's a many-to-many relationship. Enrollments has student_id and course_id as foreign keys, and those two together form the primary key, so nobody can enroll twice in the same course. Facts about the pair, such as the date and the grade, go there too. Student email gets a unique constraint, and grade gets a check for valid values. The primary key index starts with student_id, so I'd add another index on course_id to list the students of a course. If a student can repeat a course in another term, term must be part of the key. I'd ask about that before starting.",
      },
    ],
  },
  {
    id: "locking-deadlocks",
    category: "Relational & ACID",
    title: "Locks, optimistic locking and deadlocks",
    summary:
      "How databases stop two transactions from overwriting each other, when to lock a row before changing it, and why transactions sometimes block each other for good.",
    guide: {
      level: "Intermediate",
      analogy:
        "Two cooks share one knife and one board, and each needs both. One takes the knife, the other takes the board, and each waits for the other. Nobody can continue until someone puts something down. If both always took the knife first, this could not happen.",
      explain: [
        "A **lock** is a claim on something, such as a row, that makes others wait. When a transaction updates a row, the database locks it until that transaction ends. A second transaction that wants to update the same row waits.",
        "This protects a single statement, but not a decision made across several. Two requests can both read \"1 seat left\", both decide to sell it, and both write 0. This is a **lost update**.",
        "**Pessimistic locking** claims the row before deciding. `SELECT ... FOR UPDATE` reads a row and locks it, so the second request waits and then sees the new value.",
        "**Optimistic locking** takes no lock while the user or program is thinking. Each row has a version number. The update says \"change this row only if the version is still 5\". If no row was changed, someone else got there first, and you read again and retry.",
        "A **deadlock** happens when transactions wait for each other in a circle: T1 holds A and wants B, while T2 holds B and wants A. Waiting longer won't help. The database finds the circle and cancels one transaction so the other can finish.",
      ],
      example: {
        title: "Finding a deadlock, then avoiding it",
        language: "python",
        code: src`
holder = {}                           # row -> transaction that locked it
waiting = {}                          # transaction -> row it wants

def find_circle(start):
    # Follow "waits for a row held by" until we stop or return to the start.
    path, txn = [start], start
    while txn in waiting:
        txn = holder[waiting[txn]]
        path.append(txn)
        if txn == start:
            return path
    return None

def lock(txn, row):
    if holder.get(row, txn) == txn:
        holder[row] = txn
        print(f"  {txn} locks {row}")
        return
    waiting[txn] = row
    print(f"  {txn} waits for {row}, held by {holder[row]}")
    circle = find_circle(txn)
    if circle:
        print("  DEADLOCK:", " -> ".join(circle))
        end(txn, "is rolled back")

def end(txn, how):
    print(f"  {txn} {how}")
    waiting.pop(txn, None)
    for row in [r for r, owner in holder.items() if owner == txn]:
        del holder[row]               # locks are released only at the end
        for other in [t for t, wanted in waiting.items() if wanted == row]:
            del waiting[other]
            lock(other, row)          # the waiting transaction continues

print("Opposite order:")
lock("T1", "A"); lock("T2", "B")      # T1 moves money A to B, T2 moves B to A
lock("T1", "B"); lock("T2", "A")
end("T1", "commits")

print("Same order, always A before B:")
lock("T1", "A"); lock("T2", "A")
lock("T1", "B"); end("T1", "commits")
lock("T2", "B"); end("T2", "commits")
`,
        output: `Opposite order:
  T1 locks A
  T2 locks B
  T1 waits for B, held by T2
  T2 waits for A, held by T1
  DEADLOCK: T2 -> T1 -> T2
  T2 is rolled back
  T1 locks B
  T1 commits
Same order, always A before B:
  T1 locks A
  T2 waits for A, held by T1
  T1 locks B
  T1 commits
  T2 locks A
  T2 locks B
  T2 commits`,
        notes: [
          "In the first part each transaction holds one row and wants the other, so following the waits from T2 leads back to T2.",
          "T2 is rolled back, which frees `B`, and T1 can continue. The application must run T2 again.",
          "In the second part T2 waits at the first row, before it holds anything T1 needs. There is waiting, but no circle.",
          "Locks are released only when a transaction ends. That is why long transactions make everyone else wait.",
        ],
      },
      mistakes: [
        "Reading with a plain `SELECT` and assuming the row can't change before your update. Use one conditional update, `FOR UPDATE`, or a version check.",
        "Calling a payment service or waiting for a user while holding a row lock. Do the slow work outside the transaction.",
        "Treating a deadlock error as a crash. Occasional deadlocks are normal under load. Roll back, wait a short random time, and run the whole transaction again.",
        "Forgetting to check how many rows an optimistic update changed. Zero rows is not an error for the database, but it means your change was not saved.",
      ],
      takeaways: [
        "If one statement can do it, use one: `UPDATE seats SET left = left - 1 WHERE id = 7 AND left > 0`.",
        "Pessimistic locking waits; optimistic locking retries.",
        "Lock rows in the same order everywhere, for example by id.",
        "Keep transactions short, and be ready to retry them.",
      ],
    },
    deepDive: [
      "Readers and row locks: in PostgreSQL and InnoDB a plain `SELECT` doesn't wait for a row lock; it reads an older version. Only writers and locking reads wait.",
      "Optimistic update: `UPDATE docs SET body = ?, version = version + 1 WHERE id = ? AND version = 5`. One changed row means success, and zero means somebody else changed it first.",
      "Not waiting at all: `FOR UPDATE NOWAIT` gives an error if the row is locked, and `FOR UPDATE SKIP LOCKED` leaves it out. The second is a neat way for several workers to share a job table without taking the same job.",
      "Deadlock detection: PostgreSQL looks for a circle after a lock wait of one second by default, and fails one transaction with error `40P01`. InnoDB checks straight away by default and prefers to roll back a transaction that changed few rows.",
      "Lock timeouts: an ordinary long wait is not a deadlock. PostgreSQL waits without limit unless you set `lock_timeout`. A timeout gives users a clear error instead of a hanging page.",
      "Missing indexes: at its default isolation level, InnoDB locks every index record it scans, not only the rows that match. An update without a useful index can lock far more than you expect.",
      "Rows that don't exist yet: you can't lock a row that isn't there. To stop two identical inserts, use a `UNIQUE` constraint.",
      "SQLite is different: it has no row locks and no `SELECT ... FOR UPDATE`. One connection at a time can write to the whole database. `BEGIN IMMEDIATE` claims the write lock at the start.",
    ],
    tradeOffTable: [
      { dimension: "When others want the row", optionA: "Pessimistic: they wait", optionB: "Optimistic: they carry on, and a clash is found at write time" },
      { dimension: "Good fit", optionA: "Pessimistic: many clashes, short work", optionB: "Optimistic: few clashes, or a person editing a form" },
      { dimension: "Main cost", optionA: "Pessimistic: waiting and possible deadlocks", optionB: "Optimistic: repeated work when clashes are common" },
    ],
    mermaidDiagram: `flowchart LR
    T1["Transaction 1"] -->|"holds"| A["Row A"]
    T2["Transaction 2"] -->|"holds"| B["Row B"]
    T1 -.->|"waits for"| B
    T2 -.->|"waits for"| A`,
    interviewQuestions: [
      {
        question: "Two users try to buy the last ticket at the same moment. How do you make sure only one succeeds?",
        answer:
          "The simplest safe way is one conditional update: reduce the count by one where the event id matches and the count is above zero. The database locks the row, so the second update waits, checks the condition again, and changes no rows. The application reads the changed-row count and tells that user it's sold out. If the decision needs several steps, I'd use SELECT ... FOR UPDATE inside a short transaction. If the user needs minutes to pay, I would not hold a lock. I'd store a reservation with an expiry time and confirm it after payment. For a very popular sale, one counter row becomes a queue, so I might split the stock over several rows.",
      },
      {
        question: "When would you choose optimistic locking over pessimistic locking?",
        answer:
          "I'd choose optimistic locking when clashes are rare or when there is a long gap between reading and writing, such as a person editing a document. Nothing is locked while they think. The update includes the version they read, and if it changes zero rows, I tell them the document has changed or I retry. I'd choose pessimistic locking when many transactions want the same rows, such as a popular account balance. There, optimistic attempts would often fail and repeat their work, so waiting in line is cheaper. The cost of pessimistic locks is blocking and possible deadlocks, so I keep those transactions short and lock rows in a fixed order.",
      },
    ],
  },
  {
    id: "leader-follower-replication",
    category: "Replication & Sharding",
    title: "Leader-follower replication",
    summary:
      "Keeping copies of a database on several servers: what a commit waits for, why a copy can be behind, and what happens when the leader fails.",
    guide: {
      level: "Intermediate",
      analogy:
        "A teacher writes on the board and students copy it down. Many people can read from the students' notes, but a slow student may be a few lines behind. If the teacher leaves suddenly, a student takes over from their own notes, and any line nobody had copied yet is gone.",
      explain: [
        "**Replication** means keeping the same data on more than one server. It lets the system survive the loss of a server, and it lets several servers answer reads.",
        "In the common setup, one server is the **leader** (also called primary) and accepts all writes. It sends its changes, in order, to the **followers** (replicas), which apply them. Followers can serve reads, but they don't take writes.",
        "With **asynchronous** replication the leader confirms a commit without waiting for followers. It is quick, but if the leader is lost, commits that were not yet sent are lost too. With **synchronous** replication the leader waits until at least one follower has the change. Commits are slower, and they can stop if that follower is down.",
        "**Replication lag** is how far a follower is behind. It is often tiny, but heavy writes or a slow network can make it grow. A user may save a new name, reload the page from a follower, and see the old name. The promise that you always see your own changes is called **read-your-writes**.",
        "**Failover** is replacing a failed leader. A follower is promoted, and clients are pointed at it. The hard parts are being sure the old leader is really gone, and choosing the follower that is most up to date.",
      ],
      example: {
        title: "Lag, read-your-writes and a failover",
        language: "python",
        code: src`
log = []                              # the leader's changes, in order

class Follower:
    def __init__(self, name):
        self.name, self.applied = name, 0      # how much of the log it has

    def receive(self, up_to):
        self.applied = max(self.applied, up_to)

    def read(self, key):
        return dict(log[:self.applied]).get(key)

def write(key, value):
    log.append((key, value))          # asynchronous: followers get it later
    return len(log)                   # the position of this change

def read_own_write(key, position):
    for follower in followers:        # is any follower far enough along?
        if follower.applied >= position:
            return follower.read(key), follower.name
    return dict(log)[key], "leader"   # otherwise ask the leader

followers = near, far = [Follower("near"), Follower("far")]

write("name", "Ana")
near.receive(1); far.receive(1)
position = write("name", "Ana Silva")

print("right after the write:", near.read("name"), "|", far.read("name"))
print("read own write:", read_own_write("name", position))

near.receive(2)                       # one follower catches up, one lags
print("near:", near.read("name"), " then far:", far.read("name"))
print("read own write:", read_own_write("name", position))

write("city", "Porto")                # confirmed, but not sent yet
new_leader = max(followers, key=lambda follower: follower.applied)
print("leader fails, promote:", new_leader.name)
print("lost changes:", log[new_leader.applied:])
`,
        output: `right after the write: Ana | Ana
read own write: ('Ana Silva', 'leader')
near: Ana Silva  then far: Ana
read own write: ('Ana Silva', 'near')
leader fails, promote: near
lost changes: [('city', 'Porto')]`,
        notes: [
          "Just after the write, both followers still return the old name. Nothing is broken; they are behind.",
          "`read_own_write` uses the position of the user's last write. At first only the leader is recent enough. Once `near` has caught up, it can answer.",
          "Reading from `near` and then `far` makes the name go back in time. Sending one user to the same follower avoids this.",
          "The most up-to-date follower is promoted, but the change to `city` never left the old leader. The client had already been told it was saved.",
        ],
      },
      mistakes: [
        "Sending every read to followers. Reads that decide something, such as a balance check before a payment, belong on the leader.",
        "Calling replication a backup. A mistaken `DELETE` is copied to every follower within moments. Keep separate backups and practise restoring them.",
        "Adding followers to fix slow writes. Every follower has to apply every write, so they add read capacity only. For writes, look at sharding.",
      ],
      takeaways: [
        "One leader takes writes, and followers copy its changes in order.",
        "Asynchronous is faster and can lose the latest commits. Synchronous is safer and waits.",
        "Plan for lag: decide which reads may be old.",
        "Failover needs the newest follower and a way to shut out the old leader.",
      ],
    },
    deepDive: [
      "What PostgreSQL waits for: streaming replication is asynchronous unless you name synchronous standbys. By default a synchronous commit waits until the standby has the change on disk, not until queries can see it. The `remote_apply` setting waits for that as well.",
      "What MySQL waits for: replication is asynchronous by default. With **semi-synchronous** replication, a commit waits until at least one replica has received the change. If none answers before a timeout, it falls back to asynchronous.",
      "Avoiding a stuck leader: with a single synchronous follower, its failure blocks commits. A common setup has two or more and waits for any one of them.",
      "Ways to get read-your-writes: read from the leader for a short time after a write, compare log positions as in the example, or keep the user's own data on leader reads.",
      "Failover, step by step: many teams use a tool for this, because the steps are easy to get wrong under pressure.",
      "1. Detect: several checks agree that the leader is unreachable. If you are too quick, a short network problem causes a needless switch.",
      "2. Fence: stop the old leader from accepting writes. If it comes back and both accept writes, you have **split brain**, with two histories that don't match.",
      "3. Promote and redirect: choose the follower with the most log, make it the leader, and move clients and other followers to it.",
      "Physical and logical: physical replication copies the low-level log, so the follower is an exact copy. Logical replication sends row changes, so it can copy selected tables or feed a different version.",
    ],
    tradeOffTable: [
      { dimension: "Commit speed", optionA: "Asynchronous: no wait for followers", optionB: "Synchronous: adds a network round trip" },
      { dimension: "Leader is lost", optionA: "Asynchronous: the latest commits may be gone", optionB: "Synchronous: the follower that confirmed has them" },
      { dimension: "Follower is down", optionA: "Asynchronous: writes continue", optionB: "Synchronous: writes wait unless another follower can confirm" },
    ],
    mermaidDiagram: `flowchart LR
    W["Writes"] --> L["Leader"]
    L -->|"change log"| F1["Follower 1"]
    L -->|"change log"| F2["Follower 2"]
    F1 --> R["Reads that may be slightly old"]
    F2 --> R
    L --> S["Reads that must be current"]`,
    interviewQuestions: [
      {
        question: "Users say their profile changes disappear after saving, then come back. What is going on?",
        answer:
          "It sounds like replication lag. The save goes to the leader, but the next page load reads from a follower that hasn't applied it yet. I'd confirm by measuring lag and checking where that read goes. The simple fix is to read a user's own profile from the leader, or to use the leader for a few seconds after that user writes. A more exact fix is to remember the log position of the write and only use followers that have reached it. Synchronous replication alone may not help, because a follower can store a change before applying it. The trade-off is more load on the leader, so I'd limit this to the reads that need it.",
      },
      {
        question: "Would you use synchronous or asynchronous replication for a payments database?",
        answer:
          "I'd use synchronous replication to at least one follower, in another failure zone close by, because telling a customer that a payment succeeded and then losing it is not acceptable. I'd run two candidates and wait for either one, so a single follower failure doesn't stop payments. The price is extra latency for each commit, roughly one network round trip, so I wouldn't make it wait for another continent. A distant follower for disasters could be asynchronous, and I'd state clearly how much data we might lose in that case. For something like page-view counts I'd choose asynchronous everywhere, since speed matters more than the last few records.",
      },
    ],
  },
  {
    id: "connection-pooling-n-plus-one",
    category: "Performance",
    title: "Connection pools and the N+1 query problem",
    summary:
      "Two common reasons an application is slow even though each query is fast: opening too many connections, and asking for data one row at a time.",
    guide: {
      level: "Beginner",
      analogy:
        "You need ten things from a shop. The N+1 problem is driving there ten times, once for each item, when one list would do. A connection pool is keeping a few cars ready at the door, so nobody has to buy a new car for every trip.",
      explain: [
        "An application talks to a database server through a **connection**. Opening one takes several messages over the network, plus a login, and the server spends memory on each. Doing that for every request is wasteful.",
        "A **connection pool** opens a limited number of connections and lends them out. Code borrows one, runs its queries and gives it back. If all are in use, the next request waits. The limit is useful: it protects the database from being asked to do too many things at once.",
        "The second problem is about the number of queries. Each query sent to a server costs a **round trip**, the time for a message to go there and for the answer to come back. The query itself may take almost no time, but the trips add up.",
        "The **N+1 problem** is running one query to get a list, then one more query for each item in it. A page with 100 posts makes 101 trips. It often hides in an **ORM**, a library that maps rows to objects, because `post.author` looks like a simple field but runs a query.",
        "The fix is to ask for everything at once: with a **join**, or with a second query that fetches all the related rows in one go using `IN (...)`. That makes one or two trips, however long the list is.",
      ],
      example: {
        title: "Counting queries for the same page",
        language: "python",
        code: src`
import sqlite3

db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE authors (id INTEGER PRIMARY KEY, name TEXT);
CREATE TABLE posts (id INTEGER PRIMARY KEY, author_id INTEGER, title TEXT);
INSERT INTO authors VALUES (1, 'Ana'), (2, 'Ben'), (3, 'Chloe');
""")
db.executemany("INSERT INTO posts VALUES (?, ?, ?)",
               [(i, i % 3 + 1, f"Post {i}") for i in range(1, 51)])

queries = 0
def query(sql, args=()):
    global queries
    queries += 1                      # with a server: one network round trip
    return db.execute(sql, args).fetchall()

def n_plus_one():
    page = []
    for title, author_id in query("SELECT title, author_id FROM posts ORDER BY id"):
        [(name,)] = query("SELECT name FROM authors WHERE id = ?", (author_id,))
        page.append((title, name))
    return page

def with_join():
    return query("""SELECT p.title, a.name FROM posts p
                    JOIN authors a ON a.id = p.author_id ORDER BY p.id""")

def with_batch():
    posts = query("SELECT title, author_id FROM posts ORDER BY id")
    ids = sorted({author_id for _, author_id in posts})
    marks = ",".join("?" * len(ids))  # one ? for each id
    names = dict(query(f"SELECT id, name FROM authors WHERE id IN ({marks})", ids))
    return [(title, names[author_id]) for title, author_id in posts]

pages = []
for load in (n_plus_one, with_join, with_batch):
    queries = 0
    pages.append(load())
    print(f"{load.__name__}: {queries} queries, first row {pages[-1][0]}")
print("same page each time:", pages[0] == pages[1] == pages[2])
`,
        output: `n_plus_one: 51 queries, first row ('Post 1', 'Ben')
with_join: 1 queries, first row ('Post 1', 'Ben')
with_batch: 2 queries, first row ('Post 1', 'Ben')
same page each time: True`,
        notes: [
          "All three functions build the same page of 50 posts. Only the number of queries differs.",
          "`n_plus_one` runs 1 query for the list and 50 for the authors, even though there are only 3 authors.",
          "`with_join` lets the database combine the tables in one query.",
          "`with_batch` collects the ids and fetches all the authors at once. Many ORMs do this for you when you ask for related rows up front.",
          "SQLite runs inside the program, so it has no network trips and copes well with many small queries. With PostgreSQL or MySQL, each of the 51 queries would cross the network.",
        ],
      },
      mistakes: [
        "Borrowing a connection and then calling another service while holding it. The connection sits idle, and others wait for it. Borrow late and return early.",
        "Setting the pool size without counting application instances. Twenty instances with a pool of 20 can open 400 connections, while PostgreSQL allows 100 by default.",
        "Joining two lists at once, such as a post's comments and its tags. Ten comments and five tags give 50 rows. Fetch each list with its own query.",
      ],
      takeaways: [
        "Reuse connections, and limit how many there are.",
        "The number of round trips matters as well as the speed of each query.",
        "Load related rows with a join or one `IN (...)` query.",
        "Count queries per request in logs or tests, so that N+1 is noticed early.",
      ],
    },
    deepDive: [
      "Cost on the server: PostgreSQL starts a separate process for each connection. MySQL uses a thread for each by default. A few hundred connections that are mostly idle still take memory, and many active ones compete for the same CPU and disk.",
      "How many do you need: the average number in use is queries or transactions per second multiplied by how long each holds a connection. 200 per second at 10 ms each is about 2. Add room for bursts, then test. Bigger is not always faster.",
      "When the pool is empty: requests wait. Set a time limit on that wait, so that users get a quick error and one slow query doesn't freeze the whole application. Typical causes are slow queries, long transactions, and code that never returns its connection.",
      "A shared pooler: PgBouncer sits between many application instances and PostgreSQL. In transaction mode, a server connection is lent only for the length of a transaction, so many clients can share a few.",
      "The catch with transaction mode: anything tied to a session, such as `SET`, `LISTEN` or a session-level lock, may not work, because your next transaction can land on a different connection.",
      "Fixes in popular tools: Django has `select_related` (a join) and `prefetch_related` (a second query). SQLAlchemy has `joinedload` and `selectinload`. In GraphQL servers, a data loader collects ids and fetches them in one batch.",
      "Very long lists: don't send tens of thousands of ids in one `IN`. Show the list in pages, or split the ids into batches.",
    ],
    tradeOffTable: [
      { dimension: "Queries sent", optionA: "Join: one", optionB: "Batch with IN: two, however long the list" },
      { dimension: "Data returned", optionA: "Join: repeats the parent's columns on each row", optionB: "Batch with IN: each row sent once" },
      { dimension: "Good fit", optionA: "Join: one related row, such as a post's author", optionB: "Batch with IN: lists, such as a post's comments" },
    ],
    mermaidDiagram: `flowchart LR
    A1["App instance 1 with a pool"] --> P["Shared pooler (optional)"]
    A2["App instance 2 with a pool"] --> P
    A3["App instance 3 with a pool"] --> P
    P -->|"a few connections"| D["Database server"]`,
    interviewQuestions: [
      {
        question: "What is the N+1 query problem, and how do you find and fix it?",
        answer:
          "It's when code loads a list with one query and then runs one more for each item, for example 100 posts and then 100 lookups for their authors. Each query is quick, so the slow query log may show nothing, but the network round trips add up. I find it by counting queries per request, or by looking at a trace, which shows the same query repeated with different ids. The fix is to fetch related rows together: a join when each row has one related item, or a second query with IN for lists. I wouldn't load every relation eagerly by default, though, because then pages that don't need the data pay for it.",
      },
      {
        question: "How would you choose a connection pool size?",
        answer:
          "I'd start with how much is really in use: requests per second times the seconds each one holds a connection. At 300 requests per second holding one for 20 milliseconds, that's about six. I'd add room for bursts and multiply by the number of application instances, because the total must stay below the database's limit, with some left for admin work and background jobs. Then I'd load test. If the pool is too small, requests queue while the database is idle. If it's too large, the database juggles too many queries and everything slows down. With lots of instances I'd put PgBouncer in front, and accept that session features are limited in transaction mode.",
      },
    ],
  },
  {
    id: "redis-caching",
    category: "Beyond relational",
    title: "Redis and caching",
    summary:
      "What Redis is good at, how keys expire or get evicted, and how to use it as a cache without serving stale data or flooding the database.",
    guide: {
      level: "Intermediate",
      analogy:
        "A cache is the small shelf behind a shop counter. Popular items are kept there so that staff don't walk to the warehouse each time. The shelf is small, so something must go when it's full, and an item's label may be out of date if the price changed in the warehouse.",
      explain: [
        "**Redis** is a server that keeps data in memory and gives you ready-made data types with fast commands. Its values are not only text: there are counters, lists, sets, hashes (small records) and **sorted sets**, where each member has a score. A sorted set makes a leaderboard easy.",
        "Its most common job is a **cache**: a quick copy of data whose real home is somewhere else. Finding the value is a **hit**. Not finding it is a **miss**. The share of requests that hit is the **hit rate**.",
        "The usual pattern is **cache-aside**. The application looks in the cache first. On a miss it reads the database, stores the result in the cache, and returns it. On a write it updates the database, then deletes the cached copy, so the next read loads the new value.",
        "Two different things remove keys. **Expiry** removes a key after a time you chose, its **TTL** (time to live). **Eviction** removes keys because memory is full, using a policy such as **LRU**, least recently used.",
        "A **cache stampede** happens when a popular key expires and many requests miss together. All of them ask the database for the same thing at the same moment. The fix is to let one request load the value while the others wait or use a slightly old copy.",
      ],
      example: {
        title: "Cache-aside with expiry, eviction and a stampede",
        language: "python",
        code: src`
from collections import OrderedDict

now = 0                                      # a pretend clock, in seconds
database = {"ana": "Lisbon", "ben": "Oslo", "chloe": "Paris"}
db_reads = 0

class Cache:
    def __init__(self, max_keys):
        self.max_keys, self.items = max_keys, OrderedDict()   # least recent first

    def get(self, key):
        value, expires = self.items.get(key, (None, 0))
        if now >= expires:                   # missing or expired
            self.items.pop(key, None)
            return None
        self.items.move_to_end(key)          # now the most recently used
        return value

    def set(self, key, value, ttl):
        self.items[key] = (value, now + ttl)
        self.items.move_to_end(key)
        if len(self.items) > self.max_keys:
            evicted, _ = self.items.popitem(last=False)
            print("evicted:", evicted)

def read_db(key):
    global db_reads
    db_reads += 1
    return database[key]

cache = Cache(max_keys=2)
def get_city(name):                          # cache-aside
    city = cache.get(name)
    if city is None:
        city = read_db(name)
        cache.set(name, city, ttl=60)
    return city

for name in ("ana", "ben", "ana", "chloe"):  # ben is the least recently used
    get_city(name)
print("keys:", list(cache.items), " database reads:", db_reads)

now = 100                                    # every TTL has passed
db_reads = 0
missed = [cache.get("ana") is None for _ in range(5)]    # 5 requests at once
for miss in missed:
    if miss: read_db("ana")
print("stampede, database reads:", db_reads)

db_reads = 0
get_city("ana")                              # one request loads the value
others = [get_city("ana") for _ in range(4)] # the others waited, then hit
print("one loader, database reads:", db_reads, others[0])
`,
        output: `evicted: ben
keys: ['ana', 'chloe']  database reads: 3
stampede, database reads: 5
one loader, database reads: 1 Lisbon`,
        notes: [
          "The cache holds two keys. `ana` was read again before `chloe` arrived, so `ben` was the least recently used and was evicted.",
          "Four requests needed three database reads, because the second read of `ana` was a hit.",
          "In the stampede, all five requests check before any has stored a value, so the database does the same work five times.",
          "When one request loads and the others wait, the database is read once.",
          "Real Redis doesn't track exact order. It samples a few keys and evicts the one that has been idle longest, which is cheaper and usually close enough.",
        ],
      },
      mistakes: [
        "Running Redis as a cache without choosing a memory limit and an eviction policy. By default there is no limit on 64-bit systems, and the policy is `noeviction`, which returns errors for new writes once a limit is reached.",
        "Giving many keys the same TTL at the same time, so they all expire together. Add a small random amount to each TTL.",
        "Updating the cached value on a write instead of deleting it. Two writers can finish in a different order in the cache and the database, leaving an old value behind.",
        "Using `KEYS *` on a busy server. Redis runs commands one at a time, so everything waits for it. Use `SCAN`.",
      ],
      takeaways: [
        "The database is the truth; the cache is a copy that may disappear at any time.",
        "Cache-aside: look, load on a miss, delete on a write.",
        "Expiry is about age. Eviction is about memory.",
        "Always set a TTL, even if you delete keys on writes. It limits how long a mistake lasts.",
      ],
    },
    deepDive: [
      "Useful types and commands: `INCR` for counters, `HSET` for the fields of a record, `LPUSH` and `RPOP` for a simple queue, `ZADD` for rankings, and streams for a log of events that several consumers read.",
      "One command at a time: commands run on one main thread, so each is atomic. `INCR` never loses an update. The other side is that one slow command delays everybody.",
      "Transactions are different: `MULTI` and `EXEC` run a group of commands with nothing in between, but there is no rollback. If one command fails while running, the others still take effect.",
      "How expiry works: an expired key is removed when someone asks for it, and a background task also samples keys and removes expired ones. A plain `SET` on an existing key clears its TTL unless you give a new one.",
      "A race to know about: a reader misses and reads the old value from the database. A writer then updates the database and deletes the key. The reader finally stores the old value. A TTL limits the damage.",
      "Preventing a stampede: take a short lock with `SET lock:key token NX EX 10`, so that only one request reloads. Or serve the old value while one request refreshes it, or refresh popular keys before they expire.",
      "Missing data: if a key doesn't exist in the database, every request for it misses. Cache a \"not found\" marker for a short time.",
      "Persistence: Redis can save snapshots at intervals and can also write every change to an append-only file. That file is off by default; when on, it is flushed about once a second, so a crash can lose the last moments. Copying to replicas is asynchronous too, so a failover can lose confirmed writes.",
    ],
    tradeOffTable: [
      { dimension: "On a write", optionA: "Cache-aside: update the database, then delete the key", optionB: "Write-through: update the cache and the database together" },
      { dimension: "First read after a write", optionA: "Cache-aside: a miss, so it is slower", optionB: "Write-through: a hit" },
      { dimension: "What gets cached", optionA: "Cache-aside: only what is read", optionB: "Write-through: everything written, even if never read" },
    ],
    mermaidDiagram: `flowchart LR
    A["Application"] -->|"1: get"| C["Redis"]
    C -->|"2: hit, return the value"| A
    A -->|"3: miss, read"| D["Database"]
    A -->|"4: store with a TTL"| C`,
    interviewQuestions: [
      {
        question: "How do you keep a cache consistent with the database?",
        answer:
          "I treat the database as the truth and accept that the cache may be slightly old. With cache-aside, a write updates the database first and then deletes the key, so the next read loads fresh data. Deleting is safer than updating, because two writers could store their values in the wrong order. There are still gaps: the delete can fail, or a slow reader can store an old value just after it. So every key also has a TTL, which limits how long an error can last. A shorter TTL means fresher data but more database reads. For something like an account balance during a payment, I'd skip the cache and read the database.",
      },
      {
        question: "A popular key expires and the database is overloaded. What happened, and how do you prevent it?",
        answer:
          "That's a cache stampede. While the key was cached, the database saw almost none of that traffic. When it expired, every request missed at once and ran the same expensive query. I'd let only one request rebuild it: it takes a short lock with SET NX and an expiry, and the others wait briefly or get the old value. For very popular keys, I'd refresh them in the background before they expire. If many different keys expire together, a random addition to each TTL spreads them out. Serving old data keeps the site fast but shows slightly stale results, so I'd check that this is acceptable for the page.",
      },
    ],
  },
  {
    id: "document-wide-column-modeling",
    category: "Data modeling",
    title: "Modeling for MongoDB and Cassandra",
    summary:
      "In document and wide-column databases you design the data around your queries. When to embed, when to refer, and how to choose a partition key.",
    guide: {
      level: "Intermediate",
      analogy:
        "A relational database is a pantry with one shelf per ingredient, where you can cook anything if you collect the parts. A document or wide-column design is a fridge of prepared meals. Dinner is quick if you prepared the right dish, but a new dish means cooking again, and changing one ingredient means opening every box.",
      explain: [
        "In a relational design you first store each fact once, then write whatever queries you need. In MongoDB and Cassandra you usually start from the other end: list the questions the application asks, then shape the data so that each common question reads one place. This is **query-first design**.",
        "A **document database** such as MongoDB stores records as **documents**, which look like JSON and can hold lists and nested objects. An order can contain its items, so one read returns everything.",
        "The main choice is to **embed** data inside the document or to **reference** another document by its id. Embed what is read together and stays small. Reference what grows without limit or is shared by many documents.",
        "A **wide-column database** such as Cassandra groups rows into **partitions**. The **partition key** decides which servers hold the rows. The **clustering key** decides their order inside the partition. A query that gives the partition key goes straight to the right servers and reads neighbouring rows.",
        "Cassandra has no joins, so a second kind of question often gets its own table with the same data arranged differently. The application writes to both. You pay with extra writes and disk space for quick, predictable reads.",
      ],
      example: {
        title: "A chat table designed for one query",
        language: "python",
        code: src`
from bisect import insort

class Table:
    """Rows grouped by partition key and kept sorted by clustering key."""
    def __init__(self):
        self.partitions = {}

    def insert(self, partition, clustering, value):
        insort(self.partitions.setdefault(partition, []), (clustering, value))

    def latest(self, partition, limit):
        return self.partitions.get(partition, [])[-limit:][::-1]     # newest first

messages_by_chat = Table()            # partition: (chat, day)  order: time
messages_by_user = Table()            # partition: (user, day)  order: time

def send(chat, user, day, time, text):
    # The same message is written once for each question we must answer.
    messages_by_chat.insert((chat, day), time, f"{user}: {text}")
    messages_by_user.insert((user, day), time, f"[{chat}] {text}")

send("team", "ana", "mon", "09:00", "hello")
send("team", "ben", "mon", "09:05", "hi")
send("family", "ana", "mon", "10:00", "dinner?")
send("team", "ana", "tue", "08:30", "standup")
send("team", "ben", "tue", "08:20", "on my way")     # arrives late

print("Latest in team, Tuesday (1 partition):")
for time, text in messages_by_chat.latest(("team", "tue"), 2):
    print("  ", time, text)

print("By ana on Monday, second table (1 partition):")
for time, text in messages_by_user.latest(("ana", "mon"), 10):
    print("  ", time, text)

# The same question on the first table: no partition key, so look everywhere.
found = [text for rows in messages_by_chat.partitions.values()
         for _, text in rows if text.startswith("ana:")]
print("By ana, wrong table:", len(messages_by_chat.partitions), "partitions read,",
      len(found), "found")
`,
        output: `Latest in team, Tuesday (1 partition):
   08:30 ana: standup
   08:20 ben: on my way
By ana on Monday, second table (1 partition):
   10:00 [family] dinner?
   09:00 [team] hello
By ana, wrong table: 3 partitions read, 3 found`,
        notes: [
          "The partition key is the chat and the day together. Rows inside are kept in time order, so the late message still lands in the right place.",
          "The newest messages of one chat come from one partition, with no sorting at read time.",
          "\"What did Ana write?\" is a different question, so it has its own table. `send` writes every message twice.",
          "On the first table that question has no partition key, so every partition is read. Here that is 3; in production it could be millions.",
          "Adding the day to the key stops a busy chat from growing one partition for ever. This is called **bucketing**.",
        ],
      },
      mistakes: [
        "Embedding a list that never stops growing, such as all comments on a post. MongoDB documents have a limit of 16 MiB, and large ones are slow to load long before that.",
        "Picking a partition key with a few very busy values, such as `country` or today's date alone. One set of servers then does most of the work.",
        "Copying a normalized relational schema into Cassandra. Without joins, the application must run many queries for one page.",
        "Adding `ALLOW FILTERING` to make a rejected Cassandra query run. It permits reading rows only to throw them away. Without a partition key, that can mean the whole table.",
      ],
      takeaways: [
        "Write down the queries first, then design the tables or documents.",
        "Embed small data that is read together; reference data that is large or shared.",
        "Partition key: where the rows live. Clustering key: their order.",
        "Copies make reads simple and make updates your job.",
      ],
    },
    deepDive: [
      "A Cassandra key: `PRIMARY KEY ((chat_id, day), sent_at, message_id)`. The inner brackets hold the partition key, and the rest is the clustering key. `message_id` keeps two messages sent at the same moment apart.",
      "Inserts are upserts: writing to an existing key in Cassandra overwrites the columns you send, without a warning. `IF NOT EXISTS` checks first, but it needs several extra messages between servers.",
      "Tunable consistency: each Cassandra request says how many copies must answer. With 3 copies, writing to 2 and reading from 2 always overlaps, so a read contacts at least one server with the latest acknowledged write. Asking 1 is faster but may return old data.",
      "Conflicts: if two clients write the same column at the same time, Cassandra keeps the one with the later timestamp. The other is silently lost, so keep the clocks in step.",
      "Deletes: a Cassandra delete writes a marker, a **tombstone**, which stays for ten days by default. A table used as a queue fills up with them, and reads get slow.",
      "Changes in MongoDB: an update to one document is atomic, even if it touches nested lists. Transactions over several documents exist but cost more, so put things that must change together in one document when you can.",
      "Flexible does not mean no schema: old and new shapes of a document will live side by side. Use MongoDB's validation rules, and store a version number if the shape changes often.",
      "Copies that change: a user's name copied into a million messages is hard to correct. Copy values that rarely change, or accept that old copies show the old value.",
    ],
    tradeOffTable: [
      { dimension: "Reading the whole thing", optionA: "Embed: one read", optionB: "Reference: a second query or a lookup stage" },
      { dimension: "Changing shared data", optionA: "Embed: every copy must be updated", optionB: "Reference: one document changes" },
      { dimension: "Lists that keep growing", optionA: "Embed: the document gets too large", optionB: "Reference: each item is its own document" },
    ],
    mermaidDiagram: `flowchart LR
    Q["Query: chat 7, Tuesday"] --> H["Hash the partition key"]
    H --> P["Partition: chat 7 + Tuesday"]
    P --> R1["08:20 message"]
    P --> R2["08:30 message"]
    P --> R3["08:45 message"]`,
    interviewQuestions: [
      {
        question: "In MongoDB, would you store a blog post's comments inside the post document?",
        answer:
          "It depends on how many there are and how they're read. If a post has a handful of comments and the page always shows them, embedding is good: one read returns everything, and adding a comment is an atomic update of one document. But comments can grow without a limit. The document would get larger, every read would load all of it, and it could reach the 16 MiB limit. So for a public blog I'd use a separate comments collection with the post id, indexed by post id and date. I might also keep the comment count and the latest three in the post, so the list page needs one read. The cost is keeping that small copy up to date.",
      },
      {
        question: "How would you design a Cassandra table for sensor readings?",
        answer:
          "I'd begin with the query: say, the readings of one sensor for a time range, newest first. I'd make the partition key the sensor id plus the day, and the clustering key the time in descending order. A normal query then reads one partition, already in order. The day is there because a partition with only the sensor id would grow for ever. The size of the bucket is a trade-off: too large gives slow partitions, too small means a week's query must visit many. If I also need \"all sensors in a building now\", that's a separate table with its own key. I'd set a TTL so old readings disappear without manual deletes.",
      },
    ],
  },
  {
    id: "vector-search",
    category: "Beyond relational",
    title: "Vector search",
    summary:
      "Finding items by meaning instead of exact words: how nearest-neighbour search works, why indexes give approximate answers, and what filters do to the results.",
    guide: {
      level: "Intermediate",
      analogy:
        "Imagine a huge library where books on similar subjects stand near each other. To find something like the book in your hand, you walk to its area and look at the closest shelves. You will probably find the best matches quickly, but a perfect one might be just round the corner on a shelf you didn't check.",
      explain: [
        "An **embedding** is a list of numbers that a machine-learning model produces for a piece of text, an image or another item. The model is trained so that similar items get similar lists. Such a list is also called a **vector**, and you can think of it as a point in space.",
        "**Vector search** turns the question into a vector and looks for the points closest to it. A search for \"cheap flights\" can then find \"low-cost air tickets\", although they share no words. It is often used to pick documents for a language model to read before it answers.",
        "\"Close\" is measured with a **distance**. Common choices are straight-line distance and **cosine similarity**, which compares only the direction of the vectors. Use the one your embedding model recommends.",
        "**Exact search** compares the question with every vector. It is always right, and it is fine for small collections, but the work grows with the number of vectors.",
        "**Approximate search** uses an index to look at only a promising part of the data, so it can miss some true matches. **Recall** measures this: if it finds 9 of the 10 true nearest items, recall is 0.9. You can nearly always buy more recall by checking more candidates, which takes longer.",
      ],
      example: {
        title: "Recall against work, with a simple IVF index",
        language: "python",
        code: src`
import math, random
rng = random.Random(7)                # fixed seed: the same data on every run

def vector():
    return [rng.gauss(0, 1) for _ in range(8)]

items = [vector() for _ in range(2000)]
in_stock = [rng.random() < 0.05 for _ in items]        # about 5% are in stock
queries = [vector() for _ in range(20)]
K = 10

def nearest(query, ids, k):
    return sorted(ids, key=lambda i: math.dist(query, items[i]))[:k]

# Build: pick 40 centres and put each item in the list of its closest centre.
centres = rng.sample(items, 40)
lists = [[] for _ in centres]
def closest_centres(v):
    return sorted(range(40), key=lambda c: math.dist(v, centres[c]))
for i, item in enumerate(items):
    lists[closest_centres(item)[0]].append(i)

def candidates(query, probes):        # look only in the closest lists
    return [i for c in closest_centres(query)[:probes] for i in lists[c]]

exact = [set(nearest(q, range(2000), K)) for q in queries]
for probes in (1, 5, 15, 40):
    found = checked = 0
    for q, truth in zip(queries, exact):
        ids = candidates(q, probes)
        checked += len(ids)
        found += len(truth & set(nearest(q, ids, K)))
    print(f"probes {probes:2}: checked {checked // 20:4} items, recall {found / 200:.2f}")

# Filters: search first and filter afterwards, or filter first?
q = queries[0]
after = [i for i in nearest(q, candidates(q, 5), K) if in_stock[i]]
before = nearest(q, [i for i in range(2000) if in_stock[i]], K)
print("filter after the search:", len(after), "results")
print("filter before the search:", len(before), "results")
`,
        output: `probes  1: checked   61 items, recall 0.37
probes  5: checked  336 items, recall 0.83
probes 15: checked  990 items, recall 0.99
probes 40: checked 2000 items, recall 1.00
filter after the search: 0 results
filter before the search: 10 results`,
        notes: [
          "With 1 list opened, a search checks about 61 of the 2,000 items and finds only 37% of the true nearest ten.",
          "With 15 of the 40 lists it finds 99% while checking about half the items. Opening all 40 is the same as exact search.",
          "About 5% of the items are in stock. Searching first and filtering afterwards leaves nothing here, although plenty of matching items exist.",
          "Filtering first gives a full ten results. With so few items left, comparing all of them is cheap.",
          "Real IVF indexes choose their centres with a clustering step (k-means) instead of picking random items, so their lists fit the data better. This data is also random, which is harder to group than real embeddings.",
        ],
      },
      mistakes: [
        "Adding a vector index on day one. For a few thousand vectors, exact search is often quick enough, simpler, and always right.",
        "Never measuring recall. The index returns ten results either way, so a poor setting looks normal. Compare with exact search on a sample of real questions.",
        "Mixing vectors from two embedding models. Their numbers don't share a meaning. If you change the model, create all the embeddings again.",
        "Using only vector search for names, error codes or product numbers. Keyword search is better at exact terms, so many systems run both and merge the results.",
      ],
      takeaways: [
        "An embedding turns meaning into a point; similar items are close together.",
        "Exact search is correct but checks everything. Approximate search is fast but can miss matches.",
        "Recall, speed and memory pull against each other.",
        "Test filters: the wrong order can return too few results.",
      ],
    },
    deepDive: [
      "IVF: short for inverted file. Vectors are grouped into lists around centres, and a search opens only the closest lists. The number of lists opened is the main setting. It is quick to build, but the centres should be made from real data and can go out of date as data changes.",
      "HNSW: a graph in which each vector is linked to some near neighbours. Sparse upper layers have long links for big jumps, and the bottom layer has every vector. A search starts at the top and keeps moving to closer points.",
      "HNSW settings: more links per vector and a longer candidate list raise recall, and cost memory, build time or query time. In general it gives better recall for the same speed than IVF, but uses more memory and takes longer to build.",
      "Quantization: stores a compressed version of each vector to save memory. Distances become less exact, so systems often fetch extra candidates and sort them again using the full vectors.",
      "Filtering after the search: simple, but a strict filter can leave few or no results. Fetching more candidates helps. In pgvector, iterative scans keep reading the index until enough rows pass the filter; version 0.8 added them, and 1.0 turns them on by default for HNSW.",
      "Filtering before the search: correct, and quick when few items pass, because exact search on those is cheap. When many pass, you need an index that can check the filter while it searches.",
      "Which system: pgvector adds vectors to PostgreSQL, so they sit next to your other data and share its transactions. Dedicated systems such as Milvus or Pinecone focus on very large collections, but they are one more store to keep in step.",
    ],
    tradeOffTable: [
      { dimension: "Finds the true nearest", optionA: "Exact search: always", optionB: "Approximate search: usually; measure the recall" },
      { dimension: "Work per query", optionA: "Exact search: grows with every vector", optionB: "Approximate search: checks a small part" },
      { dimension: "Index type", optionA: "HNSW: better recall for its speed, more memory", optionB: "IVF: smaller and quicker to build, recall depends on lists opened" },
      { dimension: "Filters", optionA: "Filter first: full results, slow if many items pass", optionB: "Filter afterwards: quick, may return too few" },
    ],
    mermaidDiagram: `flowchart LR
    T["Question text"] --> E["Embedding model"]
    E --> V["Question vector"]
    V --> I["Vector index"]
    I --> C["Candidates"]
    C --> S["Filter and sort again"]
    S --> R["Top results"]`,
    interviewQuestions: [
      {
        question: "Why do vector databases return approximate results?",
        answer:
          "Finding the true nearest vectors means comparing the question with every stored vector, because with hundreds of dimensions, ordinary sorted indexes can't rule out much of the data. That is fine for thousands of items and too slow for many millions at high traffic. Approximate indexes skip most of the data. IVF opens only the closest groups, and HNSW walks a graph towards the question. Both can miss a true neighbour, so we measure recall against exact search and adjust the settings. Higher recall costs time or memory. For search and recommendations, missing one of the top ten is usually acceptable. For something like finding a legal duplicate, I'd use exact search or check more candidates.",
      },
      {
        question: "Your vector search returns only two results when the user filters by category. Why, and what would you do?",
        answer:
          "Most likely the filter runs after the vector search. The index returns, say, its 40 nearest candidates, and only two of them are in that category. More matches exist, but they were never looked at. I could ask for more candidates, or use an engine that continues searching until enough rows pass, which costs more time when the filter is strict. If the category is small, I'd do the opposite: use a normal index to find its items and run exact search on those. For a few large, common categories, a separate index or partition for each works well. I'd choose by checking how many items typical filters let through.",
      },
    ],
  },
];
