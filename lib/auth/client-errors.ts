/** Maps API auth error codes → translation keys under `auth.*`. */
const AUTH_ERROR_CODE_TO_KEY: Record<string, string> = {
  USER_EXISTS: "auth.userAlreadyExists",
  PHONE_REQUIRED: "auth.phoneRequired",
  EMAIL_BANNED: "auth.emailBanned",
  INVALID_CERTIFICATION: "auth.invalidCertification",
  INACTIVE_CERTIFICATION: "auth.inactiveCertification",
  SYSTEM_CERTIFICATION: "auth.systemCertification",
  INVALID_INPUT: "auth.invalidInput",
  INTERNAL_ERROR: "auth.errorOccurred",
  RATE_LIMITED: "auth.rateLimited",
  INVALID_CODE: "auth.invalidCode",
  INVALID_RESET_LINK: "auth.resetPasswordInvalid",
  UNAUTHORIZED: "auth.errorOccurred",
};

/** Legacy English messages still returned by older deploys / admin tools. */
const AUTH_ERROR_MESSAGE_TO_KEY: Record<string, string> = {
  "User already exists": "auth.userAlreadyExists",
  "Phone is required": "auth.phoneRequired",
  "This email address is not allowed to create an account. Please contact support if you believe this is an error.":
    "auth.emailBanned",
  "Invalid certification ID": "auth.invalidCertification",
  "Cannot assign inactive certification": "auth.inactiveCertification",
  "Cannot assign a system certification to users": "auth.systemCertification",
  "Invalid input": "auth.invalidInput",
  "Internal server error": "auth.errorOccurred",
  "Registration failed": "auth.registrationFailed",
  "Invalid verification code": "auth.invalidCode",
  "Invalid or expired verification code": "auth.invalidCode",
  "Invalid or expired reset link": "auth.resetPasswordInvalid",
  "Too many requests. Please try again later.": "auth.rateLimited",
  "Please wait before requesting another code": "auth.rateLimited",
};

export function translateAuthError(
  data: { code?: string; error?: string } | null | undefined,
  t: (key: string) => string,
  fallbackKey = "auth.errorOccurred"
): string {
  const code = data?.code?.trim();
  if (code && AUTH_ERROR_CODE_TO_KEY[code]) {
    return t(AUTH_ERROR_CODE_TO_KEY[code]);
  }

  const message = data?.error?.trim();
  if (message && AUTH_ERROR_MESSAGE_TO_KEY[message]) {
    return t(AUTH_ERROR_MESSAGE_TO_KEY[message]);
  }

  return t(fallbackKey);
}
