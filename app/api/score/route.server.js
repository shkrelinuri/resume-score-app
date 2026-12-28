import { checkLicense } from '../../../lib/license.js';
import { suggestRewrites } from '../../../lib/rewrites.js';
import { ResumeError, freePart, scoreResume } from '../../../lib/score.js';

const answer = (body, status = 200) => Response.json(body, { status });
const line = (value, most) => (typeof value === 'string' ? value.slice(0, most) : '');

/** The file is read in the browser, so only its text arrives here. Nothing is stored. */
export async function POST(request) {
  const raw = await request.text().catch(() => '');
  if (raw.length > 120000) return answer({ error: 'This resume is too long.' }, 413);
  let input;
  try { input = JSON.parse(raw); } catch { return answer({ error: 'The request could not be read.' }, 400); }

  try {
    const report = scoreResume({ text: line(input?.text, 40000), pages: Number(input?.pages) || null, columns: Number(input?.columns) || null, role: line(input?.role, 120), job: line(input?.job, 12000) });
    const key = line(input?.licenseKey, 100).trim();
    if (!key) return answer(freePart(report));
    const license = await checkLicense(key);
    if (!license.ok) return answer({ error: license.reason }, license.status);
    return answer({ ...report, rewrites: await suggestRewrites(report, line(input?.role, 120)) });
  } catch (error) {
    if (error instanceof ResumeError) return answer({ error: error.message }, 400);
    console.error('Scoring failed:', error);
    return answer({ error: 'Something went wrong. Please try again.' }, 500);
  }
}
