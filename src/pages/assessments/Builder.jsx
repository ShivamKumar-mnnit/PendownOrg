import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Clock, Pencil, Plus } from "lucide-react";
import { Page } from "../../components/ui";
import { Empty, ErrorNote, Loading } from "../../components/DataState";
import { apost, aput, fmtMinutes, num, useAssess } from "../../lib/assessments";
import { fmtWhen } from "../../lib/data";
import { usePageSEO } from "../../lib/seo";
import InfoForm from "./InfoForm";
import { Crumbs } from "./parts";
import QuestionForm from "./QuestionForm";

// Creating an assessment: first a page with the name and times, then the questions, one after the
// other. There the left bar shows the details and lists the questions with the running total.
// "Finish" opens the panel.

export default function Builder() {
  const { id } = useParams();
  const navigate = useNavigate();
  usePageSEO({ title: id ? "Add questions" : "Create an assessment", description: "Create an assessment.", path: "/assessments/new", noindex: true });
  const loaded = useAssess(id ? `/admin/assessments/${encodeURIComponent(id)}` : null);
  const [view, setView] = useState(null);
  useEffect(() => setView(loaded.data), [loaded.data]);

  if (!id)
    return (
      <Page narrow={1080}>
        <Crumbs items={[["Assessments", "/assessments"], ["Create"]]} />
        <header className="as-head">
          <div>
            <h1>Create an assessment</h1>
            <p>Step 1 of 2: basic details. You add the questions next. Students see nothing until you publish.</p>
          </div>
        </header>
        <section className="panel">
          <InfoForm wide submitText="Next" onSaved={(v) => navigate(`/assessments/${v.assessment.id}/build`, { replace: true })} />
        </section>
      </Page>
    );
  if (loaded.error)
    return (
      <Page narrow={620}>
        <ErrorNote error={loaded.error} onRetry={loaded.reload} />
      </Page>
    );
  if (!view)
    return (
      <Page narrow={620}>
        <Loading />
      </Page>
    );
  if (!view.editable)
    return (
      <Page narrow={620}>
        <Empty title="This assessment has started">
          It can't be changed any more. <Link to={`/assessments/${id}/manage`}>Open the panel</Link>
        </Empty>
      </Page>
    );
  return <Editor view={view} setView={setView} />;
}

function Editor({ view, setView }) {
  const navigate = useNavigate();
  const { assessment: a, questions } = view;
  const [info, setInfo] = useState(false);
  const [current, setCurrent] = useState(null); // the question being changed, null: a new one
  const [round, setRound] = useState(0); // a new key empties the form
  const [dirty, setDirty] = useState(false);
  const [saved, setSaved] = useState("");
  const total = questions.reduce((sum, q) => sum + q.marks, 0);
  const manage = `/assessments/${a.id}/manage`;

  function choose(q) {
    if (dirty && !confirm("Leave this question without saving?")) return;
    setCurrent(q);
    setDirty(false);
    setSaved("");
    setRound((n) => n + 1);
  }
  async function save(body, button) {
    const path = `/admin/assessments/${a.id}/questions`;
    const q = current ? await aput(`${path}/${current.id}`, body) : await apost(path, body);
    setView({ ...view, questions: current ? questions.map((x) => (x.id === q.id ? q : x)) : [...questions, q] });
    setDirty(false);
    if (button === "finish") return navigate(manage);
    setSaved(current ? "Question changed." : `Question ${questions.length + 1} saved.`);
    setCurrent(null);
    setRound((n) => n + 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const number = current ? questions.findIndex((q) => q.id === current.id) + 1 : questions.length + 1;
  return (
    <Page>
      <Crumbs items={[["Assessments", "/assessments"], [a.title, manage], ["Questions"]]} />
      <div className="bld">
        <aside className="bld-side">
          <section className="panel">
            <div className="qf-top">
              <h2 className="as-h2">{info ? "Basic details" : a.title}</h2>
              {!info && (
                <button type="button" className="ib" aria-label="Edit the basic details" onClick={() => setInfo(true)}>
                  <Pencil className="h-4 w-4" />
                </button>
              )}
            </div>
            {info ? (
              <InfoForm
                initial={a}
                submitText="Save"
                onCancel={() => setInfo(false)}
                onSaved={(v) => {
                  setView(v);
                  setInfo(false);
                }}
              />
            ) : (
              <p className="bld-info">
                <Clock className="h-4 w-4" /> {fmtWhen(a.startsAt)}, {fmtMinutes(a.durationMinutes)}
              </p>
            )}
          </section>
          <section className="panel">
            <div className="bld-total">
              <span>Total score</span>
              <b>{num(total)}</b>
            </div>
            {questions.length > 0 && (
              <ol className="bld-list">
                {questions.map((q, i) => (
                  <li key={q.id}>
                    <button type="button" className={current?.id === q.id ? "on" : ""} aria-current={current?.id === q.id || undefined} onClick={() => choose(q)}>
                      <i>{i + 1}</i>
                      <span>{q.title}</span>
                      <b>{num(q.marks)}</b>
                    </button>
                  </li>
                ))}
              </ol>
            )}
            <button type="button" className={`bld-new${current ? "" : " on"}`} onClick={() => current && choose(null)}>
              <Plus className="h-4 w-4" /> New question
            </button>
          </section>
        </aside>
        <div style={{ minWidth: 0 }}>
          {saved && (
            <p className="note ok" role="status" style={{ marginTop: 0 }}>
              {saved}
            </p>
          )}
          <QuestionForm
            key={`${current?.id || "new"}:${round}`}
            initial={current}
            number={number}
            onSave={save}
            onDirty={setDirty}
            onBlank={(button) => {
              if (button !== "finish" || !questions.length) return false;
              navigate(manage);
              return true;
            }}
            buttons={[
              { id: "next", text: current ? "Save question" : "Add next question", ghost: true },
              { id: "finish", text: "Finish" },
            ]}
          >
            {current && (
              <button type="button" className="linkish" onClick={() => choose(null)}>
                <ArrowLeft className="h-4 w-4" style={{ display: "inline" }} /> Back to a new question
              </button>
            )}
          </QuestionForm>
        </div>
      </div>
    </Page>
  );
}
