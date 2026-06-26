import dotenv from "dotenv";
import connectDB from "./db/index";
import { app } from "./app";

dotenv.config();

// Provide a minimal declaration for Bun to satisfy TypeScript when building
declare const Bun: any;

connectDB()
.then(() => {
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
