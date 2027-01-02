import { GetObjectCommand, S3Client } from "@aws-sdk/client-s3";

export async function hasExpectedFileSignature(
  s3: S3Client,
  bucket: string,
  key: string,
  contentType: string,
): Promise<boolean> {
  try {
    const object = await s3.send(new GetObjectCommand({
      Bucket: bucket,
      Key: key,
      Range: "bytes=0-15",
    }));
    if (!object.Body) return false;
    const bytes = Buffer.from(await object.Body.transformToByteArray());

    switch (contentType) {
      case "image/jpeg":
        return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
      case "image/png":
        return bytes.length >= 8 && bytes.subarray(0, 8).equals(
          Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
        );
      case "image/webp":
        return bytes.length >= 12 &&
          bytes.toString("ascii", 0, 4) === "RIFF" &&
          bytes.toString("ascii", 8, 12) === "WEBP";
      case "application/pdf":
        return bytes.length >= 5 && bytes.subarray(0, 5).toString("ascii") === "%PDF-";
      default:
        return false;
    }
  } catch {
    return false;
  }
}
