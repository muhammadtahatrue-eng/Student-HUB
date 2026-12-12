"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Icon from "./Icon";

type Material = { c: string; t: string; k: string; n: string; d: string; p: number; kb: number; y: number; l: number };

const DATA: Material[] = [
  { c: "Computer Science", t: "Summaries", k: "#38E1F2", n: "Hec CS guide", d: "Comprehensive summary for Computer Science undergraduates.", p: 28, kb: 474, y: 2026, l: 1 },
  { c: "Mathematics", t: "Lecture notes", k: "#F5B544", n: "Practice Sheet Parabola", d: "Lecture notes and practice problems on parabolas.", p: 5, kb: 491, y: 2026, l: 1 },
  { c: "Data Science & AI", t: "Sample paper", k: "#A78BFA", n: "Sample Paper NTHP", d: "NTHP sample paper for BS Artificial Intelligence, Semester 1.", p: 6, kb: 374, y: 2025, l: 1 },
];

export default function Library() {
  const [subject, setSubject] = useState("All");
  const [query, setQuery] = useState("");
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "/" && document.activeElement?.tagName !== "INPUT") {
        e.preventDefault();
        input.current?.focus();
      }
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);

  const results = useMemo(
    () =>
      DATA.filter(
        (m) =>
          (subject === "All" || m.c === subject) &&
          `${m.n} ${m.c} ${m.d}`.toLowerCase().includes(query.toLowerCase())
      ),
    [subject, query]
  );

  return (
    <section id="library">
      <div className="wrap">
        <div className="sh">
          <h2>Study Library</h2>
          <p>Browse, preview and download notes and past papers shared by other students.</p>
        </div>
        <div className="tools">
          <label className="search">
            <Icon n="search" />
            <input ref={input} type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by course, title or uploader" aria-label="Search materials" />
            <kbd>/</kbd>
          </label>
          <button className="btn">Filters</button>
          <button className="btn pri">Upload notes</button>
        </div>
        <div className="chips" role="group" aria-label="Subject">
          {["All", ...DATA.map((m) => m.c)].map((c) => (
            <button key={c} className="chip" aria-pressed={c === subject} onClick={() => setSubject(c)}>
              {c}
            </button>
          ))}
        </div>
        <div className="grid">
          {results.length === 0 && <div className="empty">No materials match your search. Try a different course or clear the filter.</div>}
          {results.map((m) => (
            <article key={m.n} className="card" style={{ ["--c" as string]: m.k }}>
              <div className="subj"><b />{m.c}<span>{m.t}</span></div>
              <h3>{m.n}</h3>
              <p>{m.d}</p>
              <div className="meta num">
                <span>{m.p} pages</span><span>{m.kb} KB</span><span>{m.y}</span>
                <em><Icon n="like" />{m.l}</em>
              </div>
              <div className="acts">
                <button className="btn sm"><Icon n="eye" />Preview</button>
                <button className="btn sm pri ico" aria-label={`Download ${m.n}`}><Icon n="dl" /></button>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
