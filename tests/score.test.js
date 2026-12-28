import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkLicense } from '../lib/license.js';
import { layout, wordText } from '../lib/read.js';
import { suggestRewrites } from '../lib/rewrites.js';
import { SAMPLE } from '../lib/sample.js';
import { ResumeError, freePart, hasNumber, parse, rewrite, scoreResume, wanted } from '../lib/score.js';

const NOW = new Date('2026-12-28');
const score = (change = {}) => scoreResume({ ...SAMPLE, ...change }, NOW);
const part = (report, id) => report.categories.find((one) => one.id === id).score;
const STRONG = `Ada Test
Tirana | ada@example.com | +355 60 000 0000 | github.com/example

SUMMARY
Backend developer with four years of experience in Node.js and SQL. Built an ordering service that handles 40,000 orders a month.

WORK EXPERIENCE
Backend Developer, Example Ltd
01/2022 - Present
• Built an ordering API in Node.js that handles 40,000 orders a month
• Cut the average response time from 900 ms to 120 ms with Redis and better SQL
• Led a team of 4 developers and reviewed 15 pull requests each week
• Moved 12 services to Docker on AWS, which reduced hosting costs by 35%
• Wrote 300 unit tests and raised coverage from 20% to 85%
• Designed the PostgreSQL schema for 3 new products

EDUCATION
BSc Computer Science, 2021

SKILLS
JavaScript, TypeScript, Node.js, Python, Java, SQL, PostgreSQL, Redis, Docker, AWS, REST APIs, Git, CI/CD, Unit testing, Microservices, Agile, React`;

test('the same resume always gets the same score', () => assert.deepEqual(score(), score()));

test('a strong resume beats a weak one', () => {
  const strong = scoreResume({ text: STRONG, pages: 1, columns: 1, role: 'Backend Developer' }, NOW);
  assert.ok(strong.overallScore >= 85, String(strong.overallScore));
  assert.ok(score().overallScore < strong.overallScore - 10);
});

test('every fix raises the score', () => {
  const start = score().overallScore;
  const better = SAMPLE.text.replace('Responsible for managing the company\'s social media channels and writing posts every week', 'Managed 4 social media channels and raised reach by 60% in a year').replace('Helped with email campaigns and the monthly report', 'Sent 3 email marketing campaigns a month and tracked KPIs in Google Analytics').replace('Motivated marketing specialist', 'Marketing Manager');
  assert.ok(score({ text: better }).overallScore > start);
});

test('bullets are found, joined over two lines, and kept apart from the next job', () => {
  const { bullets, sections } = parse('EXPERIENCE\nCook, Example Kitchen\n2020 - 2022\n• Prepared lunch for 80 guests every day together with\ntwo other cooks\n• Trained 5 new people in food safety and in how the kitchen works\nWaiter, Sample Bar\n2018 - 2020\n• Served 12 tables each night\nE D U C A T I O N\nSchool');
  assert.deepEqual(bullets, ['Prepared lunch for 80 guests every day together with two other cooks', 'Trained 5 new people in food safety and in how the kitchen works', 'Served 12 tables each night']);
  assert.ok(sections.education);
});

test('years and versions are not results', () => {
  for (const line of ['Worked there from 2019 to 2021', 'Joined in March 2020', 'Used Python 3 and HTML5', 'Was on call 24/7']) assert.equal(hasNumber(line), false, line);
  for (const line of ['Cut costs by 20%', 'Led a team of five', 'Saved $3k', 'Served 1,200 guests']) assert.equal(hasNumber(line), true, line);
});

test('a rewrite only changes the opening', () => {
  assert.equal(rewrite('Responsible for managing a team of 5'), 'Managed a team of 5');
  assert.equal(rewrite('In charge of running the shop and training new staff'), 'Ran the shop and training new staff');
  assert.equal(rewrite('Tasked with carrying boxes'), 'Carried boxes');
  assert.equal(rewrite('Responsible for marketing'), null);
  assert.equal(rewrite('Built a shop'), null);
});

test('skills are matched as whole words', () => {
  const report = scoreResume({ text: STRONG.replace('JavaScript, ', ''), job: `${'We build software with great people in a small office in the city center. '.repeat(3)}You know Java, JavaScript, Go, R and Excel.` }, NOW);
  assert.ok(report.keywords.found.includes('Java'));
  for (const name of ['JavaScript', 'Go', 'R', 'Excel']) assert.ok(report.keywords.missing.includes(name), name);
  assert.ok(!wanted(`${'We go to great lengths to help our team grow. '.repeat(4)}`, '')?.terms.some(({ names }) => names[0] === 'Go'));
});

test('without a job, the match is left out instead of guessed', () => {
  const report = score({ job: '', role: '' });
  assert.equal(part(report, 'keywords'), null);
  assert.ok(report.overallScore > 0);
});

test('two columns cost points', () => assert.ok(part(score({ columns: 2 }), 'ats') < part(score({ columns: 1 }), 'ats')));

test('empty, foreign and strange texts are refused or survive', () => {
  assert.throws(() => scoreResume({ text: 'Hello' }), ResumeError);
  assert.throws(() => scoreResume({ text: 'Unë jam një zhvillues nga Shkodra dhe punoj me kompjutera çdo ditë '.repeat(6) }), /English/);
  const { overallScore } = scoreResume({ text: 'the word and a word in the text of this page '.repeat(12), role: '((', job: '[[' });
  assert.ok(overallScore >= 0 && overallScore <= 100);
});

test('the free part gives nothing away', () => {
  const free = freePart(score());
  assert.deepEqual(Object.keys(free), ['overallScore', 'verdict', 'summary', 'categories']);
  assert.deepEqual(free.categories.map((one) => Object.keys(one)), [['name'], ['name'], ['name'], ['name']]);
});

test('a page with two columns is read one after the other', () => {
  const items = Array.from({ length: 10 }, (_, row) => [{ text: `left ${row}`, x: 40, y: 700 - row * 15, width: 60, size: 10 }, { text: `right ${row}`, x: 250, y: 700 - row * 15, width: 60, size: 10 }]).flat();
  const { columns, text } = layout(items, 595);
  assert.equal(columns, 2);
  assert.ok(text.indexOf('left 9') < text.indexOf('right 0'));
  const dates = Array.from({ length: 10 }, (_, row) => [{ text: 'A long line about a job at a company in a city', x: 40, y: 700 - row * 15, width: 300, size: 10 }, { text: '2020', x: 520, y: 700 - row * 15, width: 25, size: 10 }]).flat();
  assert.equal(layout(dates, 595).columns, 1);
});

test('Word text keeps its lines, lists and signs', () => {
  assert.equal(wordText('<w:p><w:r><w:t>R&amp;D</w:t></w:r></w:p><w:p><w:pPr><w:numPr><w:numId w:val="1"/></w:numPr></w:pPr><w:r><w:t>Built</w:t></w:r><w:r><w:t xml:space="preserve"> it</w:t></w:r></w:p>'), 'R&D\n• Built it');
  assert.equal(wordText('<w:p><w:pPr><w:pStyle w:val="ListBullet"/></w:pPr><w:r><w:t>Led</w:t></w:r></w:p>'), '• Led');
});

test('a license has to be bought and not refunded', async () => {
  const env = { GUMROAD_PRODUCT_ID: 'x' };
  const says = (body, status = 200) => async () => new Response(JSON.stringify(body), { status });
  assert.equal((await checkLicense('k', { env: {}, ask: says({ success: true }) })).ok, false);
  assert.equal((await checkLicense('k', { env, ask: says({ success: true, purchase: {} }) })).ok, true);
  assert.equal((await checkLicense('k', { env, ask: says({ success: false }, 404) })).status, 402);
  assert.equal((await checkLicense('k', { env, ask: says({ success: true, purchase: { refunded: true } }) })).ok, false);
  assert.equal((await checkLicense('k', { env, ask: async () => { throw new Error('down'); } })).status, 502);
});

test('the report still comes when the model fails', async () => {
  const env = { ANTHROPIC_API_KEY: 'x' };
  assert.deepEqual(await suggestRewrites(score(), '', { env: {} }), []);
  assert.deepEqual(await suggestRewrites(score(), '', { env, ask: async () => new Response('no', { status: 500 }) }), []);
  const good = await suggestRewrites(score(), '', { env, ask: async () => Response.json({ content: [{ type: 'text', text: '["a","b","c","d","e"]' }] }) });
  assert.equal(good.length, 5);
});
