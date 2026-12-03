import 'dotenv/config';
import { AtpAgent } from '@atproto/api';
import { readFile } from 'fs/promises';

async function getThread() {
    const agent = new AtpAgent({
        service: 'https://bsky.social',
    });

    // Authenticate
    await agent.login({
        identifier: process.env.BSKY_HANDLE,
        password: process.env.BSKY_APP_PASSWORD,
    });

    // Retrieve thread
    const response = await agent.getPostThread({
        uri: 'at://did:plc:2inkrdcp4mbla5ceh37t33zo/app.bsky.feed.post/3n3qkq2gu2m2z',
        depth: 1,
        parentHeight: 0,
    });

    const thread = response.data.thread;

    console.log('Original post:', thread.post.record.text);

    console.log('\nReplies:');

    for (const reply of thread.replies ?? []) {
        console.log(reply.post.record.text);
    }

    return thread;
}




async function createPost() {
    const agent = new AtpAgent({
        service: 'https://bsky.social',
    });

    // Login
    await agent.login({
        identifier: process.env.BSKY_HANDLE,
        password: process.env.BSKY_APP_PASSWORD,
    });

    // Create post
    /*
    const response = await agent.post({
        text: 'Hello Bluesky! This is my first automated post.',
    });
    */

    const fileB1 = await readFile("./Kirby.png"); // image to post
    const fileB2 = await readFile("./Tree.png"); // image to post

    /* blob 1 */
    const uploadResult1 = await agent.uploadBlob(fileB1, {
        encoding: 'image/png', // or 'video/mp4', etc.
    });

    const blobRef1 = uploadResult1.data.blob;

    /* blob 2 */
    const uploadResult2 = await agent.uploadBlob(fileB2, {
        encoding: 'image/png', // or 'video/mp4', etc.
    });

    const blobRef2 = uploadResult2.data.blob;

    const response = await agent.post({
        text: 'Which image is better? comment 1 for Kirby, comment 2 for Tree',

        embed: {
            $type: 'app.bsky.embed.images',
            images: [
                {
                    /* image 1 */
                    alt: 'Kirby Drawing', // Required alt text
                    image: blobRef1,
                },
                {
                    /* image 2 */
                    alt: 'Tree Drawing', // Required alt text
                    image: blobRef2,
                },
            ],
        },
    });



    console.log('Post created!');
    console.log('URI:', response.uri);
    console.log('CID:', response.cid);
}


getThread().catch(console.error);
createPost().catch(console.error);

