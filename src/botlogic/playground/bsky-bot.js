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

    console.log('Original post:', thread.post.record.text);

    console.log('\nReplies:');

    for (const reply of thread.replies ?? []) {
        console.log(reply.post.record.text);
    }

    return thread;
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

    await getThread('at://did:plc:2inkrdcp4mbla5ceh37t33zo/app.bsky.feed.post/3n3qkq2gu2m2z');
}


main()

