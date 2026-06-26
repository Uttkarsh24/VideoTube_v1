import { Context } from "hono";
import mongoose, { isValidObjectId } from "mongoose";
import { Video } from "../models/video.model";
import { ApiResponse } from "../utils/ApiResponse";
import { ApiError } from "../utils/apiError";
import { uploadOnS3 } from "../utils/s3";
import { deleteS3File } from "../helpers/deleteFromS3.helper";
import { CustomEnv } from "../types/hono.types";

const getAllVideos = async (c: Context<CustomEnv>) => {
    const queryParams = c.req.query();
    const page = queryParams.page || "1";
    const limit = queryParams.limit || "10";
    const query = queryParams.query;
    const sortBy = queryParams.sortBy;
    const sortType = queryParams.sortType;
    const userId = queryParams.userId;

    const pipeline: any[] = [];

    if (userId) {
        if (!isValidObjectId(userId)) {
            throw new ApiError(400, "Invalid user id");
        }
        pipeline.push({
            $match: {
                owner: new mongoose.Types.ObjectId(userId as string)
            }
        });
    }

    if (query) {
        pipeline.push({
            $match: {
                $or: [
                    { title: { $regex: query as string, $options: "i" } },
                    { description: { $regex: query as string, $options: "i" } }
                ]
            }
        });
    }

    pipeline.push({
        $match: {
            isPublished: true
        }
    });

    const sortField = sortBy ? (sortBy as string) : "createdAt";
    const sortOrder = sortType === "asc" ? 1 : -1;
    pipeline.push({
        $sort: {
            [sortField]: sortOrder
        }
    });

    pipeline.push({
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
    });

    pipeline.push({
        $unwind: {
            path: "$owner",
            preserveNullAndEmptyArrays: true
        }
    });

    const aggregateQuery = Video.aggregate(pipeline);
    
    const options = {
        page: parseInt(page as string, 10),
        limit: parseInt(limit as string, 10)
    };

    try {
        const result = await Video.aggregatePaginate(aggregateQuery, options);
        return c.json(new ApiResponse(200, result, "Videos retrieved successfully"), 200);
    } catch (error: any) {
        throw new ApiError(500, error?.message || "Error fetching videos");
    }
};

const publishAVideo = async (c: Context<CustomEnv>) => {
    const body = await c.req.parseBody();
    const { title, description } = body;

    const videoFile = body.videoFile;
    const thumbnail = body.thumbnail;

    if (!videoFile || !(videoFile instanceof File) || !thumbnail || !(thumbnail instanceof File)) {
        throw new ApiError(400, "Please upload video and thumbnail files");
    }

    if (
        typeof title !== "string" || title.trim() === "" ||
        typeof description !== "string" || description.trim() === ""
    ) {
        throw new ApiError(400, "Please provide title and description");
    }

    const user = c.get("user");
    if (!user) {
        throw new ApiError(401, "User not authenticated");
    }

    const videoFileUrl = await uploadOnS3(videoFile, "videos");
    const thumbnailUrl = await uploadOnS3(thumbnail, "thumbnails");

    if (!videoFileUrl || !thumbnailUrl) {
        throw new ApiError(500, "Error uploading video or thumbnail");
    }

    try {
        const video = await Video.create({
            videoFile: videoFileUrl.url,
            thumbnail: thumbnailUrl.url,
            title,
            description,
            duration: videoFileUrl.duration || 0,
            owner: user._id,
        });
    
        return c.json(new ApiResponse(201, video, "Video published successfully"), 201);
    } catch (error) {
        throw new ApiError(500, "Error publishing video");
    }
};

const getVideoById = async (c: Context<CustomEnv>) => {
    const videoId = c.req.param("videoId");

    if (!isValidObjectId(videoId)) {
        throw new ApiError(400, "Invalid video id");
    }

    const video = await Video.findById(videoId).populate("owner", "username fullName avatar");

    if (!video) {
        throw new ApiError(404, "Video not found");
    }

    return c.json(new ApiResponse(200, video, "Video retrieved successfully"), 200);
};

const updateVideo = async (c: Context<CustomEnv>) => {
    const videoId = c.req.param("videoId");
    const body = await c.req.parseBody();
    const { title, description } = body;

    if (
        typeof title !== "string" || title.trim() === "" ||
        typeof description !== "string" || description.trim() === ""
    ) {
        throw new ApiError(400, "Please provide title and description");
    }
    
    if (!isValidObjectId(videoId)) {
        throw new ApiError(400, "Invalid video id");
    }

    const thumbnail = body.thumbnail;
    if (!thumbnail || !(thumbnail instanceof File)) {
        throw new ApiError(400, "Please upload a thumbnail");
    }

    const user = c.get("user");
    if (!user) {
        throw new ApiError(401, "User not authenticated");
    }

    const video = await Video.findById(videoId);
    if (!video) {
        throw new ApiError(404, "Video not found");
    }

    if (video.owner.toString() !== user._id.toString()) {
        throw new ApiError(403, "You are not authorized to update this video");
    }

    const oldThumbnailUrl = video.thumbnail;
    const thumbnailUrl = await uploadOnS3(thumbnail, "thumbnails");

    if (!thumbnailUrl) {
        throw new ApiError(500, "Error uploading thumbnail");
    }

    try {
        video.title = title;
        video.description = description;
        video.thumbnail = thumbnailUrl.url;
        await video.save();

        if (oldThumbnailUrl) {
            try {
                await deleteS3File(oldThumbnailUrl);
            } catch (error) {
                console.error("Error deleting old thumbnail from S3", error);
            }
        }

        return c.json(new ApiResponse(200, video, "Video updated successfully"), 200);
    } catch (error) {
        throw new ApiError(500, "Error updating video");
    }
};

const deleteVideo = async (c: Context<CustomEnv>) => {
    const videoId = c.req.param("videoId");

    if (!isValidObjectId(videoId)) {
        throw new ApiError(400, "Invalid video id");
    }

    const video = await Video.findById(videoId);

    if (!video) {
        throw new ApiError(404, "Video not found");
    }

    const user = c.get("user");
    if (!user) {
        throw new ApiError(401, "User not authenticated");
    }

    if (video.owner.toString() !== user._id.toString()) {
        throw new ApiError(403, "You are not authorized to delete this video");
    }

    const videoUrl = video.videoFile;
    const thumbnailUrl = video.thumbnail;

    try {
        await Video.findByIdAndDelete(videoId);

        if (videoUrl) {
            await deleteS3File(videoUrl);
        }
        if (thumbnailUrl) {
            await deleteS3File(thumbnailUrl);
        }

        return c.json(new ApiResponse(200, null, "Video deleted successfully"), 200);
    } catch (error: any) {
        throw new ApiError(500, error?.message || "Error deleting video");
    }
};

const togglePublishStatus = async (c: Context<CustomEnv>) => {
    const videoId = c.req.param("videoId");

    if (!isValidObjectId(videoId)) {
        throw new ApiError(400, "Invalid video id");
    }

    const video = await Video.findById(videoId);

    if (!video) {
        throw new ApiError(404, "Video not found");
    }

    const user = c.get("user");
    if (!user) {
        throw new ApiError(401, "User not authenticated");
    }

    if (video.owner.toString() !== user._id.toString()) {
        throw new ApiError(403, "You are not authorized to update this video");
    }

    video.isPublished = !video.isPublished;
    await video.save();

    return c.json(new ApiResponse(200, video, "Video publish status updated successfully"), 200);
};

export {
    getAllVideos,
    publishAVideo,
    getVideoById,
    updateVideo,
    deleteVideo,
    togglePublishStatus
};
