# TTF
TTF's Krillion: a trivia game where the most obscure answer scores the most.

## Dev notes
Single branch. Directly commit to main. No simultaneous work.

## Change the questions
Edit [questions.txt](questions.txt); the format is explained at the top of the file.
Once pushed to `main`, Render redeploys with the new questions. If the file has a mistake, the
build fails with the line number and the previous version stays live.

| Tier | Points | Depth |
| --- | --- | --- |
| One in a Krillion | 100 | 1,000 m |
| Deep Cut | 85 | 850 m |
| Rare | 60 | 600 m |
| Schooler | 30 | 300 m |
| Too Clever | 15 | 150 m |
| Plankton | 10 | 100 m |
| Not listed / out of time | 0 | 0 m |

Capitals, accents, punctuation, plurals and small typos are forgiven.

## Run locally
Needs Node 20 or newer; there is nothing to install.

    npm test
    npm start

Then open http://localhost:3000.

## Deploy to Render
In the Render dashboard choose **New > Blueprint** and select this repository.
`render.yaml` supplies the settings.
