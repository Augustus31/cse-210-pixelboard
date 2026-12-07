# Close Pairings with Cron Job 

## Context 

After two submissions are paired, the bot posts both drawings to Bluesky, and people vote by replying to the post. After the voting ends, the back must:

1. Count the votes.
2. Record the winner/loser/tie
3. Update the two player's user stats in the db

Nobody is sending a direct request to the backend to do this operation, so this work cannot be triggered by an API request. In addition, the Worker's do not carry anything in memory between requests, and so it can't be as a simple as a timer.

## Decision
We will use a Cron Trigger (built into Cloudflare) to run a handler every `5` minutes. This following code will: 

1. Find finished pairings 
    - Query the database to get all the pairrings that are not closed, and time has elapsed that ends the game.
2. Close each pairings 
    - Get the votes from the bot code 
    - Count the votes
    - Decide the winner 
    - Update the winner/loser/tie in the database
  
## Alternatives 
- **Close a pairing when someone looks at it**: This wouldn't need a schedule but results would only appear once someone asks for them. This would likely be triggered when someone opens the frontend and wants to display user stats. This is possible, but could be slow and therefore was no chosen. Additionally, there is another cron job that has to be executed every `5` minutes as well to create pairrings.
- **Count votes live from Bluesky event stream**: Requires a connection to be kept open which is not possible with serverless.

## Consequences 
- Results will appear up to `5` minutes after voting ends
- One run uses at most `1 + 3x` requests and queries: 1 query to find pairrings, and for each pairing, 1 call to bluesky, 1 update of the db and 1 update of the user stats. Our cron job has to adhere to `1 + 3x < 50` this inequality where `x` is the number of pairrings found. Therefore, unless our game stays relatively small, we may have to pay for the free tier. 
- Votes are only counted once (the most recent) and users are unable to vote in their own game
