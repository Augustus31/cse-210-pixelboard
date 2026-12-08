import 'dotenv/config';
import { AtpAgent } from '@atproto/api';
import { readFile } from 'fs/promises';

const agent = new AtpAgent({
        service: 'https://bsky.social',
    });

async function login() {
    await agent.login({
        identifier: process.env.BSKY_HANDLE,
        password: process.env.BSKY_APP_PASSWORD,
    });
}


async function getUserVotes(vote1Uri,vote2Uri){
    const likes1 = await agent.getLikes({
        uri: vote1Uri,
        limit: 100
    });
    const likes2 = await agent.getLikes({
        uri: vote2Uri,
        limit: 100
    });
    
    return {numberOf1s:likes1.data.likes.length,numberOf2s:likes2.data.likes.length};
}

async function createVotingReplies(postUri, postCid) {

    const vote1 = await agent.post({
        text: "Vote 1",
        reply: {
            root: {
                uri: postUri,
                cid: postCid
            },
            parent: {
                uri: postUri,
                cid: postCid
            }
        }
    });

    const vote2 = await agent.post({
        text: "Vote 2",
        reply: {
            root: {
                uri: postUri,
                cid: postCid
            },
            parent: {
                uri: vote1.uri, 
                cid: vote1.cid
            }
        }
    });

    return {
        vote1Uri: vote1.uri,
        vote2Uri: vote2.uri
    };
}


async function createPost(image1Path,image2Path,theme) {


    const fileB1 = await readFile(image1Path);
    const fileB2 = await readFile(image2Path);

    /* blob 1 */
    const uploadResult1 = await agent.uploadBlob(fileB1, {
        encoding: 'image/png',
    });

    const blobRef1 = uploadResult1.data.blob;

    /* blob 2 */
    const uploadResult2 = await agent.uploadBlob(fileB2, {
        encoding: 'image/png',
    });

    const blobRef2 = uploadResult2.data.blob;

    const response = await agent.post({
        text: `Theme: ${theme}
        \nWhich image is better? Like the reply 1 or 2 to vote!
        \nWant to draw go to pixelboard.cloud`,

        embed: {
            $type: 'app.bsky.embed.images',
            images: [
                {
                    /* image 1 */
                    alt: 'image1',
                    image: blobRef1,
                },
                {
                    /* image 2 */
                    alt: 'image2',
                    image: blobRef2,
                },
            ],
        },
    });



    console.log('URI:', response.uri);
    return{uri: response.uri,cid:response.cid};
}

async function main() {
    await login();

    const post = await createPost(
        './Kirby.png',
        './Tree.png',
        'Favorite Artwork'
    );

    const votingReplies = await createVotingReplies(post.uri,post.cid);
    console.log(votingReplies.vote1Uri,votingReplies.vote2Uri);
    //const userVotes = await getUserVotes(votingReplies.vote1Uri,votingReplies.vote2Uri);
    const userVotes = await getUserVotes('at://did:plc:nxbmlcipyieksnpxiatmyhx6/app.bsky.feed.post/3n443x5bkca2c','at://did:plc:nxbmlcipyieksnpxiatmyhx6/app.bsky.feed.post/3n443x5d4gg26');
    console.log(userVotes);
}


main()

