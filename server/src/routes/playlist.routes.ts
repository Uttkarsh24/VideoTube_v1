import { Hono } from "hono";
import {
    addVideoToPlaylist,
    createPlaylist,
    deletePlaylist,
    getPlaylistById,
    getUserPlaylists,
    removeVideoFromPlaylist,
    updatePlaylist,
} from "../controllers/playlist.controller";
import { verifyJWT } from "../middlewares/auth.middleware";
import { CustomEnv } from "../types/hono.types";

const router = new Hono<CustomEnv>();

router.use(verifyJWT);

router.post("/", createPlaylist);
router.get("/:playlistId", getPlaylistById);
router.patch("/:playlistId", updatePlaylist);
router.delete("/:playlistId", deletePlaylist);
router.patch("/add/:videoId/:playlistId", addVideoToPlaylist);
router.patch("/remove/:videoId/:playlistId", removeVideoFromPlaylist);
router.get("/user/:userId", getUserPlaylists);

export default router;
