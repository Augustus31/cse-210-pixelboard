import 'dotenv/config';
import { AtpAgent } from '@atproto/api';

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
    const response = await agent.post({
        text: 'Hello Bluesky! This is my first automated post.',
    });

    console.log('Post created!');
    console.log('URI:', response.uri);
    console.log('CID:', response.cid);
}


getThread().catch(console.error);
createPost().catch(console.error);