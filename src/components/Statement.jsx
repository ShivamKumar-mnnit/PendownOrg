/** The text of a coding problem, with its examples. */
export default function Statement({ p }) {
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
