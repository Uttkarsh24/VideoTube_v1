import mongoose, { Schema, Document } from "mongoose";

export interface ILike extends Document {
    comment?: mongoose.Types.ObjectId;
    video?: mongoose.Types.ObjectId;
    likeBy: mongoose.Types.ObjectId;
    tweet?: mongoose.Types.ObjectId;
    createdAt: Date;
    updatedAt: Date;
}

const likeSchema = new Schema<ILike>(
    {
        comment: {
            type: Schema.Types.ObjectId,
            ref: "Comment"
        },
        video: {
            type: Schema.Types.ObjectId,
            ref: "Video"
        },
        likeBy: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        tweet: {
            type: Schema.Types.ObjectId,
            ref: "Tweet"
        }
    },
    {
        timestamps: true
    }
);

export const Like = mongoose.model<ILike>("Like", likeSchema);
