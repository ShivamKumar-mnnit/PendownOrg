import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import CodeMirror from "@uiw/react-codemirror";
import { githubDark, githubLight } from "@uiw/codemirror-theme-github";
import { CheckCircle2, ChevronLeft, Play, Send, XCircle } from "lucide-react";
import { Page } from "../components/ui";
import { ErrorNote, Loading, Status } from "../components/DataState";
import RunOutput from "../components/RunOutput";
import RequireAuth from "../components/RequireAuth";
import { DoneTick, ProblemMarks, withMarks } from "../components/ProblemMarks";
import { runCode } from "../lib/compiler";
import { LANGUAGES, getLanguage } from "../lib/editorLanguages";
import { diffClass, fmtWhen, get, itemsOf, label, post, useData } from "../lib/data";
import { useIsDark } from "../lib/useIsDark";
import { usePageSEO } from "../lib/seo";

// One coding problem: statement on the left, editor on the right.
// Run: the compiler (api.anobyt.in) with the student's own input.
// Submit: POST /problems/{id}/submit, then GET /problems/submissions/{id} every 2 s until DONE.

const draftKey = (id, lang) => `anobyt_draft_${id}_${lang}`;
const readDraft = (id, lang) => {
  try {
    return localStorage.getItem(draftKey(id, lang));
  } catch {
    return null;
  }
};

export default function Problem() {
  return (
    <RequireAuth>
      <Solve />
    </RequireAuth>
  );
}

function Solve() {
  const { id } = useParams();
  const prob = useData(`/problems/${encodeURIComponent(id)}`);
  usePageSEO({ title: prob.data?.title || "Coding problem", description: "Solve this coding problem on Anobyt.", path: `/problem/${id}`, noindex: true });

  if (prob.loading && !prob.data) return <Page narrow={520}><Loading text="Loading the problem…" /></Page>;
  if (prob.error)
    return (
      <Page narrow={620}>
        <ErrorNote error={prob.error} onRetry={prob.reload} />
        <Link className="linkish" to="/problems">
          ← All problems
        </Link>
      </Page>
    );
  return <Workspace p={prob.data} />;
}

function Workspace({ p: loaded }) {
  const [marks, setMarks] = useState(null);
  const p = withMarks(loaded, marks);
  const isDark = useIsDark();
  const langs = LANGUAGES.map((l) => l.id);
  const [lang, setLang] = useState(() => Object.keys(p.starterCode || {}).find((l) => langs.includes(l)) || "python");
  const starter = (l) => p.starterCode?.[l] ?? getLanguage(l).boilerplate;
  const [code, setCode] = useState(() => readDraft(p.id, lang) ?? starter(lang));
  const [stdin, setStdin] = useState(p.examples?.[0]?.input || "");
  const [running, setRunning] = useState(false);
  const [run, setRun] = useState(null);
  const [runErr, setRunErr] = useState("");
  const [sub, setSub] = useState(null);
  const [subErr, setSubErr] = useState(null);
  const [tab, setTab] = useState("statement");
  const [bump, setBump] = useState(0);
  const poll = useRef(null);
  const language = getLanguage(lang);
  const extensions = useMemo(() => [language.extension()], [language]);

  useEffect(() => () => clearTimeout(poll.current), []);

  function changeCode(v) {
    setCode(v);
    try {
      localStorage.setItem(draftKey(p.id, lang), v);
    } catch {
      /* storage full or blocked */
    }
  }
  function changeLang(l) {
    setLang(l);
    setCode(readDraft(p.id, l) ?? starter(l));
  }

  async function doRun() {
    setRunning(true);
    setRunErr("");
    setRun(null);
    try {
      setRun(await runCode({ language: lang, code, stdin }));
    } catch (e) {
      setRunErr(e.message);
    }
    setRunning(false);
  }

  async function doSubmit() {
    clearTimeout(poll.current);
    setSubErr(null);
    setTab("result");
    try {
      let s = await post(`/problems/${p.id}/submit`, { language: lang, code });
      setSub(s);
      const tick = async () => {
        try {
          s = await get(`/problems/submissions/${s.id}`);
          setSub(s);
          if (s.status === "DONE") {
            if (s.verdict === "ACCEPTED") setMarks((m) => ({ ...withMarks(loaded, m), solved: true, done: true }));
            return setBump((n) => n + 1);
          }
        } catch (e) {
          if (e.status !== 0) return setSubErr(e);
        }
        poll.current = setTimeout(tick, 2000);
      };
      poll.current = setTimeout(tick, 2000);
    } catch (e) {
      setSubErr(e);
    }
  }

  const judging = sub && sub.status !== "DONE";
  const unpublished = p.status && p.status !== "PUBLISHED";

  return (
    <div className="solve">
      <section className="solve-left">
        {/* Authors can open their own problem before it is published (the server allows only them). */}
        <Link className="linkish" to={unpublished ? "/problems?tab=mine" : "/problems"}>
          <ChevronLeft className="h-4 w-4" style={{ display: "inline", verticalAlign: -3 }} /> {unpublished ? "My problems" : "All problems"}
        </Link>
        {unpublished && (
          <p className="note" style={{ margin: "8px 0 0" }}>
            {p.status === "PENDING_REVIEW" ? "In review" : label(p.status)}: only you can see and practise this problem. It shows in All problems once an admin publishes it.
          </p>
        )}
        <div className="solve-title">
          <DoneTick p={p} onChange={setMarks} />
          <h1>{p.title}</h1>
          <ProblemMarks p={p} onChange={setMarks} />
        </div>
        <div className="row" style={{ gap: 6, marginBottom: 12 }}>
          <span className={`tag ${diffClass(p.difficulty)}`}>{label(p.difficulty)}</span>
          {(p.topics || []).map((t) => (
            <span key={t} className="tag">
              {t}
            </span>
          ))}
          {p.solved && (
            <span className="tag free">
              <CheckCircle2 className="h-3.5 w-3.5" style={{ display: "inline", verticalAlign: -2 }} /> Solved
            </span>
          )}
        </div>
        <div className="seg tabs" role="tablist" style={{ marginBottom: 12 }}>
          {[
            ["statement", "Problem"],
            ["result", "Result"],
            ["history", "Submissions"],
          ].map(([k, t]) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>
              {t}
            </button>
          ))}
        </div>
        {tab === "statement" && <Statement p={p} />}
        {tab === "result" && <Verdict sub={sub} err={subErr} />}
        {tab === "history" && <History key={bump} problemId={p.id} />}
      </section>

      <section className="solve-right">
        <div className="row" style={{ justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
          <select className="inp" style={{ width: "auto" }} value={lang} onChange={(e) => changeLang(e.target.value)} aria-label="Language">
            {LANGUAGES.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </select>
          <button type="button" className="linkish" onClick={() => confirm("Reset to the starter code?") && changeCode(starter(lang))}>
            Reset code
          </button>
        </div>
        {lang === "java" && <p className="note" style={{ margin: "0 0 6px", fontSize: 12.5 }}>Java: the class must be called Main.</p>}
        <div className="solve-editor">
          <CodeMirror value={code} onChange={changeCode} extensions={extensions} theme={isDark ? githubDark : githubLight} height="100%" className="text-sm" />
        </div>
        <label className="lbl">
          Custom input
          <textarea className="inp mono" rows={3} value={stdin} onChange={(e) => setStdin(e.target.value)} />
        </label>
        <div className="row" style={{ marginTop: 10 }}>
          <button type="button" className="btn ghost" disabled={running} onClick={doRun}>
            <Play className="h-4 w-4" /> {running ? "Running…" : "Run"}
          </button>
          <button type="button" className="btn" disabled={judging || !code.trim()} onClick={doSubmit}>
            <Send className="h-4 w-4" /> {judging ? "Judging…" : "Submit"}
          </button>
        </div>
        <p className="note" style={{ fontSize: 12.5 }}>The whole site shares 20 runs a minute; with many students, results can take a little longer.</p>
        {runErr && <p className="note bad">{runErr}</p>}
        {run && <RunOutput result={run} language={lang} />}
      </section>
    </div>
  );
}

function Statement({ p }) {
  return (
    <div className="statement">
      <p style={{ whiteSpace: "pre-wrap" }}>{p.statement}</p>
      {p.inputFormat && (
        <>
          <h4>Input format</h4>
          <p style={{ whiteSpace: "pre-wrap" }}>{p.inputFormat}</p>
        </>
      )}
      {p.outputFormat && (
        <>
          <h4>Output format</h4>
          <p style={{ whiteSpace: "pre-wrap" }}>{p.outputFormat}</p>
        </>
      )}
      {p.constraints && (
        <>
          <h4>Constraints</h4>
          <p style={{ whiteSpace: "pre-wrap" }}>{p.constraints}</p>
        </>
      )}
      {(p.examples || []).map((s, i) => (
        <div key={i} className="sample">
          <h4>Example {i + 1}</h4>
          <div className="sample-io">
            <div>
              <small>Input</small>
              <pre>{s.input || " "}</pre>
            </div>
            <div>
              <small>Output</small>
              <pre>{s.output || " "}</pre>
            </div>
          </div>
        </div>
      ))}
      {p.authorName && <p className="note" style={{ fontSize: 13 }}>Added by {p.authorName}</p>}
    </div>
  );
}

function Verdict({ sub, err }) {
  if (err) return <ErrorNote error={err} />;
  if (!sub) return <p className="note">Submit your code to check it against the hidden test cases.</p>;
  if (sub.status !== "DONE")
    return (
      <div className="verdict-box">
        <Status value={sub.status} /> <span className="note">Checking your code… this page updates by itself.</span>
      </div>
    );
  const ok = sub.verdict === "ACCEPTED";
  return (
    <div className={`verdict-box ${ok ? "good" : "bad"}`}>
      {ok ? <CheckCircle2 className="h-6 w-6" /> : <XCircle className="h-6 w-6" />}
      <div>
        <b>{label(sub.verdict)}</b>
        <span>
          {sub.passedTests}/{sub.totalTests} tests passed
          {typeof sub.maxTimeMs === "number" ? ` · ${sub.maxTimeMs} ms` : ""}
        </span>
      </div>
    </div>
  );
}

function History({ problemId }) {
  const list = useData("/problems/submissions", { problemId, size: 20 });
  const items = itemsOf(list.data);
  if (list.loading && !list.data) return <Loading />;
  if (list.error) return <ErrorNote error={list.error} onRetry={list.reload} />;
  if (!items.length) return <p className="note">No submissions yet.</p>;
  return (
    <ul className="mini">
      {items.map((s) => (
        <li key={s.id} className="mini-row">
          <span>
            <b>{s.status === "DONE" ? label(s.verdict) : label(s.status)}</b>
            <small>
              {getLanguage(s.language).label} · {s.passedTests}/{s.totalTests} tests · {fmtWhen(s.createdAt)}
            </small>
          </span>
          <Status value={s.status === "DONE" ? s.verdict : s.status} />
        </li>
      ))}
    </ul>
  );
}
