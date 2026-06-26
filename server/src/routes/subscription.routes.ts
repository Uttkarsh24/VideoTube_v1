import { Hono } from "hono";
import {
    toggleSubscription,
    getUserChannelSubscribers,
    getSubscribedChannels
} from "../controllers/subscription.controller";
import { verifyJWT } from "../middlewares/auth.middleware";
import { CustomEnv } from "../types/hono.types";

const router = new Hono<CustomEnv>();

router.use(verifyJWT);

router.get("/c/:channelId", getUserChannelSubscribers);
router.post("/c/:channelId", toggleSubscription);
router.get("/u/:subscriberId", getSubscribedChannels);

export default router;
