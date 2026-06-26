import dotenv from "dotenv";
dotenv.config();

import connectDB from "./db/index";
import { app } from "./app";
import "./worker/s3Worker";
import { s3UploadQueue } from "./queues/s3queue";

const checkRedis = async () => {
    try {
        await s3UploadQueue.getJobCounts();
        console.log("Redis connected — BullMQ queue ready");
    } catch (err: any) {
        console.error("Redis connection failed:", err.message);
    }
};

declare const Bun: any;

connectDB()
.then(async () => {
    const port = parseInt(process.env.PORT || "8000", 10);
    
    await checkRedis();

    Bun.serve({
        port,
        fetch: app.fetch
    });

    console.log(`Server is running at PORT ${port}`);
})
.catch((err) => {
    console.log("MongoDB connection Failed!!!", err);  
});