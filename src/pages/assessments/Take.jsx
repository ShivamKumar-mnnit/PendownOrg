import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { CheckCircle2, Clock, FlaskConical, LogOut, MonitorX } from "lucide-react";
import { ErrorNote, Loading } from "../../components/DataState";
import { useAccount } from "../../lib/account";
import { adel, enterFullScreen, entryApi, fmtCountdown, leaveFullScreen, ms, nextStep, useServerNow } from "../../lib/assessments";
import { usePageSEO } from "../../lib/seo";
import Bot from "./Bot";
import { Stars } from "./parts";
import PreCheck, { DeviceCheck } from "./PreCheck";
import Runner from "./Runner";
import { useMedia } from "./useMedia";

// Taking a test, from the device check to the feedback. `?simulation=1` is an admin trying out
// their own assessment: the same pages, but only they see it and it counts nowhere.
// Steps: check -> bot -> test -> (closed) -> done. "resume" after a reload.

export default function Take() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const simulation = params.get("simulation") === "1";
  const { user } = useAccount();
  const navigate = useNavigate();
  const api = useMemo(() => entryApi(id, simulation), [id, simulation]);
  const media = useMedia();
  const [entry, setEntry] = useState(null);
  const [step, setStep] = useState("load");
  const [form, setForm] = useState(null);
  const [test, setTest] = useState(null);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const now = useServerNow(entry?.serverTime);
  usePageSEO({ title: entry?.assessment.title || "Assessment", description: "Take this assessment on Anobyt.", path: `/assessments/${id}/take`, noindex: true });

  const show = useCallback((e) => {
    setEntry(e);
    setStep(e.status === "SUBMITTED" ? (e.canContinue ? "closed" : "done") : e.status === "IN_PROGRESS" ? "resume" : "check");
  }, []);
  useEffect(() => {
    let on = true;
    api.state().then(
      (e) => on && show(e),
      (e) => {
        if (!on) return;
        setErr(e);
        setStep("error");
      },
    );
    return () => {
      on = false;
    };
  }, [api, show]);
  // Leaving this page, for example with the back button, also leaves the full screen.
  const here = useRef(false);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
      setTimeout(() => !here.current && leaveFullScreen());
    };
  }, []);
  const { stop } = media;
  useEffect(() => {
    if (step === "done") stop();
  }, [step, stop]);

  async function leave() {
    leaveFullScreen();
    if (simulation) await adel(`/admin/assessments/${id}/simulation`).catch(() => {});
    navigate(simulation ? `/assessments/${id}/manage` : `/assessments/${id}`, { replace: true });
  }
  /** Runs start, reopen or continue and shows the test. */
  async function open(request, onError) {
    setBusy(true);
    setErr(null);
    try {
      const t = await request();
      setEntry(t.entry);
      setTest(t);
      setStep("test");
    } catch (e) {
      onError(e);
    }
    setBusy(false);
  }
  const begin = () =>
    open(
      () => api.start(form),
      (e) => {
        if (e.code === "ALREADY_STARTED") return api.state().then(show, () => setStep("error"));
        setErr(e);
        setStep(e.code === "START_WINDOW_OVER" ? "error" : "check");
      },
    );
  function resume(request) {
    enterFullScreen();
    open(request, (e) => {
      setErr(e);
      api.state().then(show, () => {});
    });
  }
  const lost = useCallback(
    (e) => {
      if (e.code !== "TEST_CLOSED") {
        setErr(e);
        return setStep("error");
      }
      api.state().then(show, () => {
        setErr(e);
        setStep("error");
      });
    },
    [api, show],
  );

  const page = (content) => (
    <div className={`tk${simulation ? " sim" : ""}`}>
      {simulation && (
        <div className="sim-bar">
          <FlaskConical className="h-4 w-4" />
          <span>
            <b>Simulation.</b> Only you can see this.
          </span>
          <button type="button" className="btn ghost sm" onClick={leave}>
            End simulation
          </button>
        </div>
      )}
      {content}
    </div>
  );
  const card = (content) =>
    page(
      <div className="tk-center">
        <div className="panel tk-card">{content}</div>
      </div>,
    );
  const exit = (
    <button type="button" className="btn ghost" onClick={leave}>
      <LogOut className="h-4 w-4" /> Back to the assessment
    </button>
  );

  if (step === "load") return page(<div className="tk-center"><Loading /></div>);
  if (step === "error")
    return card(
      <>
        <MonitorX className="run-cover-ic bad" />
        <h1>{err?.code === "OPENED_ELSEWHERE" ? "Opened in another window" : "The test can't be opened"}</h1>
        <ErrorNote error={err} />
        {exit}
      </>,
    );
  if (step === "check") {
    const opens = ms(entry.assessment.startsAt) - now;
    if (!simulation && nextStep(entry.assessment, entry, now).kind !== "start")
      return card(
        <>
          <Clock className="run-cover-ic" />
          <h1>{opens > 0 ? "The test is not open yet" : "The time to start is over"}</h1>
          {opens > 0 && (
            <p>
              It opens in <b className="tk-time">{fmtCountdown(opens)}</b>. This page changes by itself.
            </p>
          )}
          {exit}
        </>,
      );
    const start = (f) => {
      setForm(f);
      setErr(null);
      setStep("bot");
    };
    return page(<PreCheck entry={entry} user={user} media={media} now={now} error={err} initial={form} onStart={start} />);
  }
  if (step === "bot") return page(<Bot onDone={begin} />);
  if (step === "test") return page(<Runner key={test.sessionKey} test={test} api={api} now={now} media={media} onOver={show} onLost={lost} />);
  if (step === "resume")
    return card(
      <>
        <Clock className="run-cover-ic" />
        <h1>Your test is still running</h1>
        <p>
          <b className="tk-time">{fmtCountdown(ms(entry.expiresAt) - now)}</b> left. Your saved answers are still there. Coming back counts as one exit.
        </p>
        <DeviceCheck media={media} />
        <ErrorNote error={err} />
        <div className="as-modal-act">
          {exit}
          <button type="button" className="btn as-go" disabled={!media.ready || busy} onClick={() => resume(api.reopen)}>
            {busy ? "Opening…" : "Continue the test"}
          </button>
        </div>
      </>,
    );
  if (step === "closed" && now < ms(entry.expiresAt))
    return card(
      <>
        <MonitorX className="run-cover-ic bad" />
        <h1>Your test was submitted</h1>
        <p>
          You left the test more than {entry.exitsAllowed} times. You can continue <b>once</b>, with <b className="tk-time">{fmtCountdown(ms(entry.expiresAt) - now)}</b> left. If it happens again, the test stays submitted.
        </p>
        {!media.ready && <DeviceCheck media={media} />}
        <ErrorNote error={err} />
        <div className="as-modal-act">
          <button type="button" className="btn ghost" disabled={busy} onClick={() => setStep("done")}>
            Keep it submitted
          </button>
          <button type="button" className="btn as-go" disabled={!media.ready || busy} onClick={() => resume(api.continue)}>
            {busy ? "Opening…" : "Continue the test"}
          </button>
        </div>
      </>,
    );
  return card(<Done entry={entry} api={api} onClose={leave} />);
}

const ENDINGS = {
  TIME_UP: ["Time up", "Your test was submitted with all saved answers."],
  LEFT_TEST: ["Your test is submitted", "It was closed because you left the test too often. Your saved answers count."],
  FINISHED: ["Your test is submitted", "Your answers were sent to the owner of this assessment."],
};
const WORDS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];

function Done({ entry, api, onClose }) {
  const [title, text] = ENDINGS[entry.submitReason] || ENDINGS.FINISHED;
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [sent, setSent] = useState(entry.feedbackGiven);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  async function send(e) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await api.feedback({ rating, comment: comment.trim() || undefined });
      setSent(true);
    } catch (x) {
      setErr(x);
    }
    setBusy(false);
  }
  return (
    <>
      {entry.submitReason === "TIME_UP" ? <Clock className="run-cover-ic" /> : <CheckCircle2 className="run-cover-ic good" />}
      <h1>{title}</h1>
      <p>{text}</p>
      {sent ? (
        <p className="note ok">Thank you for your feedback.</p>
      ) : (
        <form className="tk-rate" onSubmit={send}>
          <h2>How was this test?</h2>
          <Stars value={rating} onChange={setRating} size={34} />
          <span className="tk-word">{WORDS[rating] || "Choose 1 to 5 stars"}</span>
          <textarea className="inp" rows={3} maxLength={2000} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Anything we should know? (optional)" aria-label="Feedback" />
          <ErrorNote error={err} />
          <button type="submit" className="btn" disabled={!rating || busy}>
            {busy ? "Sending…" : "Send feedback"}
          </button>
        </form>
      )}
      <button type="button" className={sent ? "btn" : "linkish"} onClick={onClose}>
        Close
      </button>
    </>
  );
}
