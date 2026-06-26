import { Context } from "hono";
import { isValidObjectId } from "mongoose";
import { User } from "../models/user.model";
import { Subscription } from "../models/subscription.model";
import { ApiResponse } from "../utils/ApiResponse";
import { ApiError } from "../utils/apiError";
import { CustomEnv } from "../types/hono.types";

const toggleSubscription = async (c: Context<CustomEnv>) => {
    const channelId = c.req.param("channelId");

    if (!isValidObjectId(channelId)) {
        throw new ApiError(400, "Invalid channel id");
    }

    const user = c.get("user");
    if (!user) {
        throw new ApiError(401, "User not authenticated");
    }

    const channel = await User.findById(channelId);
    if (!channel) {
        throw new ApiError(404, "Channel not found");
    }

    try {
        const subscriberId = user._id;
        
        const subscription = await Subscription.findOne({
            subscriber: subscriberId,
            channel: channelId
        });
        
        if (subscription) {
            await Subscription.deleteOne({ _id: subscription._id });
            return c.json(new ApiResponse(200, {}, "Unsubscribed successfully"), 200);
        }

        const updatedSubscription = await Subscription.create({
            subscriber: subscriberId,
            channel: channel._id
        });

        return c.json(new ApiResponse(200, updatedSubscription, "Subscribed successfully"), 200);

    } catch (error: any) {
        throw new ApiError(500, error?.message || "Internal server error");
    }
};

const getUserChannelSubscribers = async (c: Context<CustomEnv>) => {
    const channelId = c.req.param("channelId");
    
    if (!isValidObjectId(channelId)) {
        throw new ApiError(400, "Invalid channel id");
    }

    const channel = await User.findById(channelId);

    if (!channel) {
        throw new ApiError(404, "Channel not found");
    }

    try {
        const subscribers = await Subscription.find({
            channel: channel._id
        }).populate("subscriber");
    
        const subscriberList = subscribers.map(subscription => subscription.subscriber);
    
        return c.json(new ApiResponse(200, { subscribers: subscriberList }, "Subscribers fetched successfully"), 200);
    } catch (error: any) {
        throw new ApiError(500, error?.message || "Internal server error");
    }
};

const getSubscribedChannels = async (c: Context<CustomEnv>) => {
    const subscriberId = c.req.param("subscriberId");

    if (!isValidObjectId(subscriberId)) {
        throw new ApiError(400, "Invalid subscriber id");
    }

    const subscriber = await User.findById(subscriberId);

    if (!subscriber) {
        throw new ApiError(404, "Subscriber not found");
    }

    try {
        const subscriptions = await Subscription.find({
            subscriber: subscriber._id
        }).populate("channel");
    
        const channelList = subscriptions.map(subscription => subscription.channel);
    
        return c.json(new ApiResponse(200, { channels: channelList }, "Channels fetched successfully"), 200);
    } catch (error: any) {
        throw new ApiError(500, error?.message || "Internal server error");
    }
};

export {
    toggleSubscription,
    getUserChannelSubscribers,
    getSubscribedChannels
};
