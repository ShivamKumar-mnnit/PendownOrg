import { useEffect, useMemo, useState } from "react";
import CodeMirror from "@uiw/react-codemirror";
import { githubDark, githubLight } from "@uiw/codemirror-theme-github";
import { Check, FlaskConical, Lock, Play, X } from "lucide-react";
import RunOutput from "./RunOutput";
import Statement from "./Statement";
import { explainResult, normalizeOutput, runCode } from "../lib/compiler";
import { LANGUAGES, getLanguage } from "../lib/editorLanguages";
import { useIsDark } from "../lib/useIsDark";

// A coding question inside a test: the problem and an editor. Run uses the compiler with the
// student's own input. The code counts as the answer as soon as it was edited; it is checked
// against the hidden test cases after the test was submitted.
// Loaded on demand (CodeMirror is large), so tests with MCQs only never download it.

/** @param drafts Map kept by the test page: code by `question:language`, so switching loses nothing. */
/** @param ask Shows a question and resolves to true or false. Browser dialogs close the full screen, so full-screen tests pass their own. */
/**
 * @param tests Assessments only: { run(language, code) -> result, results: Map } checks the code against the test cases of
 *   the question on the server. The visible ones are shown with input and output, the hidden ones with a lock.
 * @param current A ref that always holds { id, language, code } of the editor, so "Save and next" saves what is on the screen.
 */
export default function CodeQuestion({ q, answer, onAnswer, drafts, ask = async (text) => confirm(text), tests, current }) {
  const p = q.coding;
  const isDark = useIsDark();
  const key = (l) => `${q.id}:${l}`;
  const starter = (l) => p.starterCode?.[l] ?? getLanguage(l).boilerplate;
  const stored = (l) => drafts.get(key(l)) ?? (answer?.language === l ? answer.code : undefined) ?? starter(l);
  const [lang, setLang] = useState(() => answer?.language || Object.keys(p.starterCode || {}).find((l) => LANGUAGES.some((x) => x.id === l)) || "python");
  const [code, setCode] = useState(() => stored(lang));
  const [stdin, setStdin] = useState(p.examples?.[0]?.input || "");
  const [running, setRunning] = useState(false);
  const [run, setRun] = useState(null);
  const [runErr, setRunErr] = useState("");
  const language = getLanguage(lang);
  const extensions = useMemo(() => [language.extension()], [language]);
  const isAnswer = answer?.language === lang && answer?.code === code;
  const cases = p.testCases || [];
  const examples = p.examples || [];
  // The examples first (not scored, run here), then the test cases of the question (run on the server).
  const items = [
    ...examples.map((x, n) => ({ key: `e${n}`, label: `Example ${n + 1}`, input: x.input, expectedOutput: x.output, example: n })),
    ...cases.map((c) => ({ key: `c${c.number}`, label: c.hidden ? `Hidden ${c.number}` : `Case ${c.number}`, hidden: c.hidden, input: c.input, expectedOutput: c.expectedOutput, number: c.number })),
  ];
  const [tab, setTab] = useState(tests && items.length ? "cases" : "custom");
  const [checking, setChecking] = useState(false);
  const [check, setCheck] = useState(() => tests?.results.get(q.id) || null);
  const [checkErr, setCheckErr] = useState("");
  const [open, setOpen] = useState(() => items.find((x) => !x.hidden)?.key || null);
  useEffect(() => {
    if (current) current.current = { id: q.id, language: lang, code };
  }, [current, q.id, lang, code]);

  function changeCode(v) {
    setCode(v);
    drafts.set(key(lang), v);
    onAnswer({ language: lang, code: v });
  }
  function changeLang(l) {
    drafts.set(key(lang), code);
    setLang(l);
    setCode(stored(l));
    setRun(null);
    setRunErr("");
  }
  /** The examples, one after the other, with the compiler the Run button uses. */
  async function runExamples() {
    const out = [];
    for (const x of examples) {
      try {
        const res = await runCode({ language: lang, code, stdin: x.input });
        const ok = explainResult(res, lang)?.kind === "ok" && normalizeOutput(res.stdout) === normalizeOutput(x.output);
        out.push({ passed: ok, stdout: res.stdout, stderr: res.stderr || (res.error && !res.stdout ? res.error : "") });
      } catch (e) {
        out.push({ passed: false, stdout: "", stderr: e.message });
      }
    }
    return out;
  }
  async function doCheck() {
    setChecking(true);
    setCheckErr("");
    onAnswer({ language: lang, code });
    const [server, local] = await Promise.allSettled([cases.length ? tests.run(lang, code) : Promise.resolve(null), runExamples()]);
    const next = { ...(server.value || {}), examples: local.value || [], language: lang, code };
    if (server.status === "rejected") setCheckErr(server.reason.message);
    tests.results.set(q.id, next);
    setCheck(next);
    setChecking(false);
  }
  const resultOf = (x) => (x.example !== undefined ? check?.examples?.[x.example] : check?.cases?.[x.number - 1]);
  const shown = items.find((x) => x.key === open && !x.hidden);
  const shownResult = shown && resultOf(shown);
  const exPassed = (check?.examples || []).filter((x) => x.passed).length;

  async function doRun() {
    setRunning(true);
    setRun(null);
    setRunErr("");
    try {
      setRun(await runCode({ language: lang, code, stdin }));
    } catch (e) {
      setRunErr(e.message);
    }
    setRunning(false);
  }

  return (
    <div className="att-code">
      <div className="att-code-left">
        <Statement p={p} />
      </div>
      <div style={{ minWidth: 0 }}>
        <div className="row" style={{ justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
          <select className="inp" style={{ width: "auto" }} value={lang} onChange={(e) => changeLang(e.target.value)} aria-label="Language">
            {LANGUAGES.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </select>
          <button type="button" className="linkish" onClick={async () => (await ask("Reset to the starter code?")) && changeCode(starter(lang))}>
            Reset code
          </button>
        </div>
        {lang === "java" && <p className="note" style={{ margin: "0 0 6px", fontSize: 12.5 }}>Java: the class must be called Main.</p>}
        <div className="solve-editor">
          <CodeMirror key={lang} value={code} onChange={changeCode} extensions={extensions} theme={isDark ? githubDark : githubLight} height="100%" className="text-sm" />
        </div>
        {/* Only one program counts. Say so when it is not the one on the screen. */}
        {answer?.code && !isAnswer && (
          <p className="note">
            Your answer is still the {getLanguage(answer.language).label} code.{" "}
            <button type="button" className="linkish" onClick={() => onAnswer({ language: lang, code })}>
              Use this {language.label} code instead
            </button>
          </p>
        )}
        {tests && items.length > 0 && (
          <div className="tc-tabs" role="tablist" aria-label="How to run your code">
            <button type="button" role="tab" aria-selected={tab === "cases"} className={tab === "cases" ? "on" : ""} onClick={() => setTab("cases")}>
              Test cases
            </button>
            <button type="button" role="tab" aria-selected={tab === "custom"} className={tab === "custom" ? "on" : ""} onClick={() => setTab("custom")}>
              Custom input
            </button>
          </div>
        )}
        {tab === "cases" ? (
          <div className="tc">
            {check?.examples?.length > 0 && (
              <p className={`tc-ex ${exPassed === check.examples.length ? "all" : "none"}`} role="status">
                {exPassed === check.examples.length ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" />}
                Examples: {exPassed} of {check.examples.length} correct <small>(not scored)</small>
              </p>
            )}
            {check?.verdict && (
              <p className={`tc-sum ${check.verdict.toLowerCase()}`} role="status">
                {check.verdict === "ALL" ? <Check className="h-5 w-5" /> : check.verdict === "SOME" ? <FlaskConical className="h-5 w-5" /> : <X className="h-5 w-5" />}
                <b>{check.verdict === "ALL" ? "All test cases passed" : check.verdict === "SOME" ? "Partially passed" : "No test case passed"}</b>
                <span>
                  {check.passed} of {check.total} passed
                  {check.language !== lang || check.code !== code ? " · your code changed since this run" : ""}
                </span>
              </p>
            )}
            <div className="tc-list">
              {items.map((x) => {
                const res = resultOf(x);
                const state = res ? (res.passed ? " pass" : " fail") : "";
                return (
                  <button
                    key={x.key}
                    type="button"
                    className={`tc-case${state}${open === x.key && !x.hidden ? " on" : ""}${x.example !== undefined ? " ex" : ""}`}
                    disabled={x.hidden}
                    title={x.hidden ? "Hidden test case: you only see whether it passed" : undefined}
                    aria-label={`${x.label}${res ? (res.passed ? ", correct" : ", wrong") : ""}`}
                    onClick={() => setOpen(x.key)}
                  >
                    {x.hidden && <Lock className="h-3.5 w-3.5" />}
                    {x.label}
                    {res && (res.passed ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" />)}
                  </button>
                );
              })}
            </div>
            {shown && (
              <div className="tc-io">
                <div>
                  <small>Input</small>
                  <pre className="out">{shown.input || " "}</pre>
                </div>
                <div>
                  <small>Expected output</small>
                  <pre className="out">{shown.expectedOutput || " "}</pre>
                </div>
                {shownResult && (
                  <div className={shownResult.passed ? "pass" : "fail"}>
                    <small>Your output {shownResult.passed ? "· correct" : "· wrong"}</small>
                    <pre className="out">
                      {shownResult.stdout || (shownResult.stderr ? "" : "(no output)")}
                      {shownResult.stderr ? <span className="text-rose-500">{shownResult.stderr}</span> : null}
                    </pre>
                  </div>
                )}
              </div>
            )}
            {check?.error && !shownResult?.stderr && <pre className="out tc-err">{check.error}</pre>}
            {cases.some((c) => c.hidden) && <p className="note tc-note"><Lock className="h-3.5 w-3.5" /> Hidden test cases show only whether your code passed.</p>}
            <div className="row" style={{ marginTop: 10, alignItems: "center" }}>
              <button type="button" className="btn" disabled={checking || !code.trim()} onClick={doCheck}>
                <Play className="h-4 w-4" /> {checking ? "Running…" : examples.length && cases.length ? "Run examples and test cases" : cases.length ? "Run test cases" : "Run examples"}
              </button>
              <span className="note" style={{ margin: 0, fontSize: 12.5 }}>Your code is saved when you run it.</span>
            </div>
            {checkErr && <p className="note bad">{checkErr}</p>}
          </div>
        ) : (
          <>
            <label className="lbl">
              Custom input
              <textarea className="inp mono" rows={3} value={stdin} onChange={(e) => setStdin(e.target.value)} />
            </label>
            <div className="row" style={{ marginTop: 10, alignItems: "center" }}>
              <button type="button" className="btn ghost" disabled={running || !code.trim()} onClick={doRun}>
                <Play className="h-4 w-4" /> {running ? "Running…" : "Run"}
              </button>
              <span className="note" style={{ margin: 0, fontSize: 12.5 }}>Run as often as you like. Your code is checked after you submit the test.</span>
            </div>
            {runErr && <p className="note bad">{runErr}</p>}
            {run && <RunOutput result={run} language={lang} />}
          </>
        )}
      </div>
    </div>
  );
}
