import mongoose, { Schema, Document, AggregatePaginateModel } from "mongoose";
import mongooseAggregatePaginate from "mongoose-aggregate-paginate-v2";

export interface IPlaylist extends Document {
    name: string;
    description: string;
    owner: mongoose.Types.ObjectId;
    videos: mongoose.Types.ObjectId[];
    createdAt: Date;
    updatedAt: Date;
}

const playlistSchema = new Schema<IPlaylist>(
    {
        name: {
            type: String,
            required: true
        },
        description: {
            type: String,
            required: true
        },
        owner: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        videos: [
            {
                type: Schema.Types.ObjectId,
                ref: "Video"
            }
        ]
    },
    {
        timestamps: true
    }
);

playlistSchema.plugin(mongooseAggregatePaginate);

export const Playlist = mongoose.model<IPlaylist, AggregatePaginateModel<IPlaylist>>("Playlist", playlistSchema);
