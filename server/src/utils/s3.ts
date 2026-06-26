import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getVideoDurationInSeconds } from "get-video-duration";
import { Readable } from "stream";

const s3Client = new S3Client({
    region: process.env.AWS_REGION || "",
    credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID || "",
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || ""
    }
});

interface S3UploadResponse {
    url: string;
    duration?: number;
}

const uploadOnS3 = async (file: any, folder: string = "general"): Promise<S3UploadResponse | null> => {
    try {
        if (!file || !(file instanceof File)) return null;

        const arrayBuffer = await file.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);

        let duration: number | undefined;
        if (file.type.startsWith("video/")) {
            try {
                const stream = Readable.from(buffer);
                duration = await getVideoDurationInSeconds(stream);
            } catch (err) {
                console.error("Error extracting video duration:", err);
            }
        }

        const key = `${folder}/${Date.now()}-${file.name}`;
        
        const uploadParams = {
            Bucket: process.env.AWS_BUCKET_NAME || "",
            Key: key,
            Body: buffer,
            ContentType: file.type
        };
        
        await s3Client.send(new PutObjectCommand(uploadParams));
        
        const url = `https://${process.env.AWS_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/${key}`;
        return { url, duration };
    } catch (error) {
        console.error("S3 upload error:", error);
        return null;
    }
};

export { s3Client, uploadOnS3 };
