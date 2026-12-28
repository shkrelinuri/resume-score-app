# Resume Score

Scores a resume out of 100 and says what to fix first. It reads the file the way a company's hiring software does, checks it against a job description, and explains every point.

**[Try it live](https://shkrelinuri.github.io/resume-score/)**, with your own resume or the sample one. In the live demo everything runs in your browser, so the file is never uploaded.

![The score of a resume](docs/result.webp)

## What it does

- Reads PDF and Word files, or pasted text, and finds out if the page has two columns.
- Gives four scores: how easy it is for software to read, how well it shows results, how clear it is, and how well it matches the job.
- Lists what to fix first, with the lines it is about and how many points each fix is worth.
- Rewrites weak openings. "Responsible for managing a team" becomes "Managed a team". It never makes up facts or numbers.
- Compares the resume with the job description: missing skills, the job title and the years of experience.
- Shows the text that software gets out of the file. You can edit it, score it again and see the difference.

## How it works

The score comes from fixed rules in `lib/score.js`, so the same resume always gets the same score. No AI is needed and a scan costs nothing.

| File | What it does |
| --- | --- |
| `lib/read.js` | Turns a PDF or Word file into text, in the browser |
| `lib/score.js` | Finds sections and bullet points, and scores them |
| `lib/words.js` | About 280 skills with their other names, 20 kinds of jobs, verbs and empty words |
| `lib/license.js` | Checks a Gumroad license key on the server, and refuses refunded ones |
| `lib/rewrites.js` | Optional: a language model rewrites the five weakest lines |

In the version with a server, only the total score is sent to the browser until a license key is checked. The live demo has no server, so the full report is open to everyone.

## Run it

You need Node.js 22 or newer.

```
npm install
npm run dev
```

Open http://localhost:3000. It works without any keys. To sell the full report or turn on the rewrites, copy `.env.example` to `.env.local` and fill it in.

```
npm test             # 15 tests of the reading, the scoring and the license check
npm run build:demo   # the static version, in the folder "out"
```

## What is missing

- It only knows English.
- The rules don't understand meaning. A true but boring line with a number still scores well, so read the tips with your own judgment.
- Scans and pictures are refused, because there is no text in them.
- The Gumroad check and the rewrites are tested with stand-in answers, not with a real product or key yet.

Built by [Nuri Shkreli](https://shkrelinuri.github.io/portfolio/), backend and web developer in Tirana, Albania.
