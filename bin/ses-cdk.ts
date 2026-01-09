#!/usr/bin/env node
import * as cdk from "aws-cdk-lib";
import { SesDomainSmtpStack } from "../lib/ses-domain-smtp-stack";

const app = new cdk.App();

const domainName =
  app.node.tryGetContext("domainName") ??
  process.env.DOMAIN_NAME;

if (!domainName) {
  throw new Error("Missing domainName. Provide: -c domainName=codeleap.net or DOMAIN_NAME env var");
}

const dnsZoneId = app.node.tryGetContext("hostedZoneId") ??
  process.env.HOSTED_ZONE_ID;

new SesDomainSmtpStack(app, "SesDomainSmtpStack", {
  domainName,
    hostedZoneId: dnsZoneId,
  // Optional: pin env; otherwise uses your AWS profile default region/account
  // env: { account: process.env.CDK_DEFAULT_ACCOUNT, region: process.env.CDK_DEFAULT_REGION },
});
