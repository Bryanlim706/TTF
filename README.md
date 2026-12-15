# TTF
TTF's Krillion


## Dev notes
Single branch. Directly commit to main. No simultaneous work.

## Set questions and scores
Open `/admin`, type a question, and list its answers under the tier they score:
One in a Krillion 100, Deep Cut 85, Rare 60, Schooler 30, Too Clever 15, Plankton 10.

## Run locally
Needs Node 20 or newer. In Windows PowerShell, type `npm.cmd` instead of `npm`.

    npm install
    npm start

Then open http://localhost:3000/admin. Local questions are saved in `data/questions.json`,
which is not committed and is separate from the live site's questions.

## Deploy to Render
1. Create a Postgres database and copy its connection string.
2. In Render choose **New > Blueprint**, select this repository, and paste the string as `DATABASE_URL`.
3. Find the generated `ADMIN_PASSWORD` under the service's **Environment** tab. Use it to sign in to
   `/admin` with any username.
