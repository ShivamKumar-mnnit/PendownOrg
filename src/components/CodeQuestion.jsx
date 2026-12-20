import { useMemo, useState } from "react";
import CodeMirror from "@uiw/react-codemirror";
import { githubDark, githubLight } from "@uiw/codemirror-theme-github";
import { Play } from "lucide-react";
import RunOutput from "./RunOutput";
import Statement from "./Statement";
import { runCode } from "../lib/compiler";
import { LANGUAGES, getLanguage } from "../lib/editorLanguages";
import { useIsDark } from "../lib/useIsDark";

// A coding question inside a test: the problem and an editor. Run uses the compiler with the
// student's own input. The code counts as the answer as soon as it was edited; it is checked
// against the hidden test cases after the test was submitted.
// Loaded on demand (CodeMirror is large), so tests with MCQs only never download it.

/** @param drafts Map kept by the test page: code by `question:language`, so switching loses nothing. */
/** @param ask Shows a question and resolves to true or false. Browser dialogs close the full screen, so full-screen tests pass their own. */
export default function CodeQuestion({ q, answer, onAnswer, drafts, ask = async (text) => confirm(text) }) {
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
      </div>
    </div>
  );
}
