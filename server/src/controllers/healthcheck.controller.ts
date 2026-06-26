import { Context } from "hono";
import { ApiError } from "../utils/apiError";
import { ApiResponse } from "../utils/ApiResponse";

const healthCheck = async (c: Context) => {
    try {
        return c.json(new ApiResponse(200, {}, "Server is up and running"), 200);
    } catch (error) {
        throw new ApiError(500, "Error checking server status");
    }
};

export { healthCheck };
