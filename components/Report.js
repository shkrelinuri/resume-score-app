import { useEffect, useState } from 'react';

function Quotes({ quotes }) {
  return quotes?.length ? <div className="quotes">{quotes.map(({ before, after }) => <p key={before}><span>{before}</span>{after && <strong>{after}</strong>}</p>)}</div> : null;
}

function CopyButton({ text }) {
  const [done, setDone] = useState(false);
  useEffect(() => { if (!done) return undefined; const wait = setTimeout(() => setDone(false), 2000); return () => clearTimeout(wait); }, [done]);
  return <button className="reset-button" type="button" onClick={async () => { try { await navigator.clipboard.writeText(text); setDone(true); } catch { /* The browser said no. */ } }}>{done ? 'Copied' : 'Copy the list'}</button>;
}

/** Everything behind the score. */
export function Report({ report, text, onAgain, busy }) {
  const [draft, setDraft] = useState(text);
  const { suggestions, keywords, lines, rewrites } = report;
  const good = lines.filter(({ notes }) => !notes.length).length;
  return (
    <>
      <div className="card unlocked-report">
        <div className="breakdown-heading"><div><p className="section-kicker">FULL REPORT</p><h3>What to fix first</h3></div>{suggestions.length > 0 && <CopyButton text={suggestions.map(({ title, text: how }, index) => `${index + 1}. ${title}\n${how}`).join('\n\n')} />}</div>
        {suggestions.length ? <ol className="fixes">{suggestions.map(({ title, text: how, quotes, points, category }) => (
          <li key={title}><div className="fix-top"><strong>{title}</strong><span>{category}, up to +{points}</span></div><p>{how}</p><Quotes quotes={quotes} /></li>
        ))}</ol> : <p className="report-note">Nothing big left to fix. Read it out loud once, and send it.</p>}
      </div>

      {rewrites?.length > 0 && <div className="card unlocked-report"><h3>Your weakest lines, rewritten</h3><p className="report-note">Fill in the brackets with your own numbers, and keep only what is true.</p><Quotes quotes={rewrites} /></div>}

      {keywords && (
        <div className="card unlocked-report">
          <h3>{keywords.from === 'job' ? 'Words from the job' : 'Words common for this role'}</h3>
          {keywords.from === 'role' && <p className="report-note">This is a general list for the title. Paste the job description to compare with the real one.</p>}
          <div className="keyword-grid">
            <div><p className="keyword-title">Missing in your resume ({keywords.missing.length})</p><ul className="keywords missing">{keywords.missing.map((word) => <li key={word}>{word}</li>)}</ul></div>
            <div><p className="keyword-title">Found ({keywords.found.length})</p><ul className="keywords">{keywords.found.map((word) => <li key={word}>{word}</li>)}</ul></div>
          </div>
        </div>
      )}

      {lines.length > 0 && (
        <div className="card unlocked-report">
          <h3>Line by line</h3>
          <p className="report-note">{good} of {lines.length} lines are fine as they are.</p>
          <ul className="line-list">{lines.map(({ text: line, notes }, index) => <li key={index}><span>{line}</span><small className={notes.length ? '' : 'fine'}>{notes.join(', ') || 'good'}</small></li>)}</ul>
        </div>
      )}

      <form className="card unlocked-report" onSubmit={(event) => { event.preventDefault(); onAgain(draft); }}>
        <h3>What the software reads</h3>
        <p className="report-note">This is the text that comes out of your file. If words are missing or mixed up here, a company&apos;s system sees the same. Change something and score it again to see what it does.</p>
        <label className="hidden-label" htmlFor="read-text">The text of your resume</label>
        <textarea id="read-text" className="job-description" rows="14" value={draft} onChange={(event) => setDraft(event.target.value)} spellCheck="false" />
        <button className="primary-button" type="submit" disabled={busy || draft.trim() === text.trim()}><span>Score this text again</span><span className="button-arrow">→</span></button>
      </form>
    </>
  );
}
