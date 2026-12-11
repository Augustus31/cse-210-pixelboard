# Backend Architecture: D1 Database

## Context 
A Cloudflare Worker is unable to keep in-memory state between requests (see [Cloudflare Workers adr](cloudflare-worker.md)). In order to persist state like player statistics, state of a submission, when to declare winners, and other game state across requests, the backend needs a place to keep data.

In addition to this, we also need to ensure atomic updates to game state in order to not have race conditions leading to undefined behavior. For example, if two cron jobs try to close the same pairing at the same time, it's possible that a user's win is counted twice. 


## Decision 

Keep the backend's game state in one Cloudflare D1 database. D1 is an SQL database (SQLite) that is natively a part of cloudflare services. This lends itself nicely to making setup easier.
  - Binding: Database is bound to the worker via a D1 binding in `backend/wrangler.jsonc`. Only the Worker can read or write to it.
  - Queries: Use plain SQL with `env.DB.prepare(...).bind(...)`. All values go through `bind` to prevent SQL injection.



## Alternatives
* **Workers KV**: This is a key-value store that is also natively in cloudflare. This database only guarantees eventual consistency where reads may not reflect the most recent write. This is unsuitable for our needs as we need to have atomic updates as listed above.
* **Using only the PDS**: Player drawings are stored in their own PDS, but individual player statistics (like wins or losses) need to be in a storage from the user's. This could arguably be moved to the bot's PDS, but this is only a solutino for player statistics, as we still need some kind of storage to hold state about the progress of an individual game.
* **Any other external database**: Would require more setup than the native D1 database.


## Consequences 
* The database is SQLite and therefore has all the limitations that an SQLite database has.
  - Fewer datatypes and features than a full-fledged relational database like Postgres.
* Free plan has limits on the number of reads and writes that can run per day (5 million row reads, 100,000 row writes each day).
* In the future if we wanted to increase the number of workers, there would have to be thought about how each worker interacts with the database.
* One could argue that having all of this data in the database is counterintuitive since the ATProtocol is about "owning your own data". However, we believe this to be a reasonable tradeoff as the user's individual data is still owned in their PDS, but the data with regards to the game is stored in the database to prevent users from modifying their own stats.
