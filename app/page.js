"use client";

import { useEffect, useRef, useState } from "react";
import { Report } from "../components/Report.js";
import { BUY, DEMO } from "../lib/demo.js";
import { SAMPLE } from "../lib/sample.js";
import { freePart, scoreResume } from "../lib/score.js";

const PASTE = { name: "Pasted text", text: "", pages: null, columns: null };

export default function Home() {
  // What is scored: a file that was read, the sample, or pasted text.
  const [source, setSource] = useState(null);
  const [pasting, setPasting] = useState(false);
  const [reading, setReading] = useState(false);
  const [over, setOver] = useState(false);
  const [targetRole, setTargetRole] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [scored, setScored] = useState(null);
  const [before, setBefore] = useState(null);

  const [licenseKey, setLicenseKey] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [licenseError, setLicenseError] = useState("");
  const resultsRef = useRef(null);
  const latest = useRef(0);

  useEffect(() => {
    if (!result) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    resultsRef.current?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
  }, [result]);

  async function takeFile(file) {
    if (!file) return;
    const turn = ++latest.current;
    setError("");
    setSource(null);
    setPasting(false);
    setReading(true);
    try {
      const { readResume } = await import("../lib/read.js");
      const read = await readResume(file);
      if (!read.text) throw new Error("No text found in this file. It is probably a scan or a picture, and a company's software can't read it either. Export it from Word or Google Docs instead.");
      if (turn === latest.current) setSource({ ...read, name: file.name });
    } catch (err) {
      if (turn === latest.current) setError(err.message);
    } finally {
      if (turn === latest.current) setReading(false);
    }
  }

  function takeSample() {
    latest.current += 1;
    setReading(false);
    setPasting(false);
    setError("");
    setSource({ name: SAMPLE.name, text: SAMPLE.text, pages: 1, columns: 1 });
    setTargetRole(SAMPLE.role);
    setJobDescription(SAMPLE.job);
  }

  /** Scores in the browser in the demo, and on the server otherwise. */
  async function score(from, key = "") {
    const input = { text: from.text, pages: from.pages, columns: from.columns, role: targetRole.trim(), job: jobDescription };
    if (DEMO) {
      const report = scoreResume(input);
      return key ? report : freePart(report);
    }
    const res = await fetch("/api/score", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...input, licenseKey: key }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "The score didn't come through. Please try again.");
    return data;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (reading) return;
    if (!source?.text.trim()) {
      setError(pasting ? "Paste the text of your resume first." : "Please choose a resume file first.");
      return;
    }
    setError("");
    setLicenseError("");
    setLoading(true);
    try {
      // Whoever opened the full report keeps it for the next scans.
      const data = await score(source, unlocked ? licenseKey || "demo" : "");
      setBefore(null);
      setScored(source);
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function scoreAgain(text) {
    setLoading(true);
    setLicenseError("");
    const next = { ...scored, text };
    try {
      const data = await score(next, licenseKey || "demo");
      setBefore(result.overallScore);
      setScored(next);
      setResult(data);
    } catch (err) {
      setLicenseError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function resetScan() {
    latest.current += 1;
    setSource(null);
    setPasting(false);
    setReading(false);
    setTargetRole("");
    setJobDescription("");
    setResult(null);
    setScored(null);
    setBefore(null);
    setError("");
    setLicenseError("");
    window.scrollTo({ top: 0 });
  }

  async function openReport(e) {
    e?.preventDefault();
    setLicenseError("");
    setVerifying(true);
    try {
      setResult(await score(scored, DEMO ? "demo" : licenseKey.trim()));
      setUnlocked(true);
    } catch (err) {
      setLicenseError(err.message);
    } finally {
      setVerifying(false);
    }
  }

  const words = source?.text.trim() ? source.text.trim().split(/\s+/).length : 0;
  const full = unlocked && Boolean(result?.suggestions);

  return (
    <main className="site-shell">
      <nav className="topbar">
        <a className="brand" href="#top" aria-label="Hireability Score home">
          <span className="brand-mark">H</span>
          <span>Hireability<span className="brand-dot">.</span></span>
        </a>
        <div className="nav-note"><span className="status-dot" /> Resume intelligence for your next move</div>
      </nav>

      <section className="hero" id="top">
        <div className="hero-copy">
          <p className="eyebrow">Resume clarity, measured</p>
          <h1>Make your resume easier to <em>say yes</em> to.</h1>
          <p className="sub">
            Get a fast, honest read on the four signals recruiters and ATS systems look for first.
          </p>
        </div>
        <div className="hero-aside">
          <div className="signal-card">
            <div className="signal-top"><span>THE SIGNALS</span><span>01—04</span></div>
            <div className="signal-list">
              <div><span className="signal-index">01</span><span>ATS compatibility</span><b>Readable</b></div>
              <div><span className="signal-index">02</span><span>Quantified impact</span><b>Specific</b></div>
              <div><span className="signal-index">03</span><span>Clarity</span><b>Concise</b></div>
              <div><span className="signal-index">04</span><span>Keyword match</span><b>Relevant</b></div>
            </div>
          </div>
        </div>
      </section>

      <section className="workspace-grid" aria-label="Resume scorer">
        <form className="card intake-card" onSubmit={handleSubmit}>
          <div className="card-heading">
            <div><p className="section-kicker">01 / START HERE</p><h2>Bring your resume.</h2></div>
            <span className="free-badge">Free score</span>
          </div>
          <p className="card-intro">A PDF or Word file. A few seconds. No account or email required.</p>

          {pasting ? (
            <>
              <label className="field-label first" htmlFor="resume-text">Your resume as text</label>
              <textarea id="resume-text" className="job-description" rows="8" placeholder="Paste everything, from your name to your skills..." value={source?.text || ""} onChange={(e) => setSource({ ...PASTE, text: e.target.value })} />
            </>
          ) : (
            <label
              className={`dropzone ${source || over ? "has-file" : ""}`}
              htmlFor="resume-file"
              onDragOver={(e) => { e.preventDefault(); setOver(true); }}
              onDragLeave={() => setOver(false)}
              onDrop={(e) => { e.preventDefault(); setOver(false); takeFile(e.dataTransfer.files[0]); }}
            >
              <input id="resume-file" type="file" accept=".pdf,.docx,.txt,application/pdf" onChange={(e) => { takeFile(e.target.files[0]); e.target.value = ""; }} />
              <span className="upload-icon">↑</span>
              <span className="drop-title">{reading ? "Reading your file..." : source ? source.name : "Drop your resume here"}</span>
              <span className="drop-helper" aria-live="polite">{source ? `${words} words${source.pages ? ` on ${source.pages} ${source.pages === 1 ? "page" : "pages"}` : ""}, ready to score` : "or click to browse · PDF or Word"}</span>
            </label>
          )}
          <div className="role-suggestions">
            <button className="suggestion-chip" type="button" onClick={takeSample}>Try a sample resume</button>
            <button className="suggestion-chip" type="button" onClick={() => { latest.current += 1; setReading(false); setError(""); setPasting(!pasting); setSource(null); }}>{pasting ? "Upload a file instead" : "Paste text instead"}</button>
          </div>

          <label className="field-label" htmlFor="target-role">What role are you targeting? <span>Optional</span></label>
          <input id="target-role" type="text" placeholder="e.g. Product Marketing Manager" value={targetRole} onChange={(e) => setTargetRole(e.target.value)} />
          <div className="role-suggestions" aria-label="Suggested roles">
            {["Product Manager", "Software Engineer", "Marketing Manager"].map((role) => (
              <button className="suggestion-chip" type="button" key={role} onClick={() => setTargetRole(role)}>{role}</button>
            ))}
          </div>

          <label className="field-label" htmlFor="job-description">Paste the job description <span>Optional, improves keyword match</span></label>
          <textarea id="job-description" className="job-description" rows="4" placeholder="Paste the listing here for a more targeted comparison..." value={jobDescription} onChange={(e) => setJobDescription(e.target.value)} />

          <button className="primary-button" type="submit" disabled={loading || reading}>
            <span>{loading ? "Reading your resume..." : "Get my free score"}</span><span className="button-arrow">→</span>
          </button>
          {error && <div className="error" role="alert">{error}</div>}
          <p className="privacy-note"><span>✦</span> {DEMO ? "Your resume is read in your browser. It is never uploaded or kept." : "Only the text is sent to be scored. It is never kept or published."}</p>
        </form>

        <aside className="side-panel">
          <p className="section-kicker">WHAT YOU GET</p>
          <h2>A sharper first impression.</h2>
          <div className="benefit-list">
            <div><span>01</span><p><strong>A score you can act on</strong><br />A clear benchmark across the signals that matter.</p></div>
            <div><span>02</span><p><strong>Specific, not vague</strong><br />Suggestions grounded in the words on your page.</p></div>
            <div><span>03</span><p><strong>Built for real applications</strong><br />See where an ATS or busy recruiter may hesitate.</p></div>
          </div>
          <div className="side-footer"><span>Designed for job seekers</span><span>2026</span></div>
        </aside>
      </section>

      {result && (
        <section ref={resultsRef} className="results-section" aria-live="polite">
          <div className="results-header"><div><p className="section-kicker">YOUR READOUT</p><h2>The first impression, quantified.</h2></div><div className="result-actions"><span className="result-role">{targetRole || "General application"}</span>{full && <button className="reset-button" type="button" onClick={() => window.print()}>Print or save as PDF</button>}<button className="reset-button" type="button" onClick={resetScan}>New scan <span>↗</span></button></div></div>
          <div className="result-grid">
            <div className="card score-card">
              <div className="score-row">
              <div
                className="ring"
                style={{
                  background: `conic-gradient(var(--good) ${
                    (result.overallScore / 100) * 360
                  }deg, var(--line) 0deg)`,
                }}
              >
                <div className="inner">{result.overallScore}</div>
              </div>
              </div>
              <div className="score-meta"><span>OVERALL SCORE</span><strong>{result.overallScore}<small>/100</small></strong><p>{result.verdict}</p>{before !== null && <p className="change">{result.overallScore === before ? "Same as before" : `${result.overallScore > before ? "+" : "−"}${Math.abs(result.overallScore - before)} since the last text`}</p>}</div>
              <p className="ai-summary">{result.summary}</p>
            </div>

            <div className={`card breakdown-card ${full ? "" : "locked"}`} aria-hidden={full ? undefined : true}>
              <div className="breakdown-heading"><h3>Signal breakdown</h3><span>Score / 100</span></div>
              {result.categories.map((c, index) => (
                <div className="cat" key={c.name}>
                  <div className="cat-label"><span>{c.name}</span><span>{!full ? "00" : c.score ?? "Not scored"}</span></div>
                  <div className="progress-track"><div className="progress-bar" style={{ width: `${full ? c.score ?? 0 : [70, 45, 60, 50][index]}%` }} /></div>
                  {full && (c.checks.length > 0
                    ? <details className="checks"><summary>{c.checks.filter(({ ok }) => ok).length} of {c.checks.length} checks passed</summary><ul>{c.checks.map(({ label, ok }) => <li key={label} className={ok ? "" : "missed"}><span aria-hidden="true">{ok ? "✓" : "✕"}</span><span className="hidden-label">{ok ? "Passed:" : "To fix:"}</span> {label}</li>)}</ul></details>
                    : <p className="report-note">Add a role or a job description above to score this.</p>)}
                </div>
              ))}
            </div>
          </div>

          {!full && (
            <div className="card unlock-box">
              <div><p className="section-kicker">TAKE THE NEXT STEP</p><h3>Turn the score into an interview.</h3><p className="muted">{DEMO ? "The full report has the four scores, what to fix first, missing keywords and every line checked. It would cost $10. In this demo it is free." : "Unlock what to fix first, keyword gaps, and the complete report for $10."}</p></div>
              <div className="unlock-action">
              {DEMO ? (
                <button className="btn-link" type="button" onClick={openReport} disabled={verifying}>Open the full report <span>→</span></button>
              ) : (
                <>
                  {BUY && <a className="btn-link" href={BUY} target="_blank" rel="noopener noreferrer">Buy full report <span>→</span></a>}
                  <form onSubmit={openReport}>
                    <input type="text" aria-label="License key" placeholder="Paste your license key" value={licenseKey} onChange={(e) => setLicenseKey(e.target.value)} />
                    <button className="secondary-button" type="submit" disabled={verifying || !licenseKey.trim()}>{verifying ? "Verifying..." : "I have a license key"}</button>
                  </form>
                </>
              )}
              {licenseError && <div className="error" role="alert">{licenseError}</div>}
              </div>
            </div>
          )}
          {full && <Report key={scored.text} report={result} text={scored.text} onAgain={scoreAgain} busy={loading} />}
          {full && licenseError && <div className="error" role="alert">{licenseError}</div>}
        </section>
      )}
    </main>
  );
}
