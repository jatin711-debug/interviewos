import type { DBTopic } from "../databases";

const src = (strings: TemplateStringsArray, ...values: unknown[]) => String.raw(strings, ...values).replace(/^\n/, "");

export const CORE_TOPICS: DBTopic[] = [
  {
    id: "acid-isolation-levels",
    category: "Relational & ACID",
    title: "ACID, isolation levels and MVCC",
    summary:
      "What a transaction promises, what can go wrong when transactions overlap, and how databases let people read and write at the same time.",
    guide: {
      level: "Intermediate",
      analogy:
        "Think of a shared spreadsheet with a photocopier beside it. Before you start work you take a photocopy, so other people's edits can't confuse you halfway through. That copy is a snapshot. The risk is that two people each decide something from their own copy, and the two decisions don't fit together.",
      explain: [
        "A **transaction** is a group of reads and writes that the database treats as one unit. Moving money is the usual example: take 30 from one account, add 30 to another. It ends with a **commit** (keep everything) or a **rollback** (undo everything).",
        "**ACID** names four promises. **Atomicity**: all of the changes happen, or none do. **Consistency**: declared rules, such as foreign keys and checks, still hold after a commit. **Isolation**: transactions running at the same time don't disturb each other, up to an agreed level. **Durability**: once the database says \"committed\", the change survives a crash.",
        "Perfect isolation means the result is the same as if the transactions had run one after another. That costs waiting or retries, so databases offer weaker **isolation levels**. Each level allows some **anomalies**, which are results that could not happen if transactions took turns.",
        "Many databases use **MVCC**, multi-version concurrency control. An update creates a new version of the row and keeps the old one for a while. Each reader has a **snapshot**: a rule saying which commits it can see. A plain read can therefore use an old version instead of waiting for a writer.",
        "In PostgreSQL, Read Committed takes a new snapshot for every statement, and Repeatable Read keeps one snapshot for the whole transaction. Neither prevents every problem. Two transactions can read the same rows, then change different ones, and together break a rule. That is **write skew**, and the example below shows it.",
      ],
      example: {
        title: "Snapshots and write skew in a tiny MVCC store",
        language: "python",
        code: src`
# A write adds a new version. It never replaces the old one.
versions = {"alice": [(0, "on call")], "bob": [(0, "on call")]}
clock = 0                                   # number of the latest commit

def read(name, snapshot):
    # The newest version committed at or before the snapshot.
    return [state for commit_no, state in versions[name] if commit_no <= snapshot][-1]

def commit(name, state):
    global clock
    clock += 1
    versions[name].append((clock, state))

def on_call(snapshot):
    return sum(read(name, snapshot) == "on call" for name in versions)

# 1. A transaction starts, then somebody else commits a change.
start = clock
commit("alice", "on leave")
print("Read Committed sees: ", read("alice", clock))   # fresh snapshot
print("Repeatable Read sees:", read("alice", start))   # snapshot from the start
commit("alice", "on call")

# 2. Write skew. The rule: at least one doctor stays on call.
snapshot = clock                            # both transactions start here
alice_may_leave = on_call(snapshot) >= 2
bob_may_leave = on_call(snapshot) >= 2      # Bob can't see Alice's change
if alice_may_leave: commit("alice", "on leave")
if bob_may_leave: commit("bob", "on leave")
print("Snapshot isolation, on call:", on_call(clock))

# 3. A stricter commit: abort if anything we read has changed since.
versions = {"alice": [(clock, "on call")], "bob": [(clock, "on call")]}
snapshot = clock
for name in ("alice", "bob"):
    changed = any(rows[-1][0] > snapshot for rows in versions.values())
    if changed: print(name, "aborted, must retry")
    else: commit(name, "on leave"); print(name, "committed")
print("With the check, on call:", on_call(clock))
`,
        output: `Read Committed sees:  on leave
Repeatable Read sees: on call
Snapshot isolation, on call: 0
alice committed
bob aborted, must retry
With the check, on call: 1`,
        notes: [
          "`versions` keeps every version of a row with the number of the commit that wrote it. `read` picks the newest one the snapshot is allowed to see.",
          "In part 1 the only difference between the two levels is which snapshot is used: a fresh one, or the one from the start.",
          "In part 2 both checks see two doctors, because both use the same snapshot. The writes touch different rows, so nothing clashes, and nobody is left on call.",
          "In part 3 Bob's transaction notices that a row it read has changed, so it aborts. When it retries it will see one doctor and refuse the leave. Real databases use finer checks than this one.",
        ],
      },
      mistakes: [
        "Reading a value in the application, changing it, and writing it back at Read Committed. A second transaction can do the same in between, and one change is lost. Use `UPDATE ... SET stock = stock - 1`, a row lock, or a version check.",
        "Assuming a level name means the same everywhere. PostgreSQL's Repeatable Read stops a transaction from updating a row that changed after its snapshot. MySQL's lets that update through.",
        "Using Serializable without retry code. In PostgreSQL a transaction can fail with error `40001`, and the application must run the whole transaction again.",
        "Expecting the C in ACID to protect every business rule. The database only enforces rules you declare; the rest depends on correct transactions.",
      ],
      takeaways: [
        "ACID means all or nothing, declared rules hold, controlled overlap, and commits that survive a crash.",
        "Under MVCC, plain reads and writes of the same row don't block each other. Two writers of the same row still do.",
        "Read Committed takes a snapshot per statement; Repeatable Read in PostgreSQL takes one per transaction.",
        "Snapshots alone don't stop write skew. Use Serializable, or lock the rows the decision depends on.",
      ],
    },
    deepDive: [
      "The four standard levels: the SQL standard describes them by the anomalies they must prevent. A database may be stricter than the standard asks.",
      "1. Read Uncommitted: allows a **dirty read**, which means seeing another transaction's uncommitted change. PostgreSQL accepts the name but behaves as Read Committed, so it never shows dirty data.",
      "2. Read Committed: shows only committed data, but the same query can give different answers in one transaction (a **non-repeatable read**). It is the PostgreSQL default.",
      "3. Repeatable Read: rows you have read stay the same. The standard still allows a **phantom read**, where repeating a search finds new rows. PostgreSQL's version prevents phantoms too. It is the default in MySQL's InnoDB engine.",
      "4. Serializable: the result must match some order of running the transactions one at a time.",
      "Two ways to be serializable: **two-phase locking** takes locks on what is read and written and holds them until the end, so transactions wait. **Serializable Snapshot Isolation** (SSI), used by PostgreSQL, lets them run, tracks risky read-write dependencies, and aborts one.",
      "Row versions in PostgreSQL: each row version stores `xmin`, the transaction that created it, and `xmax`, the one that deleted, replaced or locked it. Old versions are removed later by **vacuum**. One very long transaction can hold vacuum back and let tables grow.",
      "How a rollback works: InnoDB uses an **undo log** to restore old values. PostgreSQL marks the transaction as aborted, and readers ignore the row versions it created.",
      "SQLite is different: it allows one writer at a time for the whole database, so its transactions are serializable without row-level machinery.",
    ],
    tradeOffTable: [
      { dimension: "Non-repeatable reads", optionA: "Read Committed: possible", optionB: "Repeatable Read: prevented" },
      { dimension: "Phantom reads", optionA: "SQL standard Repeatable Read: allowed", optionB: "PostgreSQL Repeatable Read: prevented" },
      { dimension: "Write skew", optionA: "Snapshot isolation: possible", optionB: "Serializable: prevented" },
      { dimension: "What you pay", optionA: "Read Committed: the application must guard read-then-write logic", optionB: "Serializable: some transactions wait or must be retried" },
    ],
    interviewQuestions: [
      {
        question: "How can PostgreSQL let people read a row while someone else is updating it?",
        answer:
          "It uses MVCC. An update doesn't overwrite the row; it writes a new version and marks the old one as replaced, using the hidden xmin and xmax fields. Every query has a snapshot that says which transactions count as committed, so a reader simply uses the old version until the writer commits. Read Committed takes a new snapshot for each statement, and Repeatable Read keeps the first one for the whole transaction. Two writers of the same row still wait for each other. The cost is that old versions pile up and vacuum has to clean them, so I'd avoid long-running transactions on busy tables.",
      },
      {
        question: "What is write skew, and how would you prevent it?",
        answer:
          "Write skew is when two transactions read the same data, each makes a decision that looks fine, and they write to different rows, so together they break a rule. The classic case is two doctors who both check that two people are on call, then both take leave. Snapshot isolation misses it because no single row was written twice. I could use Serializable, which aborts one of them, and add retry code. Or I could lock the on-call rows with SELECT ... FOR UPDATE before counting them. Locking is explicit, but it only works on rows that exist. If the rule is about missing rows, I'd use a constraint or Serializable.",
      },
    ],
  },
  {
    id: "btree-vs-lsm",
    category: "Storage Engines",
    title: "B-trees and LSM-trees",
    summary:
      "Two ways to lay out data on disk. B-trees change pages where they are; LSM-trees write new sorted files and merge them later.",
    guide: {
      level: "Intermediate",
      analogy:
        "A B-tree is a well-kept filing cabinet: each paper goes straight into its proper folder, so finding it is quick but filing takes a moment. An LSM-tree is a tray on your desk. New papers go in the tray, you sort a full tray into a bundle, and now and then you merge bundles. Filing is quick, but finding a paper may mean checking several bundles.",
      explain: [
        "A **storage engine** is the part of a database that puts data on disk and finds it again. It has to choose an arrangement, and no arrangement is best for everything. Making writes cheap usually makes reads or disk use a little worse.",
        "A **B-tree** stores sorted keys in fixed-size blocks called **pages**. A page near the top says which page below covers each range of keys, and the bottom pages, or **leaves**, hold the entries. Each page points to many others, so even a large table is only a few levels deep. PostgreSQL indexes, MySQL's InnoDB engine and SQLite all use this family.",
        "To change an entry, a B-tree finds the right leaf and changes that page. If keys arrive in random order, the changed pages are scattered. When a leaf is full, it is split in two.",
        "An **LSM-tree** (log-structured merge-tree) collects writes in a sorted table in memory called the **memtable**. When that fills up, it is written out in one go as a sorted file, an **SSTable**, which is never changed afterwards. RocksDB, Pebble and Cassandra work this way.",
        "So a newer version of a key can sit in a newer file while the old one is still on disk. Reads look at the newest data first. A delete writes a marker called a **tombstone**. A background job, **compaction**, merges files and throws away versions nobody needs.",
      ],
      example: {
        title: "A tiny LSM-tree",
        language: "python",
        code: src`
DELETED = "<deleted>"                 # the tombstone marker
memtable = {}                         # newest data, in memory
sstables = []                         # sorted files, oldest first

def put(key, value):
    memtable[key] = value             # we never look for the old value
    if len(memtable) == 3:            # full: write one sorted file
        sstables.append(dict(sorted(memtable.items())))
        memtable.clear()

def get(key):
    places = [memtable] + sstables[::-1]      # newest first
    for checked, place in enumerate(places, start=1):
        if key in place:
            value = place[key]
            return (None if value == DELETED else value), checked
    return None, len(places)

def compact():
    merged = {}
    for table in sstables:            # oldest first, so newer values win
        merged.update(table)
    live = {k: v for k, v in sorted(merged.items()) if v != DELETED}
    sstables[:] = [live]

for key, value in [("cat", 1), ("ant", 1), ("bee", 1),    # file 0
                   ("cat", 2), ("dog", 1), ("ant", DELETED),  # file 1
                   ("eel", 1)]:                           # still in memory
    put(key, value)

print("files:", sstables)
for key in ("eel", "cat", "bee", "ant"):
    print(key, "-> value, places checked:", get(key))

compact()
print("after compaction:", sstables)
print("bee ->", get("bee"), " ant ->", get("ant"))
`,
        output: `files: [{'ant': 1, 'bee': 1, 'cat': 1}, {'ant': '<deleted>', 'cat': 2, 'dog': 1}]
eel -> value, places checked: (1, 1)
cat -> value, places checked: (2, 2)
bee -> value, places checked: (1, 3)
ant -> value, places checked: (None, 2)
after compaction: [{'bee': 1, 'cat': 2, 'dog': 1}]
bee -> (1, 2)  ant -> (None, 2)`,
        notes: [
          "Both files are sorted by key even though the writes were not. `cat` has a value in each file.",
          "`eel` is found in memory at once. `bee` is only in the oldest file, so three places are checked. That is the read cost of this design.",
          "`ant` was deleted. Its tombstone in the newer file stops the read from finding the old value.",
          "Compaction leaves one file, with one value per key and no tombstone. It can drop the tombstone because every file took part in the merge.",
          "A real engine also writes each change to a log first, so the memtable survives a crash.",
        ],
      },
      mistakes: [
        "Saying \"LSM-trees are faster\". They often take in small random writes better, but compaction rewrites data in the background, and reads may touch several files. Measure your own workload.",
        "Forgetting that a **Bloom filter**, a small summary of the keys in a file, can only say \"definitely not here\" or \"maybe here\". It helps single-key lookups. An ordinary one doesn't help a scan over a range of keys.",
        "Treating deletes as free in an LSM-tree. Many tombstones make scans slow until compaction removes them.",
      ],
      takeaways: [
        "B-tree: find the page, change the page. Reads are predictable.",
        "LSM-tree: write to memory and a log, flush sorted files, merge later.",
        "Compaction moves work from write time to background time; it does not remove it.",
        "Compare designs by read, write and space amplification.",
      ],
    },
    deepDive: [
      "Page sizes: PostgreSQL uses 8 KB pages by default, InnoDB 16 KB and SQLite 4 KB. A wide page holds many keys, which keeps the tree shallow. The upper levels are usually cached in memory, so a lookup often reads only one or two pages from disk.",
      "Tables and indexes: InnoDB stores the table itself inside its primary key B-tree. PostgreSQL keeps rows in a separate area called the **heap**, and its indexes point into it. An update there writes a new row version, so \"updated in place\" describes its index pages, not its rows.",
      "Write amplification: bytes written to disk for each byte the application wrote. A B-tree may write a whole page, plus the log, for one small change. An LSM-tree rewrites the same entry each time compaction moves it.",
      "Read amplification: how much must be read to answer one query. It is usually higher in an LSM-tree, because several files may cover the key. Bloom filters reduce it for single keys.",
      "Space amplification: disk used compared with live data. LSM-trees hold old versions and tombstones for a while. B-trees keep free space inside pages, especially after splits and deletes.",
      "Size-tiered compaction: waits for several files of similar size, then merges them. Entries are rewritten less often, but large merges need spare disk space, and a key can be in many files. It is Cassandra's long-standing default.",
      "Leveled compaction: arranges files in levels, each about ten times larger than the one before by default in RocksDB. Below the first level, files in a level don't overlap, so a key is in at most one of them. Reads and space improve, and data is rewritten more often.",
    ],
    tradeOffTable: [
      { dimension: "Small random writes", optionA: "LSM-tree: collected in memory, written as sorted files", optionB: "B-tree: scattered page changes, plus splits" },
      { dimension: "Reading one key", optionA: "LSM-tree: memory, then possibly several files", optionB: "B-tree: one path from root to leaf" },
      { dimension: "Range scans", optionA: "LSM-tree: merge the sorted files while reading", optionB: "B-tree: walk along neighbouring leaves" },
      { dimension: "Background work", optionA: "LSM-tree: compaction uses disk and CPU", optionB: "B-tree: less merging, but pages can become partly empty" },
    ],
    mermaidDiagram: `flowchart LR
    W["Write"] --> LOG["Append to log"]
    W --> M["Memtable in memory"]
    M -->|"full: flush"| L0["New sorted files"]
    L0 -->|"compaction"| L1["Larger merged files"]
    R["Read"] --> M
    R -->|"if not in memory"| L0
    R -->|"if still not found"| L1`,
    interviewQuestions: [
      {
        question: "Why might an event store use an embedded LSM engine such as Pebble for its indexes instead of PostgreSQL?",
        answer:
          "Suppose the store keeps events in its own log files, and needs small indexes beside them: a table of seen event ids, consumer positions, and events scheduled for later. Those are write-heavy lookups by key. An LSM engine collects the writes in memory and flushes sorted files, so random keys don't cause scattered page writes. Pebble is also a Go library, so there is no second server to call or operate. Keys that start with the scheduled time make \"what is due next\" a simple range scan. The trade-off is that I give up SQL, joins and a database other programs can query, and I have to watch compaction and disk use myself.",
      },
      {
        question: "What is the difference between size-tiered and leveled compaction?",
        answer:
          "Size-tiered compaction waits until there are several files of similar size and merges them into a bigger one. Each entry is rewritten fewer times, so it suits heavy writes. But a key may be spread over many files, and a big merge needs a lot of free disk while old and new files both exist. Leveled compaction keeps files in levels, each around ten times bigger than the last, with no overlapping files inside a level below the first. A read then checks at most one file per level, and less space is wasted. The price is more rewriting. So I'd lean towards tiered for write-heavy data and leveled when reads or disk space matter more.",
      },
    ],
  },
  {
    id: "segmented-wal",
    category: "Storage Engines",
    title: "Write-ahead logging and crash recovery",
    summary:
      "How a database keeps committed data after a crash: write the change to a log first, flush it, and replay the log on restart.",
    guide: {
      level: "Intermediate",
      analogy:
        "A shopkeeper writes each sale in a notebook straight away and updates the big stock ledger in the evening. If the lights go out at noon, the ledger is behind but the notebook is not. The shopkeeper starts from last night's ledger and applies today's notes. The notebook is the write-ahead log.",
      explain: [
        "A database changes data in memory first, because writing every changed page to its place on disk at once would be slow. Memory is lost in a crash, so it needs another way to remember what was committed.",
        "A **write-ahead log** (WAL) is a file that is only added to at the end. The rule: the log record describing a change must be safely on disk before the changed data page is. A transaction counts as committed once its commit record is safely on disk.",
        "\"Safely on disk\" needs care. A normal write only reaches the operating system's memory. `fsync` asks the system to push the file to the storage device, and waits. This wait is often the slowest part of a small transaction.",
        "**Group commit** shares the wait. While one flush is running, other transactions add their records to the log. The next flush covers all of them, so many commits need only one `fsync`.",
        "The log can't grow for ever. At a **checkpoint**, the database makes sure that changes up to some point in the log have reached the data files. **Recovery** after a crash starts from that point and replays what follows. The log is split into files called **segments**, so old ones can be removed or reused.",
      ],
      example: {
        title: "Commit, crash and recover",
        language: "python",
        code: src`
log_buffer = []                       # in memory: lost in a crash
log_disk = []                         # flushed: survives a crash
fsyncs = 0
checkpoint = {"data": {"A": 100, "B": 0}, "position": 0}

def flush():
    global fsyncs
    fsyncs += 1                       # one fsync for everything waiting
    log_disk.extend(log_buffer)
    log_buffer.clear()

def recover():
    data = dict(checkpoint["data"])
    tail = log_disk[checkpoint["position"]:]
    committed = {txn for txn, kind, *_ in tail if kind == "commit"}
    for txn, kind, *change in tail:
        if kind == "set" and txn in committed:
            key, value = change
            data[key] = value
    return data, len(tail)

# T1 and T2 are waiting together, so they share one flush.
log_buffer += [("T1", "set", "A", 70), ("T1", "set", "B", 30), ("T1", "commit")]
log_buffer += [("T2", "set", "C", 5), ("T2", "commit")]
flush()
print("2 commits, fsyncs:", fsyncs)

# Checkpoint: the data files now include everything logged so far.
checkpoint = {"data": recover()[0], "position": len(log_disk)}

log_buffer += [("T3", "set", "A", 50), ("T3", "commit"), ("T4", "set", "B", 999)]
flush()                               # T4's change is flushed, its commit is not
log_buffer += [("T4", "commit")]
log_buffer.clear()                    # CRASH: memory is gone

data, replayed = recover()
print("log records on disk:", len(log_disk), " replayed:", replayed)
print("recovered:", data)
`,
        output: `2 commits, fsyncs: 1
log records on disk: 8  replayed: 3
recovered: {'A': 50, 'B': 30, 'C': 5}`,
        notes: [
          "T1 and T2 commit with a single flush. Neither client may be told \"committed\" before that flush returns.",
          "After the checkpoint, recovery needs only the 3 records that came later, not all 8.",
          "T3 survives: `A` is 50, because its commit record was flushed.",
          "T4's change to `B` reached the disk but its commit record did not, so recovery ignores it and `B` stays 30.",
          "This is simplified. Real engines log changes to pages, and handle unfinished transactions with undo records (InnoDB) or by treating their row versions as aborted (PostgreSQL).",
        ],
      },
      mistakes: [
        "Thinking a successful `write()` means the data is safe. Until `fsync` (or an equivalent) returns, a power cut can lose it.",
        "Turning off the flush at commit to gain speed without knowing the price. With PostgreSQL's `synchronous_commit = off`, a crash can lose the last few commits, though it does not corrupt the database.",
        "Treating the WAL on the same machine as a backup. It protects against a crash, not against losing the disk or running the wrong `DELETE`.",
      ],
      takeaways: [
        "Log first, data pages later.",
        "A commit is durable when its log record has been flushed, not when the data files are updated.",
        "Group commit spreads the cost of one flush over many transactions.",
        "Checkpoints shorten recovery and let old log segments go.",
      ],
    },
    deepDive: [
      "Log sequence number: every record has a position in the log, called an LSN. Each data page remembers the LSN of its last change, so recovery can tell whether the page already contains it.",
      "Segments: PostgreSQL splits its WAL into 16 MB files by default. After a checkpoint, segments that nothing needs are reused or removed. A replica or archive job that has fallen behind can force the server to keep them, which can fill the disk.",
      "Torn pages: a crash can happen when only part of a page has been written. PostgreSQL logs a full copy of each page the first time it changes after a checkpoint. InnoDB writes pages to a separate doublewrite area first.",
      "When fsync fails: retrying is not safe, because the system may already have dropped the unwritten data. PostgreSQL by default stops and recovers from the log instead.",
      "LSM engines: the log protects the memtable. Once a memtable has been flushed to a sorted file, its part of the log is no longer needed.",
      "More uses for the log: PostgreSQL sends the same WAL to its replicas, and archived WAL plus a base backup can restore the database to a chosen moment.",
    ],
    tradeOffTable: [
      { dimension: "When commit returns", optionA: "Flush at commit: after the log is on disk", optionB: "Delayed flush: before the log is on disk" },
      { dimension: "After a power cut", optionA: "Flush at commit: every acknowledged commit is kept", optionB: "Delayed flush: the most recent commits may be lost" },
      { dimension: "Good fit", optionA: "Flush at commit: orders, payments", optionB: "Delayed flush: data you can collect or compute again" },
    ],
    mermaidDiagram: `sequenceDiagram
    participant T1 as Txn 1
    participant T2 as Txn 2
    participant B as Log buffer
    participant D as Disk
    T1->>B: change + commit record
    T2->>B: change + commit record
    B->>D: one fsync for both
    D-->>B: flushed
    B-->>T1: committed
    B-->>T2: committed`,
    interviewQuestions: [
      {
        question: "What is group commit, and why does it help?",
        answer:
          "A commit is only durable once its log record has been flushed to disk, and a flush makes the transaction wait for the storage device. If every transaction flushed alone, one after another, the number of commits per second could not be higher than the number of flushes per second. With group commit, transactions that arrive while a flush is running add their records to the log buffer, and the next flush covers all of them. Throughput rises under load and the promise stays the same: nobody is told \"committed\" before their record is flushed. Some systems also wait briefly on purpose to gather a bigger group, which adds a little latency to each commit.",
      },
      {
        question: "Walk me through what happens when a database restarts after a crash.",
        answer:
          "It finds the last checkpoint, which says how far the data files were known to be complete. It then reads the log from that point and redoes each change that isn't already on its page; comparing the page's log position with the record's shows which are missing. Replay stops at the end of the valid log, using checksums to spot a half-written record. Transactions with no commit record must not take effect. InnoDB rolls them back with undo records, while PostgreSQL just treats their row versions as aborted. The trade-off is in checkpoint frequency: more often means a faster restart, but more disk writes during normal work.",
      },
    ],
  },
  {
    id: "raft-consensus",
    category: "Consensus & Distributed Logs",
    title: "Raft consensus",
    summary:
      "How a group of servers agrees on one ordered list of changes, and keeps working when a minority of them fail or are cut off.",
    guide: {
      level: "Advanced",
      analogy:
        "Picture a five-person committee with one chairperson who writes the minutes. A decision counts only when at least three members have copied it down. If the chairperson disappears, the others elect a new one, and they refuse anyone whose minutes are out of date. Any two groups of three share a member, so an agreed decision can't be forgotten.",
      explain: [
        "Keeping data on several servers protects it from the loss of one. But servers crash, and networks drop or delay messages. **Consensus** is the problem of getting them to agree on the same decisions anyway. **Raft** is a widely used solution, designed to be easier to understand than earlier ones.",
        "The servers agree on a **log**: an ordered list of commands. If every server applies the same commands in the same order, they all end up with the same data. That is called a **replicated state machine**.",
        "One server is the **leader**, and the rest are **followers**. Clients send changes to the leader, which adds them to its log and copies them to the followers. When a **majority** of servers have stored an entry, the leader can treat it as **committed**, which means it will not be lost. A majority of 3 is 2, and of 5 is 3.",
        "The leader sends regular messages called **heartbeats**. A follower that hears nothing for a while becomes a **candidate** and asks for votes. Each election has a number, the **term**. A server votes once per term, and a candidate needs a majority, so a term can have at most one leader.",
        "A server refuses to vote for a candidate whose log is behind its own. A committed entry is on a majority, and a winner needs votes from a majority, so at least one voter has the entry. This is why a new leader always has every committed entry.",
      ],
      example: {
        title: "A network split, a failed leader and a repaired log",
        language: "python",
        code: src`
class Node:
    def __init__(self, name):
        self.name, self.term, self.log = name, 0, []   # log: (term, command)

def newest(node):                         # compare last term, then log length
    return (node.log[-1][0] if node.log else 0, len(node.log))

def elect(candidate, reachable):
    term, votes = candidate.term + 1, 0
    for node in reachable:
        if node.term < term:              # has not voted in this term
            node.term = term
            votes += newest(candidate) >= newest(node)
    result = "leader" if votes >= MAJORITY else "not elected"
    print(f"{candidate.name} term {term}: {votes} votes, {result}")

def replicate(leader, command, reachable):
    leader.log.append((leader.term, command))
    stored = 0
    for node in reachable:                # followers copy the leader's log
        if node.term <= leader.term:
            node.term, node.log = leader.term, list(leader.log)
            stored += 1
    result = "committed" if stored >= MAJORITY else "NOT committed"
    print(f"{leader.name} {command}: on {stored} nodes, {result}")

nodes = n1, n2, n3, n4, n5 = [Node(f"n{i}") for i in range(1, 6)]
MAJORITY = len(nodes) // 2 + 1

elect(n1, nodes)
replicate(n1, "x=1", nodes)

print("-- network split: n1 n2 | n3 n4 n5")
replicate(n1, "x=2", [n1, n2])            # the old leader is cut off
elect(n3, [n3, n4, n5])
replicate(n3, "x=3", [n3, n4, n5])

print("-- network repaired, n3 crashes")
up = [n1, n2, n4, n5]
n2.term = 2                               # n2 hears about term 2
elect(n2, up)                             # its log is behind n4 and n5
elect(n4, up)
replicate(n4, "x=4", up)
print("n1 log:", [command for _, command in n1.log])
`,
        output: `n1 term 1: 5 votes, leader
n1 x=1: on 5 nodes, committed
-- network split: n1 n2 | n3 n4 n5
n1 x=2: on 2 nodes, NOT committed
n3 term 2: 3 votes, leader
n3 x=3: on 3 nodes, committed
-- network repaired, n3 crashes
n2 term 3: 2 votes, not elected
n4 term 4: 4 votes, leader
n4 x=4: on 4 nodes, committed
n1 log: ['x=1', 'x=3', 'x=4']`,
        notes: [
          "During the split, `n1` still believes it is the leader. It can store `x=2` on only two nodes, so the entry is never committed and no client is told that it succeeded.",
          "The side with three nodes elects `n3` in term 2 and carries on.",
          "After the repair, `n2` gets only two votes. `n4` and `n5` hold a newer entry, `x=3`, and refuse it.",
          "`n4` wins and copies its log to the others. The uncommitted `x=2` on `n1` is replaced, and the committed `x=3` is kept even though `n3` is down.",
          "Real Raft sends only the missing entries and saves the term, the vote and the log to disk before replying.",
        ],
      },
      mistakes: [
        "Adding servers to make writes faster. Every write still goes through the leader and needs a majority, so a bigger group is usually slower to commit. Large systems split data into many Raft groups instead.",
        "Using an even number of servers. Four servers need three for a majority, so they survive one failure, the same as three servers do.",
        "Reading from the leader's memory without a check. A cut-off old leader may not know it has been replaced, so it could return old data. It must confirm its position with a majority or hold a valid time-based **lease**.",
      ],
      takeaways: [
        "A majority is needed both to elect a leader and to commit an entry.",
        "Any two majorities overlap, and that is what protects committed data.",
        "2f + 1 servers survive f failures: 3 survive 1, and 5 survive 2.",
        "The minority side of a split can't commit anything. Raft prefers correct answers over staying available.",
      ],
    },
    deepDive: [
      "Random election timeouts: each follower waits a slightly different time before standing for election. Otherwise several would stand together, split the votes and have to try again. The Raft paper suggests 150-300 ms; etcd's default is 1,000 ms, with heartbeats every 100 ms.",
      "Matching logs: with each batch the leader includes the index and term of the entry just before it. A follower that doesn't have that entry refuses, and the leader steps back until the logs agree. Extra entries on the follower are then replaced.",
      "Committing after a change of leader: a new leader may find older-term entries that are already on a majority. It must not count those as committed directly. It commits an entry from its own term, and that commits everything before it. Many systems add an empty entry at the start of a term for this reason.",
      "Linearizable operations: this means the group behaves as if there were one copy of the data and each request happened at one instant. Raft's log provides the order, but a system also needs safe reads, and request ids so that a retried command is not applied twice.",
      "Snapshots: the log can't grow for ever. Each server sometimes saves its current state and drops the log before it. A follower that is far behind gets the snapshot.",
      "Changing the members: switching straight from one set of servers to another could create two separate majorities. Raft either uses **joint consensus**, where a majority of both the old and new sets must agree, or adds and removes one server at a time.",
      "Where it is used: etcd runs one Raft group. CockroachDB runs one per range of keys, so different ranges can have leaders on different servers. Kafka's KRaft mode uses a Raft-based protocol for cluster metadata, while topic data uses Kafka's own replication.",
    ],
    tradeOffTable: [
      { dimension: "Failures survived", optionA: "3 servers: one", optionB: "5 servers: two" },
      { dimension: "Copies needed to commit", optionA: "3 servers: two", optionB: "5 servers: three" },
      { dimension: "If a majority is lost", optionA: "Raft: stops accepting writes", optionB: "Asynchronous replication: can keep going, but may lose or fork data" },
    ],
    mermaidDiagram: `sequenceDiagram
    participant C as Client
    participant L as Leader
    participant F1 as Follower 1
    participant F2 as Follower 2
    C->>L: set x=1
    L->>L: append to own log
    L->>F1: append x=1
    L->>F2: append x=1
    F1-->>L: stored
    Note over L: 2 of 3 have it: committed
    L-->>C: ok
    F2-->>L: stored`,
    interviewQuestions: [
      {
        question: "How does Raft prevent two leaders from both accepting writes during a network split?",
        answer:
          "Two servers can both think they are leader for a short time, but only one can commit. With five servers split into two and three, an old leader on the small side can still add entries to its log, but it only reaches two servers and needs three, so it never confirms those writes. The larger side elects a new leader with a higher term. When the network heals, the old leader sees the higher term, steps down, and its uncommitted entries are replaced. The trade-off is availability: clients on the small side can't write until the split ends. Reads need care as well, so a leader checks with a majority or uses a lease before answering.",
      },
      {
        question: "How does Raft make sure a new leader has all the committed data?",
        answer:
          "Through the voting rule. When a candidate asks for a vote, it sends the term and index of its last log entry. A server refuses if its own log is more up to date: a later last term wins, and with equal terms the longer log wins. A committed entry is stored on a majority, and a candidate needs votes from a majority. Those two groups share at least one server, which would refuse a candidate missing that entry. So the winner must have it. It costs a little availability, because a server that is up but behind can't take over, but committed data never has to be copied back to the leader.",
      },
    ],
  },
  {
    id: "replication-sharding",
    category: "Replication & Sharding",
    title: "Sharding, consistent hashing and hot keys",
    summary:
      "How to split data that no longer fits on one server, how to move as little as possible when servers change, and what to do when one key gets most of the traffic.",
    guide: {
      level: "Intermediate",
      analogy:
        "A library outgrows its building and opens several branches. It could split books by author's surname, so neighbouring names stay together, or by a scrambled code, so every branch gets a fair share. Either way there must be a simple rule for finding a book. And if everyone wants the same bestseller, the branch that has it will be crowded whatever the rule is.",
      explain: [
        "**Sharding** means splitting one data set over several servers, so each holds only a part, called a **shard** or partition. It is different from **replication**, which keeps copies of the same data. Large systems usually do both: split the data, then copy each shard.",
        "You shard when one server can't store the data or keep up with the writes. It makes many things harder, so first try good indexes, a bigger server, caching, and replicas for reads.",
        "The **shard key** is the column that decides where a row lives. **Range sharding** keeps neighbouring keys together, which is good for queries over a range. If new keys always increase, such as timestamps, all new writes go to the last range. **Hash sharding** runs the key through a hash function that scatters it evenly, but a range query must then ask every shard.",
        "The simplest hash rule is `hash(key) % number_of_servers`. Its problem appears when you add a server: the remainder changes for most keys, so most data has to move. **Consistent hashing** places servers and keys on a ring of numbers, and each key belongs to the next server round the ring. A new server takes over only the stretch just before it.",
        "With one position per server, the stretches have very uneven sizes. So each server gets many positions, called **virtual nodes**. The example compares the three approaches.",
      ],
      example: {
        title: "How many keys move when a fifth server is added?",
        language: "python",
        code: src`
import hashlib
from bisect import bisect_right
from collections import Counter

def h(text):                          # the same number on every run
    return int.from_bytes(hashlib.sha256(text.encode()).digest()[:8], "big")

KEYS = [f"user:{i}" for i in range(10_000)]

def modulo(servers):
    return {key: servers[h(key) % len(servers)] for key in KEYS}

def ring(servers, points_each):
    # Give each server several positions on the ring.
    points = sorted((h(f"{s}#{i}"), s) for s in servers for i in range(points_each))
    positions = [position for position, _ in points]
    owner = {}
    for key in KEYS:                  # the next position clockwise owns the key
        index = bisect_right(positions, h(key)) % len(points)
        owner[key] = points[index][1]
    return owner

def report(name, before, after):
    moved = sum(before[key] != after[key] for key in KEYS)
    load = Counter(after.values())
    print(f"{name}: moved {moved}, load per server {min(load.values())} to {max(load.values())}")

four = ["A", "B", "C", "D"]
five = four + ["E"]
report("modulo          ", modulo(four), modulo(five))
report("ring, 1 point   ", ring(four, 1), ring(five, 1))
report("ring, 200 points", ring(four, 200), ring(five, 200))
`,
        output: `modulo          : moved 7973, load per server 1926 to 2103
ring, 1 point   : moved 2768, load per server 750 to 3377
ring, 200 points: moved 1879, load per server 1879 to 2263`,
        notes: [
          "Plain modulo moves 7,973 of 10,000 keys. The load is even, but almost 80% of the data has to travel.",
          "With one point each, fewer keys move, but the load is badly uneven: one server holds 750 keys and another 3,377.",
          "With 200 points each, 1,879 keys move, close to the ideal fifth, and the load is much more even.",
          "`sha256` is used because Python's own `hash()` of text changes from run to run. A shard rule must give the same answer everywhere.",
        ],
      },
      mistakes: [
        "Choosing a shard key with few values, such as `country`. All rows with the same value stay together, so one big country becomes one big shard.",
        "Choosing a shard key that common queries don't include. The query then has to visit every shard, and is as slow as the slowest one.",
        "Expecting hashing to fix a single hot key. Hashing spreads different keys; every request for one key still goes to the same shard.",
      ],
      takeaways: [
        "Replication copies data; sharding divides it.",
        "Range sharding helps range queries; hash sharding helps even spread.",
        "Going from N to N+1 servers, consistent hashing moves about 1 key in N+1. Plain modulo moves most of them.",
        "Pick the shard key from your most frequent queries, and check for hot values.",
      ],
    },
    deepDive: [
      "Range sharding in practice: Spanner and CockroachDB keep keys in sorted ranges, and split and move the ranges automatically. This can't help much if every write goes to the end of the key order, so random ids or a hashed prefix are common there.",
      "Hash sharding in practice: Cassandra and DynamoDB hash only the partition key. Rows inside one partition can still be sorted by a second key, so \"the latest 20 messages in this chat\" remains a cheap query.",
      "Fixed slots instead of a ring: Redis Cluster divides keys into 16,384 slots and records which server owns each slot. Adding a server means moving some slots. The number of slots never changes, so a key's slot never does either.",
      "Hot keys: a celebrity's profile or a flash-sale item can overload one shard. The remedy depends on the kind of load.",
      "1. Mostly reads: cache the value close to the application for a short time, or read from replicas.",
      "2. Mostly writes: split one key into several, such as `likes:42:0` to `likes:42:9`, and write to a random one. This is called **salting**. Reading the total now means reading all ten.",
      "Joins across shards: if related tables share a shard key, such as `customer_id`, their matching rows are on the same shard and a join stays local. Small lookup tables can be copied to every shard.",
      "Transactions across shards: **two-phase commit** asks every shard to prepare, then tells them all to commit. If the coordinator fails in between, prepared shards may have to wait while holding locks. A **saga** runs separate local transactions and undoes earlier steps with compensating ones, so other users can see the steps in between.",
    ],
    tradeOffTable: [
      { dimension: "Range queries", optionA: "Range sharding: ask one or a few shards", optionB: "Hash sharding: ask every shard" },
      { dimension: "Keys that always increase", optionA: "Range sharding: the last shard gets all new writes", optionB: "Hash sharding: writes are spread out" },
      { dimension: "Adding a server", optionA: "Consistent hashing or fixed slots: a small share moves", optionB: "Hash modulo server count: most keys move" },
      { dimension: "Cross-shard changes", optionA: "Two-phase commit: all or nothing, but can block", optionB: "Saga: no long locks, but steps are visible and must be undone" },
    ],
    mermaidDiagram: `flowchart LR
    C["Request for user 42"] --> R["Router: hash the shard key"]
    R -->|"range 1"| A["Shard A"]
    R -->|"range 2"| B["Shard B"]
    R -->|"range 3"| D["Shard C"]
    A --> AR["Replica of A"]
    B --> BR["Replica of B"]
    D --> DR["Replica of C"]`,
    interviewQuestions: [
      {
        question: "One celebrity account is overloading a single shard. What do you do?",
        answer:
          "First I'd find out whether the load is reads or writes. For reads, I'd cache the profile in the application or in Redis with a short lifetime, and send reads to replicas if slightly old data is acceptable. For writes, such as a like counter, I'd split the key into, say, ten sub-keys and write to a random one. A read then adds up ten values, or uses a total refreshed every few seconds. Salting makes writes scale but makes reads more expensive and less exact, so I'd do it only for keys known to be hot. The sub-keys are hashed separately, so some may still share a server. I'd check the spread.",
      },
      {
        question: "How would you choose a shard key for an orders table?",
        answer:
          "I'd start from the queries. If most requests are \"show this customer's orders\", customer_id is a good key: those rows live together, so the query and its joins stay on one shard, and there are many customers, so data spreads well. The weak points are looking up an order by its own id, which I'd fix by including the customer id in the order id, and one huge customer, which may need its own shard or a compound key. Sharding by order_id spreads better, but every customer page would then ask all shards. Sharding by date puts all new writes on one shard. Changing the key later means rewriting the data.",
      },
    ],
  },
];
