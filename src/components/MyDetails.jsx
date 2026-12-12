import { Fragment, useState } from "react";
import { UserRound } from "lucide-react";
import { saveProfile } from "../lib/profile";

const DETAIL_FIELDS = [
  ["phone", "Phone", "70xxxxxxxx", "tel"],
  ["organization", "School / college / organisation", "e.g. Delhi Public School", "text"],
  ["city", "City", "e.g. Prayagraj", "text"],
  ["designation", "Your role", "Student, teacher, principal…", "text"],
];

/** Account details: name + email from sign-in, the rest editable (also pre-fills request forms). */
export default function MyDetails({ user, profile, children }) {
  const [edit, setEdit] = useState(false);
  const [f, setF] = useState(profile);
  const [saved, setSaved] = useState(false);
  const missing = DETAIL_FIELDS.filter(([k]) => !profile[k]).length;

  return (
    <div className="panel">
      <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
        <h3 style={{ fontSize: 19, display: "flex", gap: 8, alignItems: "center" }}>
          <UserRound className="h-5 w-5" /> Your details
        </h3>
        <button
          type="button"
          className="linkish"
          onClick={() => {
            setF(profile);
            setSaved(false);
            setEdit(!edit);
          }}
        >
          {edit ? "Cancel" : "Edit"}
        </button>
      </div>
      {edit ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveProfile(user, f);
            setEdit(false);
            setSaved(true);
          }}
        >
          {DETAIL_FIELDS.map(([k, label, ph, type]) => (
            <Fragment key={k}>
              <label className="l" htmlFor={`md-${k}`}>{label}</label>
              <input id={`md-${k}`} className="inp" type={type} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} maxLength={k === "phone" ? 20 : 200} placeholder={ph} />
            </Fragment>
          ))}
          <button className="btn" style={{ marginTop: 14 }}>
            Save
          </button>
        </form>
      ) : (
        <>
          <dl className="kv">
            <dt>Name</dt>
            <dd>{user.name}</dd>
            <dt>Email</dt>
            <dd>{user.email}</dd>
            {DETAIL_FIELDS.map(([k, label]) => (
              <Fragment key={k}>
                <dt>{label.split(" / ")[0]}</dt>
                <dd>{profile[k] || <span className="note" style={{ margin: 0 }}>Not added</span>}</dd>
              </Fragment>
            ))}
          </dl>
          {saved && <p className="note ok">Saved. Your request forms will use these details.</p>}
          {!saved && missing > 0 && (
            <p className="note" style={{ fontSize: 13 }}>
              Add your details once and every request form fills itself in.
            </p>
          )}
        </>
      )}
      {!edit && children}
    </div>
  );
}
