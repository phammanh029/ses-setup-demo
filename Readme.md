# SES CDK (Domain Identity + SMTP User + Secret)

## Prereqs
- Node.js 18+
- AWS CLI configured (aws configure)
- CDK bootstrap done in your account/region:
  cdk bootstrap

## Install
npm install
## Synth
AWS_PROFILE=manhp-codeleap npx cdk synth -c domainName=codeleap.net

## Deploy
AWS_PROFILE=manhp-codeleap npx cdk deploy -c domainName=codeleap.net

** Note ** If you have your DNS zone in Route53, you can provide hostedZoneId to auto-create DNS records:
```bash
AWS_PROFILE=manhp-codeleap npx cdk deploy -c domainName=codeleap.net -c hostedZoneId=Z123456ABCDEFG
```

## After deploy
CDK outputs DNS records:
- TXT: _amazonses.codeleap.net = <token>
- CNAME: DKIM 1..3

Add them at your DNS provider. Wait for propagation.

Also add SPF record at your DNS provider:
TXT @ (root): v=spf1 include:amazonses.com ~all

## Sandbox removal (manual)
SES starts in sandbox. Request production access in SES console (per region).

## SMTP secret
Find secret `ses/smtp/codeleap.net` in Secrets Manager.
Contains smtpHost/smtpPort/smtpUsername/smtpPassword.


## Send test email
```bash
swaks \
  --to manh.pham@codeleap.de \
  --from test@codeleap.net \
  --server email-smtp.eu-central-1.amazonaws.com \
  --port 587 \
  --auth LOGIN \
  --auth-user ses-smtp-codeleap-net \
  --auth-password <pass> \
  --tls
```

swaks \
  --to manh.pham@codeleap.de \
  --from test@codeleap.net \
  --server email-smtp.eu-central-1.amazonaws.com \
  --port 587 \
  --auth LOGIN \
  --auth-user ses-smtp-codeleap-net \
  --auth-password 5XPMQ4bCHifg6a+Jsqb51GlXUQ3pyGB5JbM4j/HE \
  --tls