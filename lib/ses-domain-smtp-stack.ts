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

    // allow to send email only
    smtpUser.addToPolicy(
      new iam.PolicyStatement({
        actions: ['ses:SendRawEmail', 'ses:SendEmail'],
        resources: ['*'],
      })
    );

    const accessKey = new iam.AccessKey(this, 'SesSmtpAccessKey', {
      user: smtpUser,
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
        secretStringValue: accessKey.secretAccessKey,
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
      new DnsZone.CfnRecordSet(this, 'DkimCname1', {
        hostedZoneId: dns.hostedZoneId,
        name: emailIdentity.dkimDnsTokenName1,
        ttl: '1800',
        type: 'CNAME',
        resourceRecords: [emailIdentity.dkimDnsTokenValue1],
      });

      new DnsZone.CfnRecordSet(this, 'DkimCname2', {
        hostedZoneId: dns.hostedZoneId,
        name: emailIdentity.dkimDnsTokenName2,
        ttl: '1800',
        type: 'CNAME',
        resourceRecords: [emailIdentity.dkimDnsTokenValue2],
      });

      new DnsZone.CfnRecordSet(this, 'DkimCname3', {
        hostedZoneId: dns.hostedZoneId,
        name: emailIdentity.dkimDnsTokenName3,
        ttl: '1800',
        type: 'CNAME',
        resourceRecords: [emailIdentity.dkimDnsTokenValue3],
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

    // output smtp user name
    new cdk.CfnOutput(this, 'SmtpUsername', { value: accessKey.accessKeyId });

    // reminder output about DKIM (you will add at domain provider)
    new cdk.CfnOutput(this, 'DKIM DNS name', {
      value: emailIdentity.dkimDnsTokenName1,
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
