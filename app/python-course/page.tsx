"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, BookOpen, Check, CheckCircle2, ChevronDown, Circle, Code2, GraduationCap, Lightbulb, Network, Search } from "lucide-react";
import { PageHeader, ProgressCard, primaryButton, secondaryButton } from "@/components/PageHeader";
import { PYTHON_COURSE, PYTHON_LESSONS } from "@/data/python-course";
import { topicsForLesson } from "@/data/topic-links";
import { loadPythonGuide, type PyGuide } from "@/data/python-guides";
import { CodeNotes, GuideIntro, GuideWrapUp } from "@/components/PythonGuide";
import { PythonChallenge } from "@/components/PythonChallenge";
import { PythonLessonExample } from "@/components/PythonLessonExample";
import type { PythonCourseProgress, UserState } from "@/lib/storage";
import { apiFetch } from "@/lib/local-api";

// Progress used to live only in localStorage; it is moved into the saved workspace state once.
const LEGACY_PROGRESS_KEY = "interviewos:python-course:completed:v1";
const LEGACY_CURRENT_KEY = "interviewos:python-course:current:v1";
const LESSON_IDS = new Set(PYTHON_LESSONS.map(lesson => lesson.id));
const CHALLENGE_COUNT = PYTHON_LESSONS.filter(lesson => lesson.challenge).length;
const panel = "rounded-2xl border border-line bg-panel";

const LEVEL = { Beginner: "bg-success-bg text-success", Intermediate: "bg-info-bg text-info", Advanced: "bg-warn-bg text-warn" } as const;

type Progress = Required<Pick<PythonCourseProgress, "completed" | "exercises">> & { currentLessonId?: string };
const EMPTY: Progress = { completed: [], exercises: {} };

function normalize(course: PythonCourseProgress | undefined): Progress {
  return {
    completed: [...new Set((course?.completed ?? []).filter(id => LESSON_IDS.has(id)))],
    exercises: course?.exercises ?? {},
    currentLessonId: course?.currentLessonId,
  };
}

async function saveCourse(patch: Partial<PythonCourseProgress>): Promise<Progress> {
  const response = await apiFetch("/api/state", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pythonCourse: patch }) });
  const data = await response.json() as { error?: string; state?: UserState };
  if (!response.ok || !data.state) throw new Error(data.error || "Unable to save progress.");
  return normalize(data.state.pythonCourse);
}

function readLegacyProgress(): { completed: string[]; current?: string } {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(LEGACY_PROGRESS_KEY) || "[]");
    const completed = Array.isArray(stored) ? stored.filter((id): id is string => typeof id === "string" && LESSON_IDS.has(id)) : [];
    const current = localStorage.getItem(LEGACY_CURRENT_KEY);
    return { completed, current: current && LESSON_IDS.has(current) ? current : undefined };
  } catch { return { completed: [] }; }
}

export default function PythonCoursePage() {
  const [selectedId, setSelectedId] = useState(PYTHON_LESSONS[0].id);
  const [progress, setProgress] = useState<Progress>(EMPTY);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [hintOpen, setHintOpen] = useState(false);
  // Below xl the curriculum sits above the lesson, so it starts collapsed on phones and tablets.
  const [listOpen, setListOpen] = useState(false);
  /** Tagged with its lesson so a slow download can never show under another lesson. */
  const [guideFor, setGuideFor] = useState<{ id: string; guide?: PyGuide } | null>(null);
  const lessonRef = useRef<HTMLElement>(null);
  const progressRef = useRef(progress);
  progressRef.current = progress;

  useEffect(() => {
    let cancelled = false;
    const requested = new URLSearchParams(window.location.search).get("lesson");
    const deepLinked = requested && LESSON_IDS.has(requested) ? requested : undefined;
    if (deepLinked) setSelectedId(deepLinked);
    const legacy = readLegacyProgress();
    (async () => {
      try {
        const response = await apiFetch("/api/state");
        if (!response.ok) throw new Error("Unable to load progress.");
        let course = normalize((await response.json() as UserState).pythonCourse);
        const missing = legacy.completed.filter(id => !course.completed.includes(id));
        const current = course.currentLessonId ?? legacy.current;
        if (missing.length || (current && current !== course.currentLessonId)) {
          course = await saveCourse({ ...(missing.length ? { completed: [...course.completed, ...missing] } : {}), ...(current ? { currentLessonId: current } : {}) });
        }
        try { localStorage.removeItem(LEGACY_PROGRESS_KEY); localStorage.removeItem(LEGACY_CURRENT_KEY); } catch { /* already migrated */ }
        if (cancelled) return;
        setProgress(course);
        if (!deepLinked && course.currentLessonId && LESSON_IDS.has(course.currentLessonId)) setSelectedId(course.currentLessonId);
      } catch {
        if (cancelled) return;
        setProgress({ ...EMPTY, completed: legacy.completed });
        if (!deepLinked && legacy.current) setSelectedId(legacy.current);
        setError("Could not load your saved progress. Changes you make now may not be saved. Reload the page to try again.");
      } finally {
        if (!cancelled) setLoaded(true);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const { completed, exercises } = progress;
  const selected = PYTHON_LESSONS.find(item => item.id === selectedId) || PYTHON_LESSONS[0];
  const module = PYTHON_COURSE.find(item => item.lessons.some(lesson => lesson.id === selected.id))!;
  const index = PYTHON_LESSONS.findIndex(item => item.id === selected.id);
  const done = completed.includes(selected.id);
  const guide = guideFor?.id === selected.id ? guideFor.guide : "loading";
  const lessonGuide = guide === "loading" ? undefined : guide;
  useEffect(() => {
    let live = true;
    const show = (loadedGuide?: PyGuide) => { if (live) setGuideFor({ id: selected.id, guide: loadedGuide }); };
    loadPythonGuide(module.id, selected.id).then(show, () => show()); // without a guide the short version is shown
    return () => { live = false; };
  }, [module.id, selected.id]);
  const percentage = Math.round(completed.length / PYTHON_LESSONS.length * 100);
  const challengesPassed = PYTHON_LESSONS.filter(lesson => lesson.challenge && exercises[lesson.id]).length;
  const nextIncomplete = PYTHON_LESSONS.find(item => !completed.includes(item.id));
  const dsaTopics = topicsForLesson(selected.id);
  const filtered = useMemo(() => PYTHON_COURSE.map(group => ({ ...group, lessons: group.lessons.filter(lesson => `${lesson.title} ${lesson.summary} ${group.title}`.toLowerCase().includes(query.trim().toLowerCase())) })).filter(group => group.lessons.length), [query]);

  function select(id: string) {
    setSelectedId(id); setHintOpen(false);
    setListOpen(false);
    const url = new URL(window.location.href);
    url.searchParams.set("lesson", id);
    window.history.replaceState(null, "", url);
    if (loaded) saveCourse({ currentLessonId: id }).catch(() => { /* resuming position is best effort */ });
    requestAnimationFrame(() => lessonRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  async function update(next: Progress, patch: Partial<PythonCourseProgress>, failure: string) {
    const previous = progressRef.current;
    setProgress(next);
    try { setProgress(await saveCourse(patch)); setError(""); }
    catch { setProgress(previous); setError(failure); }
  }

  function toggleComplete() {
    const list = done ? completed.filter(id => id !== selected.id) : [...completed, selected.id];
    update({ ...progress, completed: list }, { completed: list }, "Could not save your progress. Your browser storage may be full or blocked.");
  }

  function challengePassed(lessonId: string, code: string) {
    const current = progressRef.current;
    const list = current.completed.includes(lessonId) ? current.completed : [...current.completed, lessonId];
    const result = { passedAt: new Date().toISOString(), code };
    update({ ...current, completed: list, exercises: { ...current.exercises, [lessonId]: result } }, { completed: list, exercises: { [lessonId]: result } }, "You passed, but your progress could not be saved. Your browser storage may be full or blocked. Run the checks again to retry.");
  }

  return <div className="mx-auto max-w-[1700px] px-4 pb-12 pt-6 sm:px-7 lg:px-10 lg:pt-9">
    <PageHeader
      title="Python foundations"
      description="From variables to threads, async and CPython internals. Each lesson explains the idea in plain English, walks through the code and ends with a graded challenge."
      actions={<>
        <button onClick={() => { setQuery(""); select((nextIncomplete || PYTHON_LESSONS[0]).id); }} className={primaryButton}>{completed.length ? "Continue learning" : "Start learning"}<ArrowRight className="h-4 w-4"/></button>
        <Link href="/python-playground" className={secondaryButton}><Code2 className="h-4 w-4"/>Open the playground</Link>
      </>}
      aside={<ProgressCard label="Lessons completed" done={loaded ? completed.length : null} total={PYTHON_LESSONS.length} unit="lessons" note={`${PYTHON_COURSE.length} modules · ${loaded ? challengesPassed : "—"}/${CHALLENGE_COUNT} challenges passed`}/>}
    />
    {error && <div role="alert" className="mt-4 rounded-lg border border-warn-line bg-warn-bg px-4 py-3 text-sm text-warn">{error}</div>}
    <div className="mt-7 grid items-start gap-5 xl:grid-cols-[300px_minmax(0,1fr)]">
      <aside className={`${panel} min-w-0 p-4`} aria-label="Course curriculum"><div className="flex items-center justify-between"><div><h2 className="text-sm font-semibold text-ink">Course curriculum</h2><p className="mt-1 text-xs text-faint">{PYTHON_LESSONS.length} lessons</p></div><GraduationCap className="h-5 w-5 text-accent-soft"/></div><button onClick={() => setListOpen(!listOpen)} aria-expanded={listOpen} aria-controls="python-curriculum" className="mt-3 flex w-full items-center justify-between gap-2 rounded-lg border border-line-strong bg-sunken px-3 py-2.5 text-left text-sm text-body xl:hidden"><span className="min-w-0 truncate"><span className="text-faint">Lesson {index + 1}/{PYTHON_LESSONS.length} · </span>{selected.title}</span><span className="flex shrink-0 items-center gap-1 text-xs font-semibold text-accent-soft">{listOpen ? "Hide" : "All lessons"}<ChevronDown className={`h-4 w-4 transition ${listOpen ? "rotate-180" : ""}`}/></span></button><div id="python-curriculum" className={listOpen ? "" : "hidden xl:block"}><label className="relative mt-4 block"><span className="sr-only">Search lessons</span><Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-faint"/><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search lessons…" className="w-full rounded-lg border border-line-strong bg-sunken py-2.5 pl-9 pr-3 text-sm text-ink outline-none placeholder:text-faint focus:border-line-accent"/></label>
        <div className="mt-4 max-h-[60vh] xl:max-h-[700px] space-y-3 overflow-y-auto border-t border-line pt-3">{filtered.map(group => {const original = PYTHON_COURSE.find(item => item.id === group.id)!; const count = original.lessons.filter(item => completed.includes(item.id)).length; return <div key={group.id}><div className="flex items-center justify-between gap-2 px-2 pb-1 pt-2"><p className="text-xs font-bold uppercase tracking-[0.08em] text-subtle">{group.title}</p><span className="shrink-0 text-xs text-faint">{count}/{original.lessons.length}</span></div><div className="space-y-0.5">{group.lessons.map(item => <button key={item.id} onClick={() => select(item.id)} aria-pressed={selected.id === item.id} className={`flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2.5 text-left text-[13px] leading-5 transition ${selected.id === item.id ? "bg-tint-strong text-ink" : "text-subtle hover:bg-raised hover:text-ink"}`}>{completed.includes(item.id) ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent-soft"/> : <Circle className="mt-0.5 h-4 w-4 shrink-0 text-faint"/>}<span>{item.title}</span></button>)}</div></div>})}{!filtered.length && <p className="px-2 py-4 text-sm text-subtle">No lessons match. Try another search.</p>}</div></div>
      </aside>
      <section ref={lessonRef} aria-label="Current lesson" className="min-w-0 space-y-5 scroll-mt-20 md:scroll-mt-6"><div className="flex flex-wrap items-center justify-between gap-2 text-xs text-faint"><span>{module.title} <span className="mx-1 text-faint">/</span> Lesson {index + 1} of {PYTHON_LESSONS.length}</span></div>
        <section className={`${panel} p-6 sm:p-7`}><div className="flex flex-wrap items-center gap-2"><span className="inline-flex items-center gap-1.5 rounded-md bg-tint-strong px-2.5 py-1.5 text-xs font-semibold text-accent-soft"><BookOpen className="h-3.5 w-3.5"/>{module.title}</span>{lessonGuide && <span className={`rounded-md px-2.5 py-1.5 text-xs font-semibold ${LEVEL[lessonGuide.level]}`}>{lessonGuide.level}</span>}{done && <span className="inline-flex items-center gap-1 text-xs font-medium text-accent-soft"><CheckCircle2 className="h-3.5 w-3.5"/>Completed</span>}</div><h2 className="mt-4 text-2xl font-semibold tracking-[-0.035em] text-ink sm:text-3xl">{selected.title}</h2><p className="mt-3 max-w-3xl text-base leading-7 text-subtle">{selected.summary}</p>
          {guide === "loading" && <p className="mt-6 text-sm text-faint">Loading the explanation…</p>}
          {lessonGuide && <GuideIntro guide={lessonGuide}/>}
          {guide === undefined && <div className="mt-6 border-t border-line pt-5"><h3 className="text-base font-semibold text-ink">What to understand</h3><ul className="mt-4 max-w-3xl space-y-4">{selected.concepts.map((concept,i)=><li key={i} className="flex gap-3 text-[15px] leading-7 text-body"><span className="mt-3 h-1.5 w-1.5 shrink-0 rounded-full bg-accent"/><span>{concept}</span></li>)}</ul></div>}
          {dsaTopics.length > 0 && <p className="mt-5 flex flex-wrap items-center gap-x-2.5 gap-y-1 border-t border-line pt-4 text-xs"><span className="flex items-center gap-1 text-faint"><Network className="h-3.5 w-3.5"/> Use it in DSA:</span>{dsaTopics.map(topic => <Link key={topic} href={`/dsa?topic=${encodeURIComponent(topic)}`} className="text-accent-soft underline-offset-2 hover:text-ink hover:underline">{topic}</Link>)}</p>}
        </section>
        {lessonGuide && <>
          <PythonLessonExample key={`simple-${selected.id}`} heading="Start small" lesson={{ title: `${selected.title} (small example)`, code: lessonGuide.simpleCode, output: lessonGuide.simpleOutput, runtime: lessonGuide.simpleRuntime ?? "browser" }}/>
          <CodeNotes title="How this code works" notes={lessonGuide.codeNotes}/>
        </>}
        <PythonLessonExample key={selected.id} heading={lessonGuide ? "A fuller example" : undefined} lesson={selected}/>
        {lessonGuide && <>
          <CodeNotes title="Walking through the fuller example" notes={lessonGuide.exampleNotes}/>
          <GuideWrapUp guide={lessonGuide} reference={selected.concepts}/>
        </>}
        {selected.challenge && (loaded
          ? <PythonChallenge key={`challenge-${selected.id}`} lessonId={selected.id} challenge={selected.challenge} solutionNotes={lessonGuide?.solutionNotes} passedCode={exercises[selected.id]?.code} passedAt={exercises[selected.id]?.passedAt} onPassed={code => challengePassed(selected.id, code)}/>
          : <div className={`${panel} p-5 text-sm text-faint`}>Loading your challenge…</div>)}
        <section className="rounded-2xl border border-line bg-tint p-5 sm:p-6"><p className="flex items-center gap-2 text-sm font-semibold text-ink"><Lightbulb className="h-4 w-4 text-accent"/>{selected.challenge ? "Explore further" : "Practice it"}</p><p className="mt-3 text-sm leading-6 text-body">{selected.exercise}</p><button onClick={() => setHintOpen(!hintOpen)} aria-expanded={hintOpen} className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-accent-soft hover:text-ink">{hintOpen ? "Hide hint" : "Show hint"}<ChevronDown className={`h-3.5 w-3.5 transition ${hintOpen ? "rotate-180" : ""}`}/></button>{hintOpen && <p className="mt-3 rounded-lg border border-line-strong bg-tint p-3 text-sm leading-6 text-body">{selected.hint}</p>}</section>
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-panel p-4"><button onClick={() => select(PYTHON_LESSONS[index-1].id)} disabled={index===0} className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-subtle hover:bg-tint-strong disabled:opacity-35"><ArrowLeft className="h-4 w-4"/>Previous</button><button onClick={toggleComplete} disabled={!loaded} className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-semibold transition disabled:opacity-50 ${done ? "border-line-accent bg-tint-strong text-accent-soft hover:bg-tint-strong" : "border-line-accent bg-accent text-accent-ink hover:bg-accent-hover"}`}><Check className="h-4 w-4"/>{done ? "Completed · undo" : "Mark as complete"}</button><button onClick={() => select(PYTHON_LESSONS[index+1].id)} disabled={index===PYTHON_LESSONS.length-1} className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-body hover:bg-tint-strong disabled:opacity-35">Next<ArrowRight className="h-4 w-4"/></button></div>
        <p className="pb-2 text-xs leading-5 text-faint">Passing a lesson&apos;s challenge marks it complete; you can also mark lessons yourself. Progress is saved with the rest of your workspace. <a href={selected.source} target="_blank" rel="noreferrer" className="text-accent-soft underline decoration-faint underline-offset-4">Read the official documentation ↗</a></p>
      </section>
    </div>
  </div>;
}
