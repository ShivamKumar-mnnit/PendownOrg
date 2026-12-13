import { Megaphone } from "lucide-react";
import { fmtDay, itemsOf, useData } from "../lib/data";

/** Announcements of the student's batches, those sent to them personally and those for everyone. Shows nothing when there are none. */
export default function Announcements() {
  const items = itemsOf(useData("/announcements").data);
  if (!items.length) return null;
  return (
    <section className="panel" style={{ marginBottom: 20 }}>
      <h3 className="dash-h">
        <Megaphone className="h-5 w-5" style={{ display: "inline", verticalAlign: -4 }} /> Announcements
      </h3>
      <ul className="mini batch-people">
        {items.map((x) => (
          <li key={x.id}>
            <b>
              {x.pinned && "📌 "}
              {x.title}
            </b>
            <span style={{ whiteSpace: "pre-wrap", fontSize: 14 }}>{x.message}</span>
            {/^https?:\/\//i.test(x.linkUrl || "") && (
              <a className="linkish" href={x.linkUrl} target="_blank" rel="noopener noreferrer">
                Open link
              </a>
            )}
            <small>
              {[x.batchName, x.personal ? "For you" : !x.batchName && "Everyone"].filter(Boolean).join(" · ")} · {fmtDay(x.createdAt)}
            </small>
          </li>
        ))}
      </ul>
    </section>
  );
}
