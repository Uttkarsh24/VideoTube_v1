import { Hono } from "hono";
import { cors } from "hono/cors";
import { serveStatic } from "hono/bun";
import { ApiError } from "./utils/apiError";
import { CustomEnv } from "./types/hono.types";

// routes import 
import userRouter from "./routes/user.routes";
import videoRouter from "./routes/video.routes";
import healthCheckRouter from "./routes/healthcheck.routes";
import tweetRouter from "./routes/tweet.routes";
import playlistRouter from "./routes/playlist.routes";
import subscriptionRouter from "./routes/subscription.routes";

const app = new Hono<CustomEnv>();

app.use(
    "*",
    cors({
        origin: process.env.CORS_ORIGIN || "*",
        credentials: true
    })
);

app.use("/public/*", serveStatic({ root: "." }));

// routes declaration
app.route("/api/v1/healthcheck", healthCheckRouter);
app.route("/api/v1/users", userRouter);
app.route("/api/v1/videos", videoRouter);
app.route("/api/v1/tweets", tweetRouter);
app.route("/api/v1/playlists", playlistRouter);
app.route("/api/v1/subscriptions", subscriptionRouter);

// Global Error Handler
app.onError((err, c) => {
    if (err instanceof ApiError) {
        return c.json({
            statusCode: err.statusCode,
            data: err.data,
            message: err.message,
            success: err.success,
            errors: err.errors
        }, err.statusCode as any);
    }
    
    console.error("Global Error Caught:", err);
    return c.json({
        statusCode: 500,
        message: err.message || "Internal Server Error",
        success: false
    }, 500);
});

export { app };
