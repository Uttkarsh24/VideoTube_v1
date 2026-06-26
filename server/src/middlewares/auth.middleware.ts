import { Context, Next } from "hono";
import { getCookie } from "hono/cookie";
import { ApiError } from "../utils/apiError";
import jwt from "jsonwebtoken";
import { User } from "../models/user.model";
import { CustomEnv } from "../types/hono.types";

interface DecodedToken extends jwt.JwtPayload {
    _id: string;
}

export const verifyJWT = async (c: Context<CustomEnv>, next: Next) => {
    try {
        const token = getCookie(c, "accessToken") || c.req.header("Authorization")?.replace("Bearer ", "");

        if (!token) {
            throw new ApiError(401, "Unauthorized request");
        }
    
        if (!process.env.ACCESS_TOKEN_SECRET) {
            throw new Error("ACCESS_TOKEN_SECRET is not defined");
        }
        const decodedToken = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET) as DecodedToken;
    
        const user = await User.findById(decodedToken?._id).select("-password -refreshToken");
    
        if (!user) {
            throw new ApiError(401, "Invalid Access Token");
        }
    
        c.set("user", user);
        await next();
    } catch (error: any) {
        throw new ApiError(401, error?.message || "Invalid access token");
    }
};
