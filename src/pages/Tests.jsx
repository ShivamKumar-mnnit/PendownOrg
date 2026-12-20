import { useState } from "react";
import { Link } from "react-router-dom";
import { BarChart3, ClipboardCheck, Clock, Lock, Target } from "lucide-react";
import { Page } from "../components/ui";
import { ErrorNote, ListState, Loading, Pager } from "../components/DataState";
import { useAccount } from "../lib/account";
import { useTrack } from "../lib/track";
import { fmtDay, itemsOf, label, useData } from "../lib/data";
import { usePageSEO } from "../lib/seo";

// Mock tests from the data service: topic, chapter, subject, full-length and previous-year
// tests for every student type, with results, rank, solutions and performance.

export default function Tests() {
  usePageSEO({
    title: "Mock tests with results, rank and solutions",
    description: "Timed mock tests for college placements, class 11 and 12, JEE and government exams. See your score, rank, weak topics and solutions.",
    path: "/tests",
  });
  const { user, loaded } = useAccount();
  const [tab, setTab] = useState("tests");
  return (
    <Page narrow={1140}>
      <div className="admin-top">
        <div>
          <span className="eyebrow">Practice</span>
          <h1 style={{ fontSize: 34, marginTop: 8 }}>Mock tests</h1>
          <p className="note" style={{ marginTop: 4 }}>Timed tests that save as you go. Close the tab and come back: your attempt continues where you left it.</p>
        </div>
      </div>
      {!loaded ? (
        <Loading />
      ) : !user ? (
        <div className="panel" style={{ textAlign: "center" }}>
          <h3>Sign in to take tests</h3>
          <p className="note">Your attempts, results and progress are saved to your account.</p>
          <Link className="btn" to="/login?next=/tests">
            Sign in or create an account
          </Link>
        </div>
      ) : (
        <>
          <div className="seg tabs acc-tabs" role="tablist">
            {[
              ["tests", "Tests", ClipboardCheck],
              ["results", "Your results", Target],
              ["performance", "Performance", BarChart3],
            ].map(([id, text, Icon]) => (
              <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? "on" : ""} onClick={() => setTab(id)}>
                <Icon className="h-4 w-4" /> {text}
              </button>
            ))}
          </div>
          {tab === "tests" && <TestList />}
          {tab === "results" && <Results />}
          {tab === "performance" && <Performance />}
        </>
      )}
    </Page>
  );
}

function TestList() {
  const track = useTrack();
  const cats = useData("/categories");
  const [category, setCategory] = useState(track?.category || "");
  const [page, setPage] = useState(0);
  const list = useData("/tests", { category, page, size: 24 });
  return (
    <>
      <div className="pick" style={{ marginBottom: 14 }}>
        <button type="button" className={`chip${!category ? " on" : ""}`} onClick={() => (setCategory(""), setPage(0))}>
          All
        </button>
        {itemsOf(cats.data).map((c) => (
          <button key={c.code} type="button" className={`chip${category === c.code ? " on" : ""}`} onClick={() => (setCategory(c.code), setPage(0))}>
            {c.name}
          </button>
        ))}
      </div>
      <ListState state={list} items={itemsOf(list.data)} empty="Tests are on their way" emptyText="The Anobyt team is adding mock tests for this group. Check back soon.">
        {(items) => (
          <div className="test-grid">
            {items.map((t) => (
              <Link key={t.id} to={`/tests/${t.id}`} className="test-card">
                <div className="row" style={{ gap: 6 }}>
                  <span className="tag">{label(t.type)}</span>
                  {t.premium && (
                    <span className="tag prem">
                      <Lock className="h-3 w-3" style={{ display: "inline", verticalAlign: -1 }} /> Plan
                    </span>
                  )}
                </div>
                <b>{t.title}</b>
                {t.description && <small>{t.description}</small>}
                <span className="test-meta">
                  <Clock className="h-3.5 w-3.5" /> {t.durationMinutes} min · {t.questionCount} questions{t.codingQuestionCount ? ` (${t.codingQuestionCount} coding)` : ""}{t.subject ? ` · ${t.subject}` : ""}
                </span>
                {t.myAttempts > 0 && <span className="test-meta">Taken {t.myAttempts}×</span>}
              </Link>
            ))}
          </div>
        )}
      </ListState>
      <Pager data={list.data} page={page} setPage={setPage} />
    </>
  );
}

function Results() {
  const [page, setPage] = useState(0);
  const list = useData("/tests/results", { page, size: 20 });
  return (
    <section className="panel">
      <ListState state={list} items={itemsOf(list.data)} empty="No results yet" emptyText="Finish a test to see your score, rank and solutions here.">
        {(items) => (
          <ul className="mini">
            {items.map((r) => (
              <li key={r.id} className="mini-row">
                <span>
                  <b>{r.testTitle}</b>
                  <small>
                    {r.judging && <span className="tag med">Checking code</span>} {r.score}/{r.maxScore} · {Math.round(r.percentage)}% · accuracy {Math.round(r.accuracy)}% · {fmtDay(r.createdAt)}
                  </small>
                </span>
                <Link className="linkish" to={`/tests/result/${r.attemptId}`}>
                  Solutions →
                </Link>
              </li>
            ))}
          </ul>
        )}
      </ListState>
      <Pager data={list.data} page={page} setPage={setPage} />
    </section>
  );
}

/** GET /students/me/performance: subjects, topics, weak topics, accuracy, speed and trend. */
function Performance() {
  const perf = useData("/students/me/performance");
  if (perf.loading && !perf.data) return <Loading />;
  if (perf.error) return <ErrorNote error={perf.error} onRetry={perf.reload} />;
  const d = perf.data || {};
  if (!d.testsCompleted)
    return (
      <div className="panel">
        <p className="note" style={{ margin: 0 }}>Take a few tests: your subjects, accuracy, speed and weak topics show here.</p>
      </div>
    );
  const pct = (n) => `${Math.round(n ?? 0)}%`;
  return (
    <>
      <div className="dash-stats">
        <div className="dash-stat">
          <ClipboardCheck className="h-5 w-5" />
          <b>{d.testsCompleted}</b>
          <span>tests completed</span>
        </div>
        <div className="dash-stat">
          <Target className="h-5 w-5" />
          <b>{pct(d.averagePercentage)}</b>
          <span>average score</span>
          <small>Accuracy {pct(d.averageAccuracy)}</small>
        </div>
        <div className="dash-stat">
          <Clock className="h-5 w-5" />
          <b>{Math.round(d.secondsPerQuestion ?? 0)}s</b>
          <span>per question</span>
        </div>
      </div>
      <div className="dash-grid">
        <Rates title="Subjects" rows={(d.subjects || []).map((s) => ({ key: s.subject, name: s.subject, ...s }))} />
        <Rates title="Topics" rows={(d.topics || []).map((t) => ({ key: t.subject + t.topic, name: t.topic, sub: t.subject, ...t }))} />
        <section className="panel">
          <h3 className="dash-h">Weak topics</h3>
          {(d.weakTopics || []).length ? (
            <Rates bare rows={d.weakTopics.map((t) => ({ key: t.subject + t.topic, name: t.topic, sub: t.subject, ...t }))} />
          ) : (
            <p className="note" style={{ marginTop: 0 }}>None right now. A topic shows here from three questions on, with less than half right.</p>
          )}
        </section>
        {(d.trend || []).length > 0 && (
          <section className="panel">
            <h3 className="dash-h">Trend</h3>
            <div className="trend">
              {d.trend.map((t, i) => (
                <i key={i} style={{ height: `${Math.max(4, Math.round(t.percentage ?? 0))}%` }} title={`${t.test} · ${fmtDay(t.date)} · ${pct(t.percentage)}`} />
              ))}
            </div>
          </section>
        )}
      </div>
    </>
  );
}

function Rates({ title, rows, bare }) {
  const list = (
    <ul className="usage">
      {rows.map((r) => (
        <li key={r.key}>
          <div className="usage-top">
            <b>
              {r.name}
              {r.sub && <small style={{ color: "var(--color-fg-faint)", fontWeight: 400 }}> · {r.sub}</small>}
            </b>
            <span>
              {r.correct}/{r.questions} · {Math.round(r.successRate ?? 0)}%
            </span>
          </div>
          <div className="meter">
            <i style={{ width: `${Math.round(r.successRate ?? 0)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
  if (bare) return list;
  if (!rows.length) return null;
  return (
    <section className="panel">
      <h3 className="dash-h">{title}</h3>
      {list}
    </section>
  );
}
