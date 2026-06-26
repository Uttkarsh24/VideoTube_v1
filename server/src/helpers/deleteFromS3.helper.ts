import { DeleteObjectCommand } from "@aws-sdk/client-s3";
import { s3Client } from "../utils/s3";
import { ApiError } from "../utils/apiError";

const deleteS3File = async (url: string | undefined): Promise<any> => {
    try {
        if (!url) {
            throw new ApiError(400, "Please provide file URL");
        }
        
        const bucketName = process.env.AWS_BUCKET_NAME || "";
        const region = process.env.AWS_REGION || "";
        const urlPrefix = `https://${bucketName}.s3.${region}.amazonaws.com/`;

        if (!url.startsWith(urlPrefix)) {
            throw new ApiError(400, "Invalid S3 URL");
        }

        const key = url.replace(urlPrefix, "");

        const deleteParams = {
            Bucket: bucketName,
            Key: key
        };

        const result = await s3Client.send(new DeleteObjectCommand(deleteParams));
        return result;
    } catch (error: any) {
        throw new ApiError(500, error?.message || "Error deleting file from S3");
    }
};

export { deleteS3File };
