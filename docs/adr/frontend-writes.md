# Frontend Writes Drawings to the PDS

## Context 
Each drawing that the user submits as a submission to the game needs to be stored to the user's PDS, as a record of our lexicon (`cloud.pixelboard.imageBoard`). The idea behind the ATProtocol is that the user's own their own data so it MUST be stored into their PDS. 

In order to write a record to a user's PDS, an app must be logged in as that player with AT Protocol OAuth (which is talked about more in the [oauth](oauth.md) adr). Thus only the part of the app that does the login is able to write records to the user's PDS. 

The backend also needs the drawing in order to make a BOT posting of it on bluesky for the game. Thus, we had to make the decision of where this write was going to happen. 

## Decision 
The frontend is responsible for writing records to the user's PDS, while the backend is responsible for retrieving the record from the user's PDS and making the posting. A diagram of this flow is shown in [backend_design.png](../images/backend_design.png).  

The backend never logs in as the player, and it never stores the player's credentials. We believe that this is more aligned with the essence of the bluesky protocol, where the user is in control of their own data. 

## Alternatives 
- **The backend writes the drawing to the user's PDS**: In this flow, the frontend would send the image to the backend, and the backend would write the record to the user's PDS. For this, the backend would be required to do the OAuth login itself and store each player's session. This would make the frontend simpler, but then the backend would have write access to each user's account. This goes against the essence of the ATProtocol, but it also would be more complex in having to store and encrypt tokens (and refreshing them) for each player. 
- **The backend stores the drawing itself**: In this flow, the frontend sends the image to the backend in the same way as above, and the backend would store it in the database. This would be the simplest for the backend, but goes against the idea of the ATProtcol and owning your data. 

## Consequences
- If backend db gets leaked, no private user data is at risk
- Validation of the image in the PDS has to happen twice
- Any person can send any URI to the submissions endpoint, making the endpoint need no login. However, a different user can make a submission on someone else's behalf which may be something to consider.
