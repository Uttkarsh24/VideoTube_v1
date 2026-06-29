import { Context } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { User } from "../models/user.model";
import { uploadOnS3 } from "../utils/s3";
import { deleteS3File } from "../helpers/deleteFromS3.helper";
import { ApiResponse } from "../utils/ApiResponse";
import { ApiError } from "../utils/apiError";
import { CustomEnv } from "../types/hono.types";
import { google } from "../config/google";
import { generateCodeVerifier, generateState } from "arctic";

const generateAccessAndRefreshToken = async (userId: mongoose.Types.ObjectId | string) => {
    try {
        const user = await User.findById(userId);
        if (!user) {
            throw new ApiError(404, "User not found");
        }
        const accessToken = user.generateAccessToken();
        const refreshToken = user.generateRefreshToken();

        user.refreshToken = refreshToken;
        await user.save({ validateBeforeSave: false });

        return { accessToken, refreshToken };
    } catch (error) {
        throw new ApiError(500, "Something went wrong while generating refresh and access token.");
    }
};

const googleAuth = async (c: Context) => {
    const state = generateState();
    const codeVerifier = generateCodeVerifier();

    const url = google.createAuthorizationURL(state, codeVerifier, [
        "openid",
        "profile",
        "email"
    ]);

    setCookie(c, "google_oauth", JSON.stringify({ state, codeVerifier }), {
        httpOnly: true,
        path: "/",
        maxAge: 600,
        sameSite: "Lax",
        secure: false      // ← false for localhost
    });

    return c.redirect(url.toString());
}

const googleCallBack = async (c: Context) => {
    try {
        const { code, state } = c.req.query() as { code: string; state: string };

        const oauthCookie = getCookie(c, "google_oauth");

        if (!oauthCookie) {
            return c.json({ success: false, message: "Missing oauth cookie" }, 400);
        }

        const { state: storedState, codeVerifier } = JSON.parse(oauthCookie);

        if (!state || !storedState || state !== storedState || !codeVerifier) {
            return c.json({ success: false, message: "Invalid state" }, 400);
        }

        const tokens = await google.validateAuthorizationCode(code, codeVerifier);
        const accessToken = tokens.accessToken();

        const googleUserRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
            headers: { Authorization: `Bearer ${accessToken}` }
        });
        const googleUser = await googleUserRes.json() as {
            sub: string;
            email: string;
            name: string;
            picture: string;
        };

        let user = await User.findOne({ googleId: googleUser.sub });

        if (!user) {
            const existingUser = await User.findOne({ email: googleUser.email });

            if (existingUser) {
                existingUser.googleId = googleUser.sub;
                await existingUser.save();
                user = existingUser;
            } else {
                user = await User.create({
                    googleId: googleUser.sub,
                    email: googleUser.email,
                    username: googleUser.name.replace(/\s+/g, "_").toLowerCase(),
                    avatar: googleUser.picture,
                    isVerified: true
                });
            }
        }

        const { accessToken: jwtAccessToken, refreshToken } =
            await generateAccessAndRefreshToken(user._id);

        setCookie(c, "accessToken", jwtAccessToken, { httpOnly: true, path: "/", maxAge: 86400 });
        setCookie(c, "refreshToken", refreshToken, { httpOnly: true, path: "/", maxAge: 604800 });

        return c.json({
            success: true,
            accessToken: jwtAccessToken,
            refreshToken,
            user: {
                _id: user._id,
                email: user.email,
                username: user.username,
                avatar: user.avatar
            }
        });

    } catch (err: any) {
        console.error("Google auth error:", err);
        return c.json({ success: false, message: "Google authentication failed" }, 500);
    }
};

const registerUser = async (c: Context<CustomEnv>) => {
    const body = await c.req.parseBody();
    const { fullName, email, username, password } = body;

    if (
        [fullName, email, username, password].some((field) =>
            typeof field !== "string" || field.trim() === ""
        )
    ) {
        throw new ApiError(400, "All fields are required");
    }

    const existedUser = await User.findOne({
        $or: [{ username: (username as string).toLowerCase() }, { email }]
    });

    if (existedUser) {
        throw new ApiError(409, "User already exists");
    }

    const avatarFile = body.avatar;
    const coverImageFile = body.coverImage;

    if (!avatarFile || !(avatarFile instanceof File)) {
        throw new ApiError(400, "Avatar file is required");
    }

    const avatar = await uploadOnS3(avatarFile, "avatars");
    const coverimage = await uploadOnS3(coverImageFile, "cover-images");

    if (!avatar) {
        throw new ApiError(400, "Avatar file upload failed");
    }

    const user = await User.create({
        fullName,
        avatar: avatar.url,
        coverImage: coverimage?.url || "",
        email,
        password,
        username: (username as string).toLowerCase()
    });

    const createdUser = await User.findById(user._id).select(
        "-password -refreshToken"
    );

    if (!createdUser) {
        throw new ApiError(500, "Internal Server error");
    }

    return c.json(
        new ApiResponse(201, createdUser, "User creation success"),
        201
    );
};

const loginUser = async (c: Context<CustomEnv>) => {
    const { email, username, password } = await c.req.json();

    if (!username && !email) {
        throw new ApiError(400, "username or email is required");
    }

    const user = await User.findOne({
        $or: [{ username }, { email }]
    });

    if (!user) {
        throw new ApiError(404, "User does not exist");
    }

    const isPasswordValid = await user.isPasswordCorrect(password);

    if (!isPasswordValid) {
        throw new ApiError(401, "Invalid user credentials");
    }

    const { accessToken, refreshToken } = await generateAccessAndRefreshToken(user._id);

    const loggedInUser = await User.findById(user._id).select("-password -refreshToken");

    setCookie(c, "accessToken", accessToken, {
        httpOnly: true,
        secure: true,
        path: "/"
    });
    setCookie(c, "refreshToken", refreshToken, {
        httpOnly: true,
        secure: true,
        path: "/"
    });

    return c.json(
        new ApiResponse(
            200,
            {
                user: loggedInUser, accessToken, refreshToken
            },
            "User logged In Successfully"
        ),
        200
    );
};

const logoutUser = async (c: Context<CustomEnv>) => {
    const user = c.get("user");
    if (!user) {
        throw new ApiError(401, "User not authenticated");
    }

    await User.findByIdAndUpdate(
        user._id,
        {
            $unset: {
                refreshToken: 1
            }
        },
        {
            new: true
        }
    );

    deleteCookie(c, "accessToken", { path: "/" });
    deleteCookie(c, "refreshToken", { path: "/" });

    return c.json(new ApiResponse(200, {}, "User Logged Out"), 200);
};

const changePassword = async (c: Context<CustomEnv>) => {
    const { oldPassword, newPassword, confirmPassword } = await c.req.json();

    if (!oldPassword || !newPassword || !confirmPassword) {
        throw new ApiError(400, "All fields are required!");
    }

    if (!(newPassword === confirmPassword)) {
        throw new ApiError(400, "New Password and Confirm Password does not match");
    }

    const userObj = c.get("user");
    if (!userObj) {
        throw new ApiError(401, "User not authenticated");
    }

    const user = await User.findById(userObj._id);

    if (!user) {
        throw new ApiError(404, "User does not exist");
    }

    const isPasswordValid = await user.isPasswordCorrect(oldPassword);

    if (!isPasswordValid) {
        throw new ApiError(401, "Invalid old password");
    }

    try {
        user.password = newPassword;
        await user.save();

        return c.json(
            new ApiResponse(200, {}, "Password changed successfully"),
            200
        );
    } catch (error: any) {
        throw new ApiError(500, error?.message || "Internal server error");
    }
};

const getCurrentUser = async (c: Context<CustomEnv>) => {
    const user = c.get("user");
    return c.json(
        new ApiResponse(200, user, "User Details fetched successfully"),
        200
    );
};

const updateAccountDetails = async (c: Context<CustomEnv>) => {
    const { fullName, email } = await c.req.json();

    if (!fullName || !email) {
        throw new ApiError(400, "All fields are Required");
    }

    const userObj = c.get("user");
    if (!userObj) {
        throw new ApiError(401, "User not authenticated");
    }

    const user = await User.findByIdAndUpdate(
        userObj._id,
        {
            $set: {
                email,
                fullName
            }
        },
        { new: true }
    ).select("-password");

    return c.json(new ApiResponse(200, user, "Account Details Updated Successfully!"), 200);
};

const refreshAccessToken = async (c: Context<CustomEnv>) => {
    let incomingRefreshToken = getCookie(c, "refreshToken");

    if (!incomingRefreshToken) {
        try {
            const body = await c.req.json();
            incomingRefreshToken = body.refreshToken;
        } catch (_) { }
    }

    if (!incomingRefreshToken) {
        throw new ApiError(401, "Unauthorized Access");
    }

    try {
        if (!process.env.REFRESH_TOKEN_SECRET) {
            throw new Error("REFRESH_TOKEN_SECRET is not defined");
        }
        const decodedToken = jwt.verify(
            incomingRefreshToken,
            process.env.REFRESH_TOKEN_SECRET
        ) as jwt.JwtPayload;

        const user = await User.findById(decodedToken?._id);

        if (!user) {
            throw new ApiError(401, "Invalid refresh token");
        }

        if (incomingRefreshToken !== user?.refreshToken) {
            throw new ApiError(401, "Refresh token is expired or used");
        }

        const { accessToken, refreshToken: newRefreshToken } = await generateAccessAndRefreshToken(user._id);

        setCookie(c, "accessToken", accessToken, {
            httpOnly: true,
            secure: true,
            path: "/"
        });
        setCookie(c, "refreshToken", newRefreshToken, {
            httpOnly: true,
            secure: true,
            path: "/"
        });

        return c.json(
            new ApiResponse(
                200,
                { accessToken, refreshToken: newRefreshToken },
                "Access token refreshed"
            ),
            200
        );
    } catch (error: any) {
        throw new ApiError(401, error?.message || "Invalid refresh token");
    }
};

const updateUserAvatar = async (c: Context<CustomEnv>) => {
    const body = await c.req.parseBody();
    const avatarFile = body.avatar;

    if (!avatarFile || !(avatarFile instanceof File)) {
        throw new ApiError(400, "Avatar File Missing");
    }

    const userObj = c.get("user");
    if (!userObj) {
        throw new ApiError(401, "User not authenticated");
    }

    const user = await User.findById(userObj._id);
    if (!user) {
        throw new ApiError(404, "User not found");
    }

    const oldAvatarUrl = user.avatar;

    const avatar = await uploadOnS3(avatarFile, "avatars");

    if (!avatar || !avatar.url) {
        throw new ApiError(400, "Error while uploading to S3");
    }

    user.avatar = avatar.url;
    const updatedUser = await user.save({ validateBeforeSave: false });

    if (oldAvatarUrl) {
        try {
            await deleteS3File(oldAvatarUrl);
        } catch (error) {
            console.error("Error deleting old avatar from S3", error);
        }
    }

    const userResponse = await User.findById(updatedUser._id).select("-password");

    return c.json(
        new ApiResponse(200, userResponse, "Avatar Updated Successfully!"),
        200
    );
};

const updateUserCoverImage = async (c: Context<CustomEnv>) => {
    const body = await c.req.parseBody();
    const coverImageFile = body.coverImage;

    if (!coverImageFile || !(coverImageFile instanceof File)) {
        throw new ApiError(400, "Cover Image File Missing");
    }

    const userObj = c.get("user");
    if (!userObj) {
        throw new ApiError(401, "User not authenticated");
    }

    const user = await User.findById(userObj._id);
    if (!user) {
        throw new ApiError(404, "User not found");
    }

    const oldCoverImageUrl = user.coverImage;

    const coverImage = await uploadOnS3(coverImageFile, "cover-images");

    if (!coverImage || !coverImage.url) {
        throw new ApiError(400, "Error while uploading to S3");
    }

    user.coverImage = coverImage.url;
    const updatedUser = await user.save({ validateBeforeSave: false });

    if (oldCoverImageUrl) {
        try {
            await deleteS3File(oldCoverImageUrl);
        } catch (error) {
            console.error("Error deleting old cover image from S3", error);
        }
    }

    const userResponse = await User.findById(updatedUser._id).select("-password");

    return c.json(
        new ApiResponse(200, userResponse, "Cover Image updated Successfully!"),
        200
    );
};

const getUserChannelProfile = async (c: Context<CustomEnv>) => {
    const username = c.req.param("username");

    if (!username?.trim()) {
        throw new ApiError(400, "Username is required");
    }

    const userObj = c.get("user");

    const channel = await User.aggregate([
        {
            $match: {
                username: username?.toLowerCase()
            }
        },
        {
            $lookup: {
                from: "subscriptions",
                localField: "_id",
                foreignField: "channel",
                as: "subscribers"
            }
        },
        {
            $lookup: {
                from: "subscriptions",
                localField: "_id",
                foreignField: "subscriber",
                as: "subscribedTo"
            }
        },
        {
            $addFields: {
                subscriberCount: {
                    $size: "$subscribers"
                },
                channelsSubscribedToCount: {
                    $size: "$subscribedTo"
                },
                isSubscribedTo: {
                    $cond: {
                        if: { $in: [userObj?._id, "$subscribers.subscriber"] },
                        then: true,
                        else: false
                    }
                }
            }
        },
        {
            $project: {
                fullName: 1,
                username: 1,
                subscriberCount: 1,
                channelsSubscribedToCount: 1,
                isSubscribedTo: 1,
                avatar: 1,
                coverImage: 1,
                email: 1,
            }
        }
    ]);

    if (!channel?.length) {
        throw new ApiError(404, "Channel Not Found!");
    }

    return c.json(
        new ApiResponse(200, channel[0], "Channel Fetched Successfully!"),
        200
    );
};

const getUserWatchHistory = async (c: Context<CustomEnv>) => {
    const userObj = c.get("user");
    if (!userObj) {
        throw new ApiError(401, "User not authenticated");
    }

    const user = await User.aggregate([
        {
            $match: {
                _id: new mongoose.Types.ObjectId(userObj._id as any)
            }
        },
        {
            $lookup: {
                from: "videos",
                localField: "watchHistory",
                foreignField: "_id",
                as: "watchHistory",
                pipeline: [
                    {
                        $lookup: {
                            from: "users",
                            localField: "owner",
                            foreignField: "_id",
                            as: "owner",
                            pipeline: [
                                {
                                    $project: {
                                        username: 1,
                                        fullName: 1,
                                        avatar: 1
                                    }
                                }
                            ]
                        }
                    },
                    {
                        $addFields: {
                            owner: {
                                $first: "$owner"
                            }
                        }
                    }
                ]
            }
        }
    ]);

    if (!user || user.length === 0) {
        throw new ApiError(404, "User not found");
    }

    return c.json(
        new ApiResponse(200, user[0].watchHistory, "User watch history Fetched Successfully!"),
        200
    );
};

export {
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
};
