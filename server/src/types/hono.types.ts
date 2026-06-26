import { Env } from "hono";
import { IUser } from "../models/user.model";

export interface CustomEnv extends Env {
    Variables: {
        user?: IUser;
    };
}
