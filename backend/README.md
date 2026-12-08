# Backend 

The backend is a Cloudflare Worker. It serves the built frontend and the API (`/api/*`).

## Set up

From the repo root:

```sh
npm install
npm --prefix backend install 
```

Create the local database (have to rerun on new migrations):

```sh
cd backend
npx wrangler d1 migrations apply pixelboard-db --local
```

## Run
```sh
npm run build 
cd backend 
npx wrangler dev
```

This starts the local server and prints its URL. 


## Test 
You must run the following command in the backend dir. 

```sh
npm test
```

