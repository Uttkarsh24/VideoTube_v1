import mongoose, { Schema, Document } from "mongoose";

export interface ITweet extends Document {
    owner: mongoose.Types.ObjectId;
    content: string;
    createdAt: Date;
    updatedAt: Date;
}

const tweetSchema = new Schema<ITweet>(
    {
        owner: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        content: {
            type: String,
            required: true
        },
    },
    {
        timestamps: true
    }
);

export const Tweet = mongoose.model<ITweet>("Tweet", tweetSchema);
