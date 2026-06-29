import { Worker,Job } from "bullmq";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { redisConnection } from "../config/index";
import { S3UploadJob } from "../queues/s3queue";
import { s3Client } from "../utils/s3";

export const s3Worker = new Worker<S3UploadJob>(
    "s3-uploads",
    async (job: Job<S3UploadJob>) => {
        const { fileBuffer, mimeType, s3Key, bucket } = job.data;

        await s3Client.send(
            new PutObjectCommand({
                Bucket: bucket,
                Key: s3Key,
                Body: Buffer.from(fileBuffer, "base64"),
                ContentType: mimeType
            })
        );

        return { s3Key };
    },
    { connection: redisConnection, concurrency: 5 }
);

s3Worker.on("ready", () => {
    console.log("Redis connected — S3 worker ready");
});

s3Worker.on("error", (err) => {
    console.error("Redis connection error:", err.message);
});

s3Worker.on("completed", (job) => {
    console.log(`Uploaded: ${job.returnvalue.s3Key}`);
});

s3Worker.on("failed", (job, err) => {
    console.error(`Upload failed [${job?.id}]: ${err.message}`);
});