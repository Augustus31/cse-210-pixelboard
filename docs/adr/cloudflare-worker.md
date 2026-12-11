# Backend Architecture: Cloudflare Worker

## Context

In order to implemement our game app, the app needs two things: 
  - both a frontend for the drawing aspect
  - a backend for the game logic (daily theme gen, submissions and pairirngs, cron jobs for closing pairings and making matchings) and integration with bluesky. 
 
We implemented the frontend and realized after committing to a project idea, that we were going to need a backend for the reasons above. We also realized that the backend code does not need to keep state between requests, as long as the state is in the database that every request can read and write. This led us to some kind of serverless backend (due to budget) that could also had some kind of database that allowed us to synchronize state. 

## Decision

Run the backend as one Cloudflare Worker, in the `cse-210-pixelboard/backend/` folder. The same Worker also is used to serve the frontend. 

  - **Frontend**: Vite builds the frontend into `dist/`. The Worker serves these files as static assets (`"assets": { "directory": "../dist" }` in `backend/wrangler.jsonc`).
  - **Backend**: The Worker handles all API requests to `/api/`, and serves static assets for everything else.
  - **Plan**: Use the worker free plan. If we need more, we can change to the paid plan ($5/month) without making changes to the code.
  - **Deployment**: Automatically deploys the changes made to main(which is production) in our case.

## Alternatives

- **Keep node server on a VM like EC2**: This would require a server to be running 24/7, which is not ideal from a budget perspective. Nobody on the team wanted to take on the burden of managing a server on their own either. Also, as explained above, we don't necessarily need a constantly running backend, which makes this kind of architecture overkill. 
- **Cloudflare Pages for the frontend, and a separate Worker for the backend**: This is what I originally intended before realizing that a cloudflare worker can have static assets at no extra cost, making a seperate cloudflare worker and cloudflare pages more work than necessary. Additionally, pages doesn't support CRON triggers which is what we need for handling backend state.
- **Github Pages for the frontend, and a separate backend**: Github pages can only serve static files. The backend would have to be deployed separately, and using two hosts makes development more complicated. 
- **Other serverless options like Vercel or Netlify**: These options work similar to Cloudflare workers in that they serve a frontend with serverless functions. We chose Cloudflare because its free plan has higher request limits and no extra cost for static assets.

| Worker | Free plan backend requests | Static site files | 
| -------- | -------- | -------- |
| Cloudflare Workers    |  100,000 per day (~3 million per month)    | Free and unlimited     | Requests fail until the daily reset |
| Vercel Hobby    | 1 million invocations a month with 4 hours of active CPU  | Counted Seperately    | 
| Netlify Free | Shared budget of 300 credits a month where web requests cost 2 credits per 10,000 and compute costs extra| Counted with the same 300 credits |

- **Amazon Lambda**: Decided to put this in it's own category because it is a very viable option compared to the others. It's free tier allows 1 million requests a month which would cover our needs. However, it would require many different services that cloudflare does all in one. An example of this is we would need to use CloudFront for the frontend, a database, or EventBridge for scheduling jobs. Cloudflare makes this easy and all in one place. 

## Consequences

- The app now depends on cloudflare for essentially everything. If a move to a different host was to happen, it would require rewrites due to using the cloudflare api.
- Worker keeps no state in memory between requests meaning the architecture designed for this is meant to be severless and stateless.
- Free plan has limits where we may have to switch to a paid plan
  - 100,000 worker requests each day
  - 10 ms of CPU time for each request 
  - 50 outbound requests in each run
- The repo now has two npm projects, the frontend at root, and worker in the `worker` directory.
