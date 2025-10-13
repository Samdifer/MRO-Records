// Based on javascript_object_storage blueprint
import { Storage } from "@google-cloud/storage";
import { randomUUID } from "crypto";

const REPLIT_SIDECAR_ENDPOINT = "http://127.0.0.1:1106";

// Replit-compatible object storage client
const objectStorageClient = new Storage({
  credentials: {
    audience: "replit",
    subject_token_type: "access_token",
    token_url: `${REPLIT_SIDECAR_ENDPOINT}/token`,
    type: "external_account",
    credential_source: {
      url: `${REPLIT_SIDECAR_ENDPOINT}/credential`,
      format: {
        type: "json",
        subject_token_field_name: "access_token",
      },
    },
    universe_domain: "googleapis.com",
  },
  projectId: "",
});

export class ObjectStorageService {
  private privateDir: string;

  constructor() {
    const dir = process.env.PRIVATE_OBJECT_DIR || "";
    if (!dir) {
      throw new Error("PRIVATE_OBJECT_DIR not set");
    }
    this.privateDir = dir;
  }

  async generatePresignedUrl(
    filename: string,
    contentType: string,
    isPrivate: boolean = false
  ): Promise<{ url: string; objectPath: string }> {
    const objectId = randomUUID();
    const fullPath = `${this.privateDir}/uploads/${objectId}-${filename}`;
    
    const { bucketName, objectName } = this.parseObjectPath(fullPath);
    
    const url = await this.signObjectURL({
      bucketName,
      objectName,
      method: "PUT",
      ttlSec: 900, // 15 minutes
    });

    return { url, objectPath: `/${bucketName}/${objectName}` };
  }
  
  private parseObjectPath(path: string): { bucketName: string; objectName: string } {
    if (!path.startsWith("/")) {
      path = `/${path}`;
    }
    const pathParts = path.split("/");
    if (pathParts.length < 3) {
      throw new Error("Invalid path: must contain at least a bucket name");
    }

    const bucketName = pathParts[1];
    const objectName = pathParts.slice(2).join("/");

    return { bucketName, objectName };
  }
  
  private async signObjectURL({
    bucketName,
    objectName,
    method,
    ttlSec,
  }: {
    bucketName: string;
    objectName: string;
    method: "GET" | "PUT" | "DELETE" | "HEAD";
    ttlSec: number;
  }): Promise<string> {
    const request = {
      bucket_name: bucketName,
      object_name: objectName,
      method,
      expires_at: new Date(Date.now() + ttlSec * 1000).toISOString(),
    };
    const response = await fetch(
      `${REPLIT_SIDECAR_ENDPOINT}/object-storage/signed-object-url`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(request),
      }
    );
    if (!response.ok) {
      throw new Error(
        `Failed to sign object URL, errorcode: ${response.status}, ` +
          `make sure you're running on Replit`
      );
    }

    const { signed_url: signedURL } = await response.json();
    return signedURL;
  }

  async getPublicUrl(objectPath: string): Promise<string> {
    const { bucketName } = this.parseObjectPath(objectPath);
    return `https://storage.googleapis.com/${bucketName}/${objectPath}`;
  }

  async getFile(objectPath: string): Promise<Buffer> {
    const { bucketName, objectName } = this.parseObjectPath(objectPath);
    const bucket = objectStorageClient.bucket(bucketName);
    const file = bucket.file(objectName);
    const [buffer] = await file.download();
    return buffer;
  }

  async deleteFile(objectPath: string): Promise<void> {
    const { bucketName, objectName } = this.parseObjectPath(objectPath);
    const bucket = objectStorageClient.bucket(bucketName);
    const file = bucket.file(objectName);
    await file.delete();
  }
}

export const objectStorage = new ObjectStorageService();

export class ObjectNotFoundError extends Error {
  constructor(objectPath: string) {
    super(`Object not found: ${objectPath}`);
    this.name = "ObjectNotFoundError";
  }
}
