import mongoose, { Schema, Document, AggregatePaginateModel } from "mongoose";
import mongooseAggregatePaginate from "mongoose-aggregate-paginate-v2";
import { VideoStatus, videoStatusENUM } from "../constants";

export interface IVideo extends Document {
    videoFile: string;
    thumbnail: string;
    title: string;
    description: string;
    duration?: number;
    views: number;
    isPublished: boolean;
    owner: mongoose.Types.ObjectId;
    createdAt: Date;
    updatedAt: Date;
    status: VideoStatus;
}

const videoSchema = new Schema<IVideo>(
    {
        videoFile: {
            type: String, // S3 url
            required: true,
        },
        thumbnail: {
            type: String,
            required: true
        },
        title: {
            type: String,
            required: true
        },
        description: {
            type: String,
            required: true
        },
        duration: {
            type: Number,
        },
        views: {
            type: Number,
            default: 0,
        },
        isPublished: {
            type: Boolean,
            default: true
        },
        owner: {
            type: Schema.Types.ObjectId,
            ref: "User"
        },
        status: {
            type: String,
            enum: Object.values(videoStatusENUM),
            default: videoStatusENUM.PENDING,
        }
    },
    {
        timestamps: true
    }
);

videoSchema.plugin(mongooseAggregatePaginate);

export const Video = mongoose.model<IVideo, AggregatePaginateModel<IVideo>>("Video", videoSchema);
