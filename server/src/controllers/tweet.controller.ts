import { Context } from "hono";
import { isValidObjectId } from "mongoose";
import { Tweet } from "../models/tweet.model";
import { User } from "../models/user.model";
import { ApiResponse } from "../utils/ApiResponse";
import { ApiError } from "../utils/apiError";
import { CustomEnv } from "../types/hono.types";

const createTweet = async (c: Context<CustomEnv>) => {
    const { content } = await c.req.json();

    if (!content) {
        throw new ApiError(400, "Content is required");
    }

    const user = c.get("user");
    if (!user) {
        throw new ApiError(401, "User not authenticated");
    }

    const tweet = await Tweet.create({
        owner: user._id,
        content
    });

    return c.json(new ApiResponse(201, tweet, "Tweet created successfully"), 201);
};

const getUserTweets = async (c: Context<CustomEnv>) => {
    const userId = c.req.param("userId");

    if (!isValidObjectId(userId)) {
        throw new ApiError(400, "Invalid user id");
    }

    const user = await User.findById(userId);

    if (!user) {
        throw new ApiError(404, "User not found");
    }

    const tweets = await Tweet.find({ owner: userId });

    return c.json(new ApiResponse(200, tweets, "User tweets retrieved successfully"), 200);
};

const updateTweet = async (c: Context<CustomEnv>) => {
    const tweetId = c.req.param("tweetId");

    if (!isValidObjectId(tweetId)) {
        throw new ApiError(400, "Invalid tweet id");
    }

    const tweet = await Tweet.findById(tweetId);

    if (!tweet) {
        throw new ApiError(404, "Tweet not found");
    }

    const user = c.get("user");
    if (!user) {
        throw new ApiError(401, "User not authenticated");
    }

    if (tweet.owner.toString() !== user._id.toString()) {
        throw new ApiError(403, "You are not authorized to update this tweet");
    }

    const { content } = await c.req.json();

    if (!content) {
        throw new ApiError(400, "Content is required");
    }

    tweet.content = content;
    await tweet.save();

    return c.json(new ApiResponse(200, tweet, "Tweet updated successfully"), 200);
};

const deleteTweet = async (c: Context<CustomEnv>) => {
    const tweetId = c.req.param("tweetId");

    if (!isValidObjectId(tweetId)) {
        throw new ApiError(400, "Invalid tweet id");
    }

    const tweet = await Tweet.findById(tweetId);

    if (!tweet) {
        throw new ApiError(404, "Tweet not found");
    }

    const user = c.get("user");
    if (!user) {
        throw new ApiError(401, "User not authenticated");
    }

    if (tweet.owner.toString() !== user._id.toString()) {
        throw new ApiError(403, "You are not authorized to delete this tweet");
    }

    await Tweet.deleteOne({ _id: tweetId });

    return c.json(new ApiResponse(200, null, "Tweet deleted successfully"), 200);
};

export {
    createTweet,
    getUserTweets,
    updateTweet,
    deleteTweet
};
