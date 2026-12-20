import { useState } from "react";
import { Code2, ListChecks } from "lucide-react";
import McqForm from "./McqForm";
import ProblemForm from "./ProblemForm";

/** Adds a question: first the choice between a coding problem and an MCQ, then the form for it. */
export default function QuestionForm({ kind: first = "coding", onDone, codingIntro, mcqIntro, ...rest }) {
  const [kind, setKind] = useState(first);
  return (
    <>
      <div className="langs" role="group" aria-label="Kind of question" style={{ marginBottom: 14 }}>
        <button type="button" className={kind === "coding" ? "on" : ""} aria-pressed={kind === "coding"} onClick={() => setKind("coding")}>
          <Code2 className="h-4 w-4" style={{ display: "inline", verticalAlign: -3 }} /> Coding problem
        </button>
        <button type="button" className={kind === "mcq" ? "on" : ""} aria-pressed={kind === "mcq"} onClick={() => setKind("mcq")}>
          <ListChecks className="h-4 w-4" style={{ display: "inline", verticalAlign: -3 }} /> MCQ
        </button>
      </div>
      {kind === "coding" ? (
        <ProblemForm {...rest} intro={codingIntro} onDone={(p) => onDone?.(p, "coding")} />
      ) : (
        <McqForm {...rest} intro={mcqIntro} onDone={(m) => onDone?.(m, "mcq")} />
      )}
    </>
  );
}
