import dotenv from "dotenv";
dotenv.config();

import connectDB from "./config/index";
import { app } from "./app";
import "./worker/s3Worker";

declare const Bun: any;

connectDB()
.then(async () => {
    const port = parseInt(process.env.PORT || "8000", 10);
    Bun.serve({
        port,
        fetch: app.fetch
    });

    console.log(`Server is running at PORT ${port}`);
})
.catch((err) => {
    console.log("MongoDB connection Failed!!!", err);  
});