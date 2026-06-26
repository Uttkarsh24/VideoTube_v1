import { Context } from "hono";
import mongoose, { isValidObjectId } from "mongoose";
import { Playlist } from "../models/playlist.model";
import { ApiResponse } from "../utils/ApiResponse";
import { ApiError } from "../utils/apiError";
import { CustomEnv } from "../types/hono.types";

const createPlaylist = async (c: Context<CustomEnv>) => {
    const { name, description } = await c.req.json();

    if (!name || !description) {
        throw new ApiError(400, "Name and description are required");
    }

    const user = c.get("user");
    if (!user) {
        throw new ApiError(401, "User not authenticated");
    }

    const existingPlaylist = await Playlist.findOne({ name, owner: user._id });

    if (existingPlaylist) {
        throw new ApiError(400, "Playlist with this name already exists");
    }

    try {
        const playlist = await Playlist.create({
            name,
            description,
            owner: user._id
        });
    
        return c.json(new ApiResponse(201, playlist, "Playlist created successfully"), 201);
    } catch (error: any) {
        throw new ApiError(500, error?.message || "Error creating playlist");
    }
};

const getUserPlaylists = async (c: Context<CustomEnv>) => {
    const userId = c.req.param("userId");

    if (!isValidObjectId(userId)) {
        throw new ApiError(400, "Invalid user id");
    }

    const playlists = await Playlist.find({ owner: userId });

    return c.json(new ApiResponse(200, playlists, "User playlists retrieved successfully"), 200);
};

const getPlaylistById = async (c: Context<CustomEnv>) => {
    const playlistId = c.req.param("playlistId");

    if (!isValidObjectId(playlistId)) {
        throw new ApiError(400, "Invalid playlist id");
    }

    const playlist = await Playlist.findById(playlistId);

    if (!playlist) {
        throw new ApiError(404, "Playlist not found");
    }

    return c.json(new ApiResponse(200, playlist, "Playlist retrieved successfully"), 200);
};

const addVideoToPlaylist = async (c: Context<CustomEnv>) => {
    const playlistId = c.req.param("playlistId");
    const videoId = c.req.param("videoId");

    if (!isValidObjectId(playlistId) || !isValidObjectId(videoId)) {
        throw new ApiError(400, "Invalid playlist or video id");
    }

    const playlist = await Playlist.findById(playlistId);

    if (!playlist) {
        throw new ApiError(404, "Playlist not found");
    }

    const videoObjectId = new mongoose.Types.ObjectId(videoId);
    const hasVideo = playlist.videos.some(id => id.toString() === videoObjectId.toString());
    
    if (hasVideo) {
        throw new ApiError(400, "Video already in playlist");
    }

    playlist.videos.push(videoObjectId);
    await playlist.save();

    return c.json(new ApiResponse(200, playlist, "Video added to playlist successfully"), 200);
};

const removeVideoFromPlaylist = async (c: Context<CustomEnv>) => {
    const playlistId = c.req.param("playlistId");
    const videoId = c.req.param("videoId");

    if (!isValidObjectId(playlistId) || !isValidObjectId(videoId)) {
        throw new ApiError(400, "Invalid playlist or video id");
    }

    const playlist = await Playlist.findById(playlistId);

    if (!playlist) {
        throw new ApiError(404, "Playlist not found");
    }

    const videoObjectId = new mongoose.Types.ObjectId(videoId);
    const hasVideo = playlist.videos.some(id => id.toString() === videoObjectId.toString());

    if (!hasVideo) {
        throw new ApiError(400, "Video not in playlist");
    }

    try {
        const updatedPlaylist = await Playlist.findByIdAndUpdate(
            playlistId,
            { $pull: { videos: videoObjectId } },
            { new: true }
        );
    
        return c.json(new ApiResponse(200, updatedPlaylist, "Video removed from playlist successfully"), 200);
    } catch (error: any) {
        throw new ApiError(500, error?.message || "Error removing video from playlist");
    }
};

const deletePlaylist = async (c: Context<CustomEnv>) => {
    const playlistId = c.req.param("playlistId");
    
    if (!isValidObjectId(playlistId)) {
        throw new ApiError(400, "Invalid playlist id");
    }

    const playlist = await Playlist.findById(playlistId);

    if (!playlist) {
        throw new ApiError(404, "Playlist not found");
    }

    try {
        await Playlist.findByIdAndDelete(playlistId);
    
        return c.json(new ApiResponse(200, {}, "Playlist deleted successfully"), 200);
    } catch (error: any) {
        throw new ApiError(500, error?.message || "Error deleting playlist");
    }
};

const updatePlaylist = async (c: Context<CustomEnv>) => {
    const playlistId = c.req.param("playlistId");
    const { name, description } = await c.req.json();
    
    if (!isValidObjectId(playlistId)) {
        throw new ApiError(400, "Invalid playlist id");
    }

    const playlist = await Playlist.findById(playlistId);

    if (!playlist) {
        throw new ApiError(404, "Playlist not found");
    }

    if (!name || !description) {
        throw new ApiError(400, "Name and description are required");
    }

    try {
        const updatedPlaylist = await Playlist.findByIdAndUpdate(
            playlistId,
            { name, description },
            { new: true }
        );
    
        return c.json(new ApiResponse(200, updatedPlaylist, "Playlist updated successfully"), 200);
    } catch (error: any) {
        throw new ApiError(500, error?.message || "Error updating playlist");
    }
};

export {
    createPlaylist,
    getUserPlaylists,
    getPlaylistById,
    addVideoToPlaylist,
    removeVideoFromPlaylist,
    deletePlaylist,
    updatePlaylist
};
