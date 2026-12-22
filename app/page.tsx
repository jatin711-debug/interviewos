import { Dashboard } from "@/components/dashboard/Dashboard";
import { FLASHCARDS } from "@/data/cs_fundamentals";
import { DSA_PROBLEM_SUMMARIES } from "@/data/dsa/index-meta";
import { DS_LESSONS } from "@/data/ds-course";
import { PYTHON_LESSONS } from "@/data/python-course";

// Server Component: full lesson/problem/flashcard bodies stay out of the dashboard bundle.
export default function DashboardPage() {
  return (
    <Dashboard
      catalog={{
        problems: DSA_PROBLEM_SUMMARIES.map(({ id, slug, category }) => ({ id, slug, category })),
        flashcards: FLASHCARDS.map(({ id, category }) => ({ id, category })),
        lessonIds: PYTHON_LESSONS.map((lesson) => lesson.id),
        dsLessonIds: DS_LESSONS.map((lesson) => lesson.id),
      }}
    />
  );
}
