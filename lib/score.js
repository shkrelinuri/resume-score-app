import { BUZZ, OUTCOMES, ROLES, SKILLS, SOFT, STOP, VERBS, WEAK, pastOf } from './words.js';

// Reads a resume as plain text and scores it with fixed rules, so the same resume always gets the same score
// and every point can be explained. It runs in the browser and on the server.

const HEADINGS = {
  summary: /^(professional |career |personal |executive )?(summary|profile|objective|statement)$|^about( me)?$/,
  experience: /^(professional |work |relevant |employment |career )?(experience|history|employment)$|^(work|employment|career) (history|experience)$|^experiences?$/,
  projects: /^(personal |selected |key |academic |side |relevant )?projects?$|^portfolio$/,
  education: /^education( (and|&) (training|certifications?|qualifications))?$|^(academic )?(background|qualifications)$|^studies$/,
  skills: /^(technical |key |core |professional |relevant |hard |soft |other )?(skills|competencies|technologies|expertise|tools)( (and|&) \w+)?$|^tech(nical)? stack$/,
  volunteering: /^volunteer(ing)?( (work|experience))?$|^leadership( experience)?$/,
  other: /^(certifications?|certificates|licenses|languages?|awards|honou?rs|achievements|interests|hobbies|references|publications|courses|training|additional information|contact( (me|details|information))?)( (and|&) \w+)?$/,
};
const MONTH = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?';
const DAY = `(?:${MONTH},?\\s+)?(?:\\d{1,2}[/.])?(?:19|20)\\d{2}`;
const RANGE = new RegExp(`(${DAY})\\s*(?:-|–|—|to|until)\\s*(${DAY}|present|current|now|today|ongoing)`, 'i');
const RANGES = new RegExp(RANGE.source, 'gi');
const BULLET = /^\s*(?:[•●▪■◦○‣⁃∙·➢➤►✓✔*]|[-–—](?=\s)|o(?=\s+[A-Z]))\s*/;
const NUMBER_WORDS = /\b(two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|dozens?|hundreds?|thousands?|millions?)\b/i;

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const wordsOf = (text) => text.match(/[\p{L}\p{N}][\p{L}\p{N}'’.+#-]*/gu) ?? [];
const share = (part, all) => (all ? part / all : 0);
const clamp = (value) => Math.max(0, Math.min(100, Math.round(value)));
const short = (text, most = 150) => (text.length > most ? `${text.slice(0, most).replace(/\s+\S*$/, '')}…` : text);
const many = (count, one, more = `${one}s`) => `${count} ${count === 1 ? one : more}`;
const upper = (text) => text.charAt(0).toUpperCase() + text.slice(1);

export function clean(text) {
  return String(text ?? '').normalize('NFKC').replace(/\r\n?/g, '\n').replace(/[\u200b-\u200f\ufeff\u00ad]/g, '').replace(/[\ue000-\uf8ff]/g, '•').replace(/[\t\u00a0]+/g, ' ').split('\n').map((line) => line.replace(/ {2,}/g, ' ').trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

function headingOf(line) {
  // "E X P E R I E N C E" is one word to a person.
  const plain = /^(?:\p{L} ){3,}\p{L}$/u.test(line) ? line.replace(/ /g, '') : line;
  const text = plain.toLowerCase().replace(/[^\p{L}& ]/gu, '').trim();
  if (!text || text.split(' ').length > 5) return null;
  return Object.keys(HEADINGS).find((name) => HEADINGS[name].test(text)) ?? null;
}

/** Splits the text into its sections and its bullet points. */
export function parse(text) {
  const sections = { top: [] };
  let at = 'top';
  for (const line of text.split('\n')) {
    const heading = headingOf(line);
    if (heading) { at = heading; sections[at] ??= []; } else if (line) sections[at].push(line);
  }
  const working = ['experience', 'projects', 'volunteering'].filter((name) => sections[name]);
  const lines = working.length ? working.flatMap((name) => sections[name]) : sections.top;
  const marked = lines.some((line) => BULLET.test(line));
  const bullets = [];
  let open = false;
  let before = '';
  for (const [index, line] of lines.entries()) {
    if (BULLET.test(line)) { bullets.push(line.replace(BULLET, '')); open = true; } else if (RANGE.test(line)) open = false;
    else if (open && !RANGE.test(lines[index + 1] ?? '') && (/^[\p{Ll}\d(&$€£]/u.test(line) || (before.length > 55 && !/[.!;:]$/.test(before)))) bullets[bullets.length - 1] += ` ${line}`;
    else {
      open = false;
      if (!marked && wordsOf(line).length > 6 && !RANGE.test(lines[index + 1] ?? '')) { bullets.push(line); open = true; }
    }
    before = line;
  }
  return { sections, bullets: bullets.map((line) => line.trim()).filter((line) => wordsOf(line).length > 2) };
}

/** A number that says how much. Years, versions and words like "24/7" don't count. */
export function hasNumber(line) {
  const left = line.replace(RANGES, ' ').replace(new RegExp(DAY, 'gi'), ' ').replace(/\b24\/7\b|\b\dD\b/gi, ' ').replace(/\b(?:python|node|angular|vue|windows|office|level|grade|iso|version|php|java|web|phase|stage)\s?[\d.]+/gi, ' ');
  return /(?:^|[\s($€£~+<>≈-])\d/.test(left) || NUMBER_WORDS.test(left);
}
const startsStrong = (line) => {
  const [first, second] = wordsOf(line.toLowerCase());
  const word = first?.endsWith('ly') && second ? second : first;
  return !WEAK.test(line) && Boolean(word) && (VERBS.has(word) || VERBS.has(word.replace(/^(re|co)-/, '')) || /[a-z]{3,}ed$/.test(word));
};

/** "Responsible for managing a team" becomes "Managed a team". Nothing else is changed or made up. */
export function rewrite(line) {
  const rest = line.replace(WEAK, '');
  const gerund = rest.match(/^([a-z]+ing)\b/i)?.[1];
  if (rest === line || !gerund || /^(during|training|marketing|accounting|engineering|building maintenance|morning|evening)$/i.test(gerund)) return null;
  return upper(rest.replace(gerund, pastOf(gerund.toLowerCase())).replace(/( and |, )([a-z]+ing)\b/g, (all, join, word) => (/^(marketing|training|accounting|engineering|building|pricing|billing|including|using)$/.test(word) ? all : join + pastOf(word))));
}

function yearsIn(lines, now) {
  const months = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
  const when = (text, end) => {
    if (!/\d{4}/.test(text)) return now.getFullYear() * 12 + now.getMonth();
    const month = months.indexOf(text.trim().slice(0, 3).toLowerCase());
    const digits = text.match(/(\d{1,2})[/.]\d{4}/);
    return Number(text.match(/\d{4}/)[0]) * 12 + (month >= 0 ? month : digits ? digits[1] - 1 : end ? 6 : 0);
  };
  const spans = [...lines.join('\n').matchAll(RANGES)].map(([, from, to]) => [when(from, false), when(to, true)]).filter(([from, to]) => to >= from).sort((a, b) => a[0] - b[0]);
  let total = 0;
  let last = -Infinity;
  for (const [from, to] of spans) { total += Math.max(0, to - Math.max(from, last)); last = Math.max(last, to); }
  return { spans: spans.length, years: total / 12 };
}

const finders = new Map();
function has(text, term) {
  if (!finders.has(term)) {
    // One letter or a common word ("R", "Go", "Word") only counts with its capital.
    const exact = /^(R|Go|Word|Express|Spring|Node|Sketch|Rails|Swift|Rust|Lean|PR|JS|TS|ML|Excel|Spark|Looker|Dart)$/.test(term);
    finders.set(term, new RegExp(`(?<![\\p{L}\\p{N}+#.])${escape(term)}${/[a-z]$/i.test(term) ? '(?:s|es)?' : ''}(?![\\p{L}\\p{N}+#]|\\.\\p{L})`, exact ? 'u' : 'iu'));
  }
  return finders.get(term).test(text);
}
const hasAny = (text, names) => names.some((name) => has(text, name));

/** What the job asks for: known skills, soft skills at half weight, and words the listing repeats. */
export function wanted(job, role) {
  if (wordsOf(job).length >= 20) {
    const terms = [...SKILLS.filter((names) => hasAny(job, names)).map((names) => ({ names, weight: 1 })), ...SOFT.filter((names) => hasAny(job, names)).map((names) => ({ names, weight: 0.5 }))];
    if (terms.length < 6) {
      const known = terms.flatMap(({ names }) => names).join(' ').toLowerCase();
      const count = {};
      for (const word of wordsOf(job.toLowerCase())) if (/^\p{L}{5,}$/u.test(word) && !STOP.has(word) && !known.includes(word)) count[word] = (count[word] ?? 0) + 1;
      terms.push(...Object.entries(count).filter(([, times]) => times > 1).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([word]) => ({ names: [upper(word)], weight: 0.5 })));
    }
    if (terms.length >= 3) return { from: 'job', terms };
  }
  const found = role && ROLES.find(([title]) => title.test(role));
  if (!found) return null;
  return { from: 'role', terms: found[1].map((name) => ({ names: [...SKILLS, ...SOFT].find((names) => names[0] === name) ?? [name], weight: 1 })) };
}

export class ResumeError extends Error {}

/** `pages` and `columns` come from the PDF, and are missing for pasted text. */
export function scoreResume({ text: raw, pages = null, columns = null, role = '', job = '' }, now = new Date()) {
  const text = clean(raw).slice(0, 40000);
  const words = wordsOf(text);
  if (words.length < 40) throw new ResumeError('There is too little text here to score. If your PDF is a scan or a picture, a company\'s software can\'t read it either. Export it from Word or Google Docs instead.');
  const common = words.filter((word) => /^(the|and|of|to|in|for|with|a|on|at|by|from|as|an|is)$/i.test(word)).length;
  const { sections, bullets } = parse(text);
  if (common / words.length < 0.03 && !sections.experience && !sections.education) throw new ResumeError('This resume doesn\'t seem to be in English. The scorer only knows English for now.');

  const checks = { ats: [], impact: [], clarity: [], keywords: [] };
  /** `won` is from 0 to 1. `fix` is only shown when points were lost. */
  const check = (group, max, won, label, fix) => checks[group].push({ label, max, won: Math.max(0, Math.min(1, won)), ok: won >= 0.8, ...(won < 0.8 && fix ? { fix } : {}) });
  const yes = (value) => (value ? 1 : 0);

  // 1. Can a machine read it?
  const email = /[\w.+-]+@[\w-]+\.[\w.]+/.test(text);
  const phone = /(?:\+|\b0|\()[\d\s().-]{7,17}\d|\b\d{3}[-. ]\d{3}[-. ]\d{4}\b/.test(text);
  const link = /linkedin\.com|github\.com|behance\.net|dribbble\.com|\bhttps?:\/\/|\bwww\.|\b[\w-]+\.(?:github\.io|vercel\.app|dev|me|com|io)\/?[\w-]*/i.test(text.replace(/\S+@\S+/g, ''));
  const history = yearsIn(sections.experience ?? sections.projects ?? [], now);
  check('ats', 14, yes(email), email ? 'Email address found' : 'No email address found', { title: 'Add your email address', text: 'Put it in the text of the first lines. Some systems skip the header and footer of a page.' });
  check('ats', 8, yes(phone), phone ? 'Phone number found' : 'No phone number found', { title: 'Add a phone number', text: 'Write it with the country code, like +355 or +44.' });
  check('ats', 6, yes(link), link ? 'Link to a profile or a website found' : 'No link to LinkedIn or a website', { title: 'Add one link', text: 'LinkedIn, GitHub or a portfolio. Write the address out, because a hidden link gets lost.' });
  check('ats', 22, sections.experience ? 1 : sections.projects ? 0.6 : 0, sections.experience ? 'Experience section found' : 'No section called "Experience"', { title: 'Name a section "Experience"', text: 'Software looks for standard names. A creative title like "My journey" is often missed.' });
  check('ats', 10, yes(sections.education), sections.education ? 'Education section found' : 'No section called "Education"', { title: 'Add an "Education" section', text: 'One line is enough: the school, what you studied and the year.' });
  check('ats', 14, yes(sections.skills), sections.skills ? 'Skills section found' : 'No section called "Skills"', { title: 'Add a "Skills" section', text: 'List 8 to 15 real skills with the same words the job uses. Recruiters search by these words.' });
  check('ats', 10, history.spans ? 1 : 0, history.spans ? `Dates found, about ${history.years < 1 ? `${Math.max(1, Math.round(history.years * 12))} months` : many(Math.round(history.years), 'year')} in total` : 'No dates next to your jobs', { title: 'Put dates next to each job', text: 'Use one style everywhere, like "Mar 2023 – Present".' });
  if (columns) check('ats', 8, yes(columns === 1), columns === 1 ? 'One column, easy to read' : 'Two columns on the page', { title: 'Use one column', text: 'Some systems read straight across the page and mix the two columns into one line.' });
  const long = pages > 2 || words.length > 1100;
  check('ats', 8, long ? 0.3 : words.length < 180 ? 0.3 : 1, `${many(words.length, 'word')}${pages ? ` on ${many(pages, 'page')}` : ''}`, long ? { title: 'Make it shorter', text: 'One page is right for most people, two if you have more than ten years. Cut the oldest jobs first.' } : { title: 'Say a bit more', text: 'There is not enough here to judge you by. Add 3 to 5 bullet points for each job or project.' });

  // 2. Does it say how much?
  const total = bullets.length;
  const counted = bullets.filter(hasNumber);
  const strong = bullets.filter(startsStrong);
  const results = bullets.filter((line) => OUTCOMES.test(line));
  const flat = bullets.filter((line) => !hasNumber(line)).sort((a, b) => WEAK.test(a) - WEAK.test(b));
  check('impact', 20, total >= 6 ? 1 : total / 6, total ? `${many(total, 'line')} about what you did` : 'No lines about what you did', { title: 'Write more about what you did', text: 'Give each job or project 3 to 5 bullet points. Start each with what you did, and end with what it changed.' });
  check('impact', 40, share(counted.length, total) / 0.5, `${counted.length} of ${total} lines have a number`, { title: 'Put a number in half of your lines', text: 'Ask yourself: how many, how often, how fast, how much money? An honest estimate is fine.', quotes: flat.slice(0, 3).map((line) => ({ before: short(line) })) });
  check('impact', 20, share(strong.length, total) / 0.75, `${strong.length} of ${total} lines start with a strong verb`, bullets.some((line) => !startsStrong(line) && !WEAK.test(line)) && { title: 'Start each line with what you did', text: 'Words like built, led, sold, cut or trained.', quotes: bullets.filter((line) => !startsStrong(line) && !WEAK.test(line)).slice(0, 2).map((line) => ({ before: short(line) })) });
  check('impact', 20, share(results.length, total) / 0.35, `${results.length} of ${total} lines show a result`, { title: 'Say what changed because of you', text: 'Add the end of the story: "…, so orders went out a day earlier" or "…, which cut complaints by half".', quotes: bullets.filter((line) => !OUTCOMES.test(line) && !WEAK.test(line)).slice(0, 2).map((line) => ({ before: short(line) })) });

  // 3. Is it easy to read?
  const weak = bullets.filter((line) => WEAK.test(line));
  const wide = bullets.filter((line) => wordsOf(line).length > 32);
  const buzz = [...new Set(BUZZ.filter((word) => has(text, word)))].filter((word, index, all) => !all.some((other) => other !== word && other.includes(word)));
  const mine = text.split('\n').filter((line) => /\b(I|I'm|I’m|my|me|we|our)\b/.test(line)).length;
  const firsts = {};
  for (const line of bullets) { const word = wordsOf(line.toLowerCase())[0]; firsts[word] = (firsts[word] ?? 0) + 1; }
  const [again, times] = Object.entries(firsts).sort((a, b) => b[1] - a[1])[0] ?? ['', 0];
  const intro = (sections.summary ?? []).join(' ');
  const introWords = wordsOf(intro).length;
  check('clarity', 25, total ? 1 - share(weak.length, total) * 2.5 : 0.4, weak.length ? `${many(weak.length, 'line')} start${weak.length === 1 ? 's' : ''} with weak words` : 'No weak openings like "responsible for"', { title: 'Cut the weak openings', text: '"Responsible for" says what you were asked to do, not what you did.', quotes: weak.slice(0, 4).map((line) => ({ before: short(line), ...(rewrite(line) ? { after: short(rewrite(line)) } : {}) })) });
  check('clarity', 20, total ? 1 - share(wide.length, total) * 2 : 0.4, wide.length ? `${many(wide.length, 'line')} with more than 32 words` : 'Lines are short enough', { title: 'Split the long lines', text: 'Keep one idea in each line, in 10 to 25 words.', quotes: wide.slice(0, 2).map((line) => ({ before: short(line, 220) })) });
  check('clarity', 20, 1 - buzz.length / 5, buzz.length ? `${many(buzz.length, 'empty word')}: ${buzz.slice(0, 5).join(', ')}` : 'No empty words', { title: 'Replace the empty words', text: `Everyone writes "${buzz[0]}". Show it with one example instead, or delete it.` });
  check('clarity', 10, mine < 2 ? 1 : 1 - mine / 6, mine < 2 ? 'Written without "I" and "my"' : `"I", "my" or "we" in ${many(mine, 'line')}`, { title: 'Leave out "I" and "my"', text: 'A resume is about you already. "Built an app" is enough.' });
  check('clarity', 10, times < 4 ? 1 : 0.4, times < 4 ? 'Lines start in different ways' : `${times} lines start with "${upper(again)}"`, { title: `Don't start ${times} lines with "${upper(again)}"`, text: 'Use a different verb when the work was different.' });
  check('clarity', 15, !introWords ? 0.3 : introWords > 80 ? 0.4 : introWords < 10 ? 0.5 : 1, !introWords ? 'No short summary at the top' : `Summary with ${many(introWords, 'word')}`, introWords > 80 ? { title: 'Shorten your summary', text: 'Two or three sentences. A recruiter skims the first lines for a few seconds.' } : { title: 'Open with a short summary', text: 'Two sentences: what you do, for how long, and your best result.' });

  // 4. Does it match the job?
  const target = wanted(clean(job).slice(0, 12000), role);
  let keywords = null;
  if (target) {
    const found = target.terms.filter(({ names }) => hasAny(text, names));
    const missing = target.terms.filter((term) => !found.includes(term));
    const sum = (terms) => terms.reduce((all, { weight }) => all + weight, 0);
    const part = share(sum(found), sum(target.terms));
    keywords = { from: target.from, found: found.map(({ names }) => names[0]), missing: missing.map(({ names }) => names[0]) };
    check('keywords', 80, part / (target.from === 'job' ? 0.8 : 0.65), `${found.length} of ${target.terms.length} words ${target.from === 'job' ? 'from the job' : 'common for this role'}`, { title: 'Add the words that are missing', text: `${target.from === 'job' ? 'The job asks for' : 'Jobs like this often ask for'} ${keywords.missing.slice(0, 6).join(', ')}. Add only the ones you can really do, in "Skills" and in a line where you used them.` });
    const title = wordsOf(role.toLowerCase()).filter((word) => word.length > 2);
    if (title.length) check('keywords', 20, share(title.filter((word) => has(text, word)).length, title.length), title.every((word) => has(text, word)) ? 'The job title is in your resume' : `The title "${short(role, 60)}" is not in your resume`, { title: 'Write the job title in your resume', text: `If it is true for you, use "${short(role, 60)}" in your summary. Recruiters search by title.` });
    const asked = target.from === 'job' && Number(job.match(/(\d{1,2})\s*(?:\+|plus)?\s*(?:-\s*\d+\s*)?(?:years|yrs)/i)?.[1]);
    if (asked && asked < 21) check('keywords', 15, history.years + 0.5 >= asked ? 1 : history.years / asked, `The job asks for ${many(asked, 'year')}, your dates show about ${Math.round(history.years * 2) / 2}`, { title: 'You show fewer years than the job asks', text: 'You can still apply. Lead with your strongest project, and add internships or freelance work with dates.' });
  }

  const NAMES = [['ats', 'ATS Compatibility', 0.25], ['impact', 'Quantified Impact', 0.3], ['clarity', 'Clarity', 0.2], ['keywords', 'Keyword Match', 0.25]];
  const categories = NAMES.map(([id, name, weight]) => ({ id, name, weight, score: checks[id].length ? clamp((checks[id].reduce((all, { won, max }) => all + won * max, 0) / checks[id].reduce((all, { max }) => all + max, 0)) * 100) : null, checks: checks[id].map(({ label, ok }) => ({ label, ok })) }));
  const scored = categories.filter(({ score }) => score !== null);
  const overallScore = clamp(scored.reduce((all, { score, weight }) => all + score * weight, 0) / scored.reduce((all, { weight }) => all + weight, 0));

  const lost = scored.flatMap(({ id, name, weight }) => {
    const max = checks[id].reduce((all, one) => all + one.max, 0);
    return checks[id].filter(({ fix }) => fix).map((one) => ({ ...one.fix, category: name, points: Math.max(1, Math.round(((1 - one.won) * one.max * weight * 100) / max / scored.reduce((all, part) => all + part.weight, 0))) }));
  }).sort((a, b) => b.points - a.points);

  const [best, worst] = [[...scored].sort((a, b) => b.score - a.score)[0], [...scored].sort((a, b) => a.score - b.score)[0]];
  const verdict = overallScore >= 85 ? 'Strong. Ready to send.' : overallScore >= 74 ? 'Good, with a few things to fix' : overallScore >= 60 ? 'Decent, but it undersells you' : overallScore >= 45 ? 'Needs work before you send it' : 'Not ready to send yet';
  const summary = `${best.score >= 70 ? 'Your strongest signal is' : 'Your best part is'} ${best.name === 'ATS Compatibility' ? 'how easy it is for software to read' : best.name === 'Quantified Impact' ? 'the results you show' : best.name === 'Clarity' ? 'how clearly it is written' : 'how well it matches the job'}.${lost[0] ? ` The first thing to fix: ${lost[0].title.charAt(0).toLowerCase()}${lost[0].title.slice(1)}.` : ''}${worst.score < 45 && worst !== best ? ` ${worst.name} is pulling the score down.` : ''}`;
  const lines = bullets.map((line) => ({ text: short(line, 240), notes: [WEAK.test(line) && 'weak opening', !hasNumber(line) && 'no number', !WEAK.test(line) && !startsStrong(line) && 'no verb first', wordsOf(line).length > 32 && 'too long'].filter(Boolean) }));
  return { overallScore, verdict, summary, categories, suggestions: lost, keywords, lines, words: words.length };
}

/** What a visitor gets for free. The rest never leaves the server until it is paid for. */
export const freePart = ({ overallScore, verdict, summary, categories }) => ({ overallScore, verdict, summary, categories: categories.map(({ name }) => ({ name })) });
