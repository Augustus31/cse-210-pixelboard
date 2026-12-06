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

async function getThread(threadUri) {

    // Retrieve thread
    const response = await agent.getPostThread({
        uri: threadUri,
        depth: 1,
        parentHeight: 0,
    });

    const thread = response.data.thread;
    return thread;
}

function getUserVotes(thread){
    const userVotes = new Map();

    for (const reply of thread.replies ?? []) {
        const dateString = reply.post.record.createdAt;
        const newEpochMilliseconds = Date.parse(dateString);
        const vote = reply.post.record.text.trim();
        const handle = reply.post.author.handle;
        
        //Skip invalid votes
        if(vote !== '1' && vote!=='2'){
            continue;
        }
        
        if(!userVotes.has(handle)){
            userVotes.set(handle,{
                    vote: vote,
                    time:newEpochMilliseconds
            });
        }
        else{
            const prevReplyMilli = userVotes.get(handle).time;
            if(prevReplyMilli < newEpochMilliseconds){
                userVotes.set(handle,{
                    vote: vote,
                    time: newEpochMilliseconds
                });
            }
        }        
    }
    console.log(userVotes);
    return userVotes;
}


async function getFinalVotes(userVotes){
    let numberOf1s = 0;
    let numberOf2s = 0;
    for(const [key, value] of userVotes){
        if(value.vote === '1'){
            numberOf1s+=1;
        }
        else{
            numberOf2s+=1;
        }
    }
    return {numberOf1s,numberOf2s};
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
        text: `Theme: ${theme}\n\nWhich image is better? Comment 1 or 2 to vote!`,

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



    console.log('URI:', response.uri);}

async function main() {
    await login();

    const post = await createPost(
        './Kirby.png',
        './Tree.png',
        'Favorite Artwork'
    );

    const thread = await getThread('at://did:plc:2inkrdcp4mbla5ceh37t33zo/app.bsky.feed.post/3n3qkq2gu2m2z');
    const userVotes = getUserVotes(thread);
    console.log(getFinalVotes(userVotes));
}


main()

