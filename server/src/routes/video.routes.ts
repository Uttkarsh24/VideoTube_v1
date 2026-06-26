import { Hono } from "hono";
import {
    getAllVideos,
    publishAVideo,
    getVideoById,
    updateVideo,
    deleteVideo,
    togglePublishStatus
} from "../controllers/video.controller";
import { verifyJWT } from "../middlewares/auth.middleware";
import { CustomEnv } from "../types/hono.types";

const router = new Hono<CustomEnv>();

router.use(verifyJWT);

router.get("/", getAllVideos);
router.post("/", publishAVideo);
router.get("/:videoId", getVideoById);
router.delete("/:videoId", deleteVideo);
router.patch("/:videoId", updateVideo);
router.patch("/toggle/publish/:videoId", togglePublishStatus);

export default router;
