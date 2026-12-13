import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle2, Circle, Code2, Plus, Search, Users } from "lucide-react";
import { Page } from "../components/ui";
import { ErrorNote, ListState, Loading, Pager, Status } from "../components/DataState";
import ProblemForm from "../components/ProblemForm";
import { useAccount } from "../lib/account";
import { DIFFS, diffClass, itemsOf, label, useData } from "../lib/data";
import { usePageSEO } from "../lib/seo";

// Coding problems, LeetCode style. Admins add problems (students can add some too; they go
// live once an admin publishes them). Run goes to the compiler, Submit to the data service.

const TABS = [
  ["all", "All problems", Code2],
  ["mine", "My problems", Users],
  ["add", "Add a problem", Plus],
];

export default function Problems() {
  usePageSEO({
    title: "Coding problems: practise and submit",
    description: "Solve coding problems in C, C++, Java, Python and JavaScript. Run your code, submit against hidden tests and track what you solved.",
    path: "/problems",
  });
  const { user, loaded } = useAccount();
  const [params, setParams] = useSearchParams();
  const tab = TABS.some(([id]) => id === params.get("tab")) ? params.get("tab") : "all";

  return (
    <Page narrow={1180}>
      <div className="admin-top">
        <div>
          <span className="eyebrow">Practice</span>
          <h1 style={{ fontSize: 34, marginTop: 8 }}>Coding problems</h1>
          <p className="note" style={{ marginTop: 4 }}>Pick a problem, write your code, run it with your own input and submit it against hidden tests.</p>
        </div>
        <Link className="btn ghost" to="/compiler">
          Open the compiler
        </Link>
      </div>
      {!loaded ? (
        <Loading />
      ) : !user ? (
        <div className="panel" style={{ textAlign: "center" }}>
          <h3>Sign in to start solving</h3>
          <p className="note">Your solved problems, attempts and submissions are saved to your account.</p>
          <Link className="btn" to="/login?next=/problems">
            Sign in or create an account
          </Link>
        </div>
      ) : (
        <>
          <div className="seg tabs acc-tabs" role="tablist">
            {TABS.map(([id, text, Icon]) => (
              <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? "on" : ""} onClick={() => setParams(id === "all" ? {} : { tab: id }, { replace: true })}>
                <Icon className="h-4 w-4" /> {text}
              </button>
            ))}
          </div>
          {tab === "all" && <AllProblems />}
          {tab === "mine" && <MyProblems />}
          {tab === "add" && <ProblemForm onDone={() => setParams({ tab: "mine" })} />}
        </>
      )}
    </Page>
  );
}

function AllProblems() {
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [page, setPage] = useState(0);
  const list = useData("/problems", { q: query, difficulty, page, size: 25 });
  const stats = useData("/problems/stats");
  const filtered = !!(query || difficulty);

  return (
    <div className="pr-layout">
      <section>
        <form
          className="pr-filters"
          onSubmit={(e) => {
            e.preventDefault();
            setQuery(q.trim());
            setPage(0);
          }}
        >
          <label className="pr-search">
            <Search className="h-4 w-4" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search problems and press Enter" aria-label="Search problems" />
          </label>
          <div className="pick">
            {["", ...DIFFS].map((d) => (
              <button
                key={d || "all"}
                type="button"
                className={`chip${difficulty === d ? " on" : ""}`}
                onClick={() => {
                  setDifficulty(d);
                  setPage(0);
                }}
              >
                {d ? label(d) : "All"}
              </button>
            ))}
          </div>
        </form>
        <ListState
          state={list}
          items={itemsOf(list.data)}
          empty={filtered ? "No problem matches" : "Problems are on their way"}
          emptyText={filtered ? "Try another search or difficulty." : "The Anobyt team is adding problems. Come back soon, or add your own."}
        >
          {(items) => (
            <div className="pr-table" role="table" aria-label="Problems">
              <div className="pr-row head" role="row">
                <span role="columnheader">Status</span>
                <span role="columnheader">Title</span>
                <span role="columnheader">Topics</span>
                <span role="columnheader">Difficulty</span>
              </div>
              {items.map((p) => (
                <Link key={p.id} to={`/problem/${p.id}`} className="pr-row" role="row">
                  <span role="cell" className="pr-st">
                    {p.solved ? <CheckCircle2 className="h-4 w-4 ok" aria-label="Solved" /> : <Circle className="h-4 w-4" aria-label="Not solved" />}
                  </span>
                  <b role="cell">{p.title}</b>
                  <span role="cell" className="pr-topics">
                    {(p.topics || []).slice(0, 3).map((t) => (
                      <i key={t}>{t}</i>
                    ))}
                  </span>
                  <span role="cell">
                    <span className={`tag ${diffClass(p.difficulty)}`}>{label(p.difficulty)}</span>
                  </span>
                </Link>
              ))}
            </div>
          )}
        </ListState>
        <Pager data={list.data} page={page} setPage={setPage} />
      </section>

      <aside className="pr-side">
        <div className="panel">
          <h3 className="dash-h">Your progress</h3>
          {stats.loading && !stats.data ? <Loading /> : stats.error ? <ErrorNote error={stats.error} onRetry={stats.reload} /> : <Progress s={stats.data} />}
        </div>
        <div className="panel">
          <h3 className="dash-h">
            <Users className="h-5 w-5" /> Batch problems
          </h3>
          <p className="note" style={{ marginTop: 0 }}>
            Problems set for your batch, with their own ranking. <span className="tag prem">Coming soon</span>
          </p>
        </div>
      </aside>
    </div>
  );
}

function Progress({ s }) {
  if (!s) return null;
  const by = s.solvedByDifficulty || {};
  return (
    <>
      <div className="pr-ring">
        <b>{s.solved}</b>
        <span>solved</span>
      </div>
      <ul className="pr-diff">
        {DIFFS.map((d) => (
          <li key={d}>
            <span className={`tag ${diffClass(d)}`}>{label(d)}</span>
            <b>{by[d] ?? 0}</b>
          </li>
        ))}
      </ul>
      <p className="note" style={{ fontSize: 13 }}>
        {s.attempted} attempted · {s.submissions} submissions
      </p>
    </>
  );
}

function MyProblems() {
  const list = useData("/problems/my-problems", { size: 50 });
  return (
    <section className="panel">
      <h3 className="dash-h">Problems you added</h3>
      <ListState state={list} items={itemsOf(list.data)} empty="You haven't added a problem yet" emptyText="Add one: it shows to everyone once an admin publishes it.">
        {(items) => (
          <ul className="mini">
            {items.map((p) => (
              <li key={p.id} className="mini-row">
                <span>
                  <b>{p.status === "PUBLISHED" ? <Link to={`/problem/${p.id}`}>{p.title}</Link> : p.title}</b>
                  <small>
                    <span className={`tag ${diffClass(p.difficulty)}`}>{label(p.difficulty)}</span> {(p.topics || []).join(", ")}
                    {p.reviewNote && ` · Reviewer: “${p.reviewNote}”`}
                  </small>
                </span>
                {p.status === "PENDING_REVIEW" ? <span className="tag med">In review</span> : <Status value={p.status} />}
              </li>
            ))}
          </ul>
        )}
      </ListState>
    </section>
  );
}
