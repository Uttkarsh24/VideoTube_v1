export const DB_NAME = "videotube";

const videoStatusENUM = {
    PENDING: "pending",
    PROCESSING: "processing",
    COMPLETED: "completed",
    FAILED: "failed",
} as const;

export type VideoStatus = typeof videoStatusENUM[keyof typeof videoStatusENUM];

export { videoStatusENUM };