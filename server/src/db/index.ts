import mongoose from "mongoose";
import { DB_NAME } from "../constants";

export const redisConnection = {
    host: process.env.REDIS_HOST || "localhost",
    port: Number(process.env.REDIS_PORT) || 6379,
    maxRetriesPerRequest: null
};

const connectDB = async (): Promise<void> => {
  try {
    const uri = process.env.MONGODB_URI || process.env.DATABASE_URL;
    if (!uri) {
      throw new Error("Neither MONGODB_URI nor DATABASE_URL environment variables are defined in the environment.");
    }
    
    // Check if the connection string already specifies a database name.
    const cleanUri = uri.replace("mongodb://", "").replace("mongodb+srv://", "");
    const hasDbName = /\/[a-zA-Z0-9_-]+(\?.*)?$/.test(cleanUri);
    
    const connectionUrl = hasDbName 
      ? uri 
      : (uri.endsWith("/") ? `${uri}${DB_NAME}` : `${uri}/${DB_NAME}`);

    const connectionInstance = await mongoose.connect(connectionUrl);
    console.log(`\nMongoDB connected!! DB HOST: ${connectionInstance.connection.host}`);
  } catch (error) {
    console.log("MongoDB connection error", error);
    process.exit(1);
  }
};

export default connectDB;
