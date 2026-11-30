import {
  CloudFormationCustomResourceEvent,
  CloudFormationCustomResourceResourcePropertiesCommon,
  Context,
} from "aws-lambda";
import { FAILED, send, SUCCESS } from "cfn-response-promise";
import {
  S3Client,
  PutObjectCommand,
  ListObjectVersionsCommand,
  ListObjectVersionsCommandOutput,
  DeleteObjectsCommand,
} from "@aws-sdk/client-s3";
import fs from "node:fs";
import { Logger } from "@aws-lambda-powertools/logger";
import path from "node:path";

const logger = new Logger();

const EXTENSION_MAPPINGS = new Map<string, string>([
  ["js", "text/javascript"],
  ["svg", "image/svg+xml"],
  ["css", "text/css"],
  ["json", "application/json"],
  ["ico", "image/x-icon"],
  ["png", "image/png"],
  ["woff", "font/woff"],
  ["woff2", "font/woff2"],
]);

interface ResourceProperties extends CloudFormationCustomResourceResourcePropertiesCommon {
  Bucket: string;
  LayerVersion: string;
}

const getContentType = (key: string): string | undefined => {
  return EXTENSION_MAPPINGS.get(key.slice(Math.max(0, key.lastIndexOf(".") + 1)));
};

const uploadResources = async (bucket: string) => {
  const client = new S3Client({});

  // Upload govuk-frontend
  const baseDirectory = require.resolve("govuk-frontend").replace(/\/dist\/govuk.*/, "/dist/govuk");
  const fileList = ["govuk-frontend*.{js,css}?(.map)", "assets/**"]
    .flatMap((pattern) => fs.globSync(pattern, { cwd: baseDirectory }))
    .filter((key) => fs.statSync(path.join(baseDirectory, key)).isFile());

  const promises = fileList.map((key) =>
    uploadResource(client, bucket, key, `${baseDirectory}/${key}`, getContentType(key) || "text/plain")
  );

  // Upload frontend-ui ESM bundle
  const frontendUiCjsPath = require.resolve("@govuk-one-login/frontend-ui/frontend");
  const frontendUiBundlePath = frontendUiCjsPath.replace("/cjs/", "/esm/").replace(".cjs", ".js");
  promises.push(uploadResource(client, bucket, "frontend-ui.js", frontendUiBundlePath, "text/javascript"));

  // Upload frontend-ui stylesheet
  const frontendUiCssPath = path.join(path.dirname(frontendUiCjsPath), "../../all.css");
  promises.push(uploadResource(client, bucket, "frontend-ui.css", frontendUiCssPath, "text/css"));

  // Upload analytics
  const frontendUiAnalyticsPath = require.resolve("@govuk-one-login/frontend-analytics");
  promises.push(uploadResource(client, bucket, "frontend-analytics.js", frontendUiAnalyticsPath, "text/javascript"));

  // Upload device intelligence
  const frontendDeviceIntelligencePath = require
    .resolve("@govuk-one-login/frontend-device-intelligence")
    .replace(/build\/.*/, "build/iife/index.js");
  promises.push(
    uploadResource(client, bucket, "frontend-device-intelligence.js", frontendDeviceIntelligencePath, "text/javascript")
  );

  await Promise.all(promises);
};

const uploadResource = async (
  client: S3Client,
  bucket: string,
  key: string,
  sourcePath: string,
  contentType: string
) => {
  const frontendUiStream = fs.createReadStream(sourcePath);
  const frontendUiPutCommand = new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    Body: frontendUiStream,
    ContentType: contentType,
  });

  logger.info("Updating file", { Bucket: bucket, Key: key, ContentType: contentType });
  return await client.send(frontendUiPutCommand);
};

const deleteResources = async (bucket: string) => {
  const client = new S3Client({});

  const listObjectsCommand = new ListObjectVersionsCommand({
    Bucket: bucket,
  });

  const listObjectsResponse: ListObjectVersionsCommandOutput = await client.send(listObjectsCommand);

  const objects = [...(listObjectsResponse.Versions ?? []), ...(listObjectsResponse.DeleteMarkers ?? [])].map(
    ({ Key, VersionId }) => ({ Key, VersionId })
  );

  //  doesn't throw an error if the bucket is already empty
  if (objects.length === 0) {
    return;
  }

  const deleteObjectsCommand = new DeleteObjectsCommand({
    Bucket: bucket,
    Delete: {
      Objects: objects,
    },
  });

  await client.send(deleteObjectsCommand);
  logger.info("Deleted files", { Bucket: bucket, Keys: objects });
};

export const handler = async (
  event: CloudFormationCustomResourceEvent<ResourceProperties>,
  context: Context
): Promise<void> => {
  let response: "SUCCESS" | "FAILED" = SUCCESS;
  logger.info("Received Event", {
    RequestType: event.RequestType,
    ResourceProperties: event.ResourceProperties,
  });

  try {
    switch (event.RequestType) {
      case "Create":
      case "Update": {
        await uploadResources(event.ResourceProperties.Bucket);
        break;
      }
      case "Delete": {
        await deleteResources(event.ResourceProperties.Bucket);
        break;
      }
      default: {
        logger.error(`Request type not supported`);
        response = FAILED;
        break;
      }
    }
  } catch (error) {
    response = FAILED;
    logger.error(
      `Error whilst performing ${event.RequestType} operation`,
      error instanceof Error ? error : (error as string)
    );
    throw error;
  } finally {
    await send(event, context, response, undefined, `${event.ResourceProperties.Bucket}Sync`);
  }
};
