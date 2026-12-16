# Nichollion
Nichollion: a daily rare-answer trivia game made for TTF, based on
[OpenKrillion](https://github.com/VulcanEon/openkrillion.com-service) and set up to run on Render.

## Art
The pixel portraits of Nicholas are `public/assets/nic-*.png`. The photos they were made from stay
local in `art-references/` and are not committed.

## Dev notes
Single branch. Directly commit to main. No simultaneous work.

## Change the questions
Edit [questions.txt](questions.txt); the format is explained at the top of the file. Once pushed to
`main`, Render redeploys. If the file has a mistake, the build fails with the line number and the
previous version stays live.

A dive is every question in the file, up to 7. With 14, 21, ... questions, a different dive of 7 is played each day. The day
changes at midnight Singapore time, set by `ZONE` in `public/rules.mjs`. Dive #1 is set in
`src/config.mjs`.

## Run locally
Needs Node 24; there is nothing to install. In Windows PowerShell, type `npm.cmd` instead of `npm`.

    npm test
    npm start

Then open http://localhost:3000.

## Deploy to Render
Choose **New > Blueprint** and select this repository. `render.yaml` supplies the settings.

Games are kept in the server's memory, so they are forgotten when it restarts or a free server goes
to sleep. Players keep their own history in their browser, but could replay that day's dive. To keep
games permanently, add a Render disk (paid) and set `DATABASE_PATH` to a file on it.

## License
MIT. See [LICENSE](LICENSE) and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
