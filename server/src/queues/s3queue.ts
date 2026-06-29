import { Queue } from "bullmq";
import { redisConnection } from "../config/index";

export interface S3UploadJob {
    fileBuffer: string;
    mimeType: string;
    s3Key: string;
    bucket: string;
}

export const s3UploadQueue = new Queue<S3UploadJob>("s3-uploads",{
    connection : redisConnection,
    defaultJobOptions : {
        attempts: 3,
        backoff: {type:"exponential",delay:2000},
        removeOnComplete:100,
        removeOnFail:50
    }
});

