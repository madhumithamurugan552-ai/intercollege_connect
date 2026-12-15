export function shouldSkipEmailVerification({ nodeEnv, smtpHost, smtpUser, smtpPassword }) {
  return nodeEnv === 'development' && !smtpHost && !smtpUser && !smtpPassword;
}
