import React from 'react';
import { styles } from './verify-email';
import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Preview,
  Text,
} from '@react-email/components';
export function ResetPasswordEmail({
  appName,
  copy,
  url,
  hasPassword,
}: {
  appName: string;
  copy: Record<string, string>;
  url: string;
  hasPassword: boolean;
}) {
  return (
    <Html>
      <Head />
      <Preview>{copy.title}</Preview>
      <Body style={styles.body}>
        <Container style={styles.container}>
          <Text style={styles.cardBrand}>{appName}</Text>
          <Heading style={styles.h1}>{copy.title}</Heading>
          <Text style={styles.p}>
            {hasPassword ? copy.email_body : copy.google_only}
          </Text>
          <Button href={url} style={styles.button}>
            {hasPassword ? copy.reset : copy.sign_in}
          </Button>
          <Text style={styles.footer}>{copy.ignore}</Text>
        </Container>
      </Body>
    </Html>
  );
}
