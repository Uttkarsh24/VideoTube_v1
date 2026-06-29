import { Hono } from "hono";
import { 
    registerUser, 
    loginUser,
    logoutUser,
    refreshAccessToken,
    changePassword,
    getCurrentUser,
    updateAccountDetails,
    updateUserAvatar,
    updateUserCoverImage,
    getUserChannelProfile,
    getUserWatchHistory,
    googleAuth,
    googleCallBack
} from "../controllers/user.controller";
import { verifyJWT } from "../middlewares/auth.middleware";
import { CustomEnv } from "../types/hono.types";

const router = new Hono<CustomEnv>();

router.post("/register", registerUser);
router.post("/login", loginUser);
router.get("/google",googleAuth);
router.get("/google/callback",googleCallBack);

// secured routes
router.post("/logout", verifyJWT, logoutUser);
router.post("/refresh-token", refreshAccessToken);
router.post("/change-password", verifyJWT, changePassword);
router.get("/current-user", verifyJWT, getCurrentUser);
router.patch("/update-account", verifyJWT, updateAccountDetails);
router.patch("/avatar", verifyJWT, updateUserAvatar);
router.patch("/cover-image", verifyJWT, updateUserCoverImage);
router.get("/c/:username", verifyJWT, getUserChannelProfile);
router.get("/watch-history", verifyJWT, getUserWatchHistory);

export default router;
