import * as crypto from "crypto";

function hmac(key: Buffer | string, data: string) {
  return crypto.createHmac("sha256", key).update(data, "utf8").digest();
}

export function deriveSesSmtpPassword(secretAccessKey: string, region: string): string {
  const date = "11111111";
  const service = "ses";
  const terminal = "aws4_request";
  const message = "SendRawEmail";
  const version = 0x04;

  const kDate = hmac("AWS4" + secretAccessKey, date);
  const kRegion = hmac(kDate, region);
  const kService = hmac(kRegion, service);
  const kTerminal = hmac(kService, terminal);
  const kMessage = hmac(kTerminal, message);

  const signatureAndVersion = Buffer.concat([Buffer.from([version]), kMessage]);
  return signatureAndVersion.toString("base64");
}


if (require.main === module) {
  // For quick test
  const secretAccessKey = process.argv[2];
  const region = process.argv[3] || "eu-central-1";
  if (!secretAccessKey) {
    console.error("Usage: ts-node util.ts <secretAccessKey> [region]");
    process.exit(1);
  }
  const smtpPassword = deriveSesSmtpPassword(secretAccessKey, region);
  console.log("Derived SMTP Password:", smtpPassword);
}