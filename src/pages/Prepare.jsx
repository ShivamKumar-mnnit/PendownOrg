import { Link } from "react-router-dom";
import { Page } from "../components/ui";
import { TRACKS } from "../components/navMenu";
import { setTrack } from "../lib/track";
import { usePageSEO } from "../lib/seo";

/** "Who are you?": the start of Prepare. Each card opens that learner's page. */
export default function Prepare() {
  usePageSEO({
    title: "Prepare with Anobyt: school, college and government exams",
    description: "Pick who you are: school student, college student or government exam aspirant, and get the tests, practice and mentors made for you.",
    path: "/prepare",
  });
  return (
    <Page narrow={1000}>
      <div className="who page">
        <span className="eyebrow" style={{ display: "block", textAlign: "center" }}>
          Prepare
        </span>
        <h1 className="who-h" style={{ fontSize: 36, marginTop: 10 }}>
          Who are you?
        </h1>
        <p className="note" style={{ textAlign: "center", marginBottom: 26 }}>
          Choose one. We show the practice, tests and mentors made for you, and keep your links in the top bar.
        </p>
        <div className="who-grid">
          {TRACKS.map((t) =>
            t.soon ? (
              <span key={t.id} className="who-card soon" aria-disabled="true">
                <span className="who-emoji" aria-hidden="true">{t.emoji}</span>
                <b>{t.title}</b>
                <small>{t.desc}</small>
                <em>Coming soon</em>
              </span>
            ) : (
              <Link key={t.id} to={t.to} className="who-card" onClick={() => setTrack(t.id)}>
                <span className="who-emoji" aria-hidden="true">{t.emoji}</span>
                <b>{t.title}</b>
                <small>{t.desc}</small>
              </Link>
            ),
          )}
        </div>
      </div>
    </Page>
  );
}
