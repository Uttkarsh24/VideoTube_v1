import { Hono } from "hono";
import {
    createTweet,
    getUserTweets,
    updateTweet,
    deleteTweet,
} from "../controllers/tweet.controller";
import { verifyJWT } from "../middlewares/auth.middleware";
import { CustomEnv } from "../types/hono.types";

const router = new Hono<CustomEnv>();

router.use(verifyJWT);

router.post("/", createTweet);
router.get("/user/:userId", getUserTweets);
router.patch("/:tweetId", updateTweet);
router.delete("/:tweetId", deleteTweet);

export default router;
