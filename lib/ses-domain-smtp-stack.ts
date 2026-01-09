import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as ses from 'aws-cdk-lib/aws-ses';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as DnsZone from 'aws-cdk-lib/aws-route53';
import * as secretsmanager from 'aws-cdk-lib/aws-secretsmanager';

export interface SesDomainSmtpStackProps extends cdk.StackProps {
  domainName: string;
  // if set this, we will import existing hosted zone
  hostedZoneId?: string;
}

function relativeRecordName(fqdn: string, zoneName: string) {
  const z = zoneName.replace(/\.$/, ''); // remove trailing dot
  const f = fqdn.replace(/\.$/, ''); // remove trailing dot

  // Remove ".<zoneName>" suffix if present
  const suffix = `.${z}`;
  if (f.toLowerCase().endsWith(suffix.toLowerCase())) {
    return f.slice(0, -suffix.length);
  }

  // If it doesn't match, just return as-is (better than mangling)
  return f;
}

export class SesDomainSmtpStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: SesDomainSmtpStackProps) {
    super(scope, id, props);

    const region = cdk.Stack.of(this).region;

    const emailIdentity = new ses.EmailIdentity(this, 'EmailIdentity', {
      identity: ses.Identity.domain(props.domainName),
      dkimSigning: true,
    });

    /**
     * 2) SMTP IAM user (least privileges)
     * Username = AccessKeyId, Password = derived from SecretAccessKey (SES SMTP algorithm)
     */
    const smtpUser = new iam.User(this, 'SesSmtpUser', {
      userName: `ses-smtp-${props.domainName.replace(/\./g, '-')}`,
    });

    emailIdentity.grantSendEmail(smtpUser);

    const accessKey = new iam.CfnAccessKey(this, 'SesSmtpAccessKey', {
      userName: smtpUser.userName,
    });

    /**
     * 3) Secret to store SMTP credentials
     */
    const smtpSecret = new secretsmanager.Secret(
      this,
      'SesSmtpCredentialsSecret',
      {
        secretName: `ses/smtp/${props.domainName}`,
        description:
          'SES SMTP credentials (smtpUsername=IAM accessKeyId; smtpPassword derived from IAM secretAccessKey).',
        secretStringValue: new cdk.SecretValue(accessKey.attrSecretAccessKey),
      }
    );

    if (props.hostedZoneId) {
      // If you have DNS zone, import it and create the records automatically
      const dns = DnsZone.HostedZone.fromHostedZoneAttributes(
        this,
        'ImportedZone',
        {
          hostedZoneId: props.hostedZoneId,
          zoneName: props.domainName,
        }
      );

      // TODO: this doesn't work since name is fully qualified domain name, it should be relative
      // create new cname records for DKIM
      new DnsZone.CnameRecord(this, 'DkimCname1', {
        zone: dns,
        recordName: cdk.Lazy.string({
          produce: () => emailIdentity.dkimDnsTokenName1,
        }),
        domainName: emailIdentity.dkimDnsTokenValue1,
        ttl: cdk.Duration.minutes(30),
      });

      new DnsZone.CnameRecord(this, 'DkimCname2', {
        zone: dns,
        recordName: cdk.Lazy.string({
          produce: () => emailIdentity.dkimDnsTokenName2,
        }),
        domainName: emailIdentity.dkimDnsTokenValue2,
        ttl: cdk.Duration.minutes(30),
      });

      new DnsZone.CnameRecord(this, 'DkimCname3', {
        zone: dns,
        recordName: cdk.Lazy.string({
          produce: () => emailIdentity.dkimDnsTokenName3,
        }),
        domainName: emailIdentity.dkimDnsTokenValue3,
        ttl: cdk.Duration.minutes(30),
      });
    }

    // Useful outputs
    new cdk.CfnOutput(this, 'SmtpSecretName', { value: smtpSecret.secretName });
    new cdk.CfnOutput(this, 'SmtpHost', {
      value: `email-smtp.${region}.amazonaws.com`,
    });
    new cdk.CfnOutput(this, 'SmtpPort', { value: '587' });

    // Reminder output about SPF (you will add at domain provider)
    new cdk.CfnOutput(this, 'SpfTxtRecordSuggested', {
      value: `v=spf1 include:amazonses.com ~all`,
    });

    // reminder output about DKIM (you will add at domain provider)
    new cdk.CfnOutput(this, 'DKIM DNS name', {
      value: cdk.Lazy.string({ produce: () => emailIdentity.dkimDnsTokenName1.replace(props.domainName, '') }),
    });
    new cdk.CfnOutput(this, 'DKIM DNS token', {
      value: emailIdentity.dkimDnsTokenValue1,
    });
    new cdk.CfnOutput(this, 'DKIM DNS name2', {
      value: emailIdentity.dkimDnsTokenName2,
    });
    new cdk.CfnOutput(this, 'DKIM DNS token2', {
      value: emailIdentity.dkimDnsTokenValue2,
    });
  }
}
