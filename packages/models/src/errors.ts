export const ERROR_CODES = {
  VALIDATION: "Some fields are invalid",
  UNAUTHORIZED: "Sign in to continue",
  FORBIDDEN: "Your role cannot do this",
  NOT_FOUND: "Not found",
  UNSUPPORTED_MEDIA_TYPE: "Send JSON with Content-Type: application/json",
  PAYLOAD_TOO_LARGE: "The request is too large. Data API records can be 64 KB at most",
  SETUP_DONE: "An admin account already exists. Sign in instead.",
  SCHEMA_INVALID: "The app design has problems",
  NOT_PUBLISHED: "This app is not published yet",
  EXPO_SDK_UNSUPPORTED: "This Expo SDK is not enabled on this server (AVAILABLE_SDKS)",
  IOS_NOT_ENABLED: "iOS builds are turned off (IOS_ENABLED)",
  EXPO_TOKEN_MISSING: "Add an Expo access token in Settings",
  EXPO_TOKEN_INVALID: "Expo rejected the access token",
  SECRET_DECRYPT_FAILED: "Cannot read saved secrets. Server and worker must use the same SECRET_ENCRYPTION_KEY",
  EAS_PROJECT_NOT_INITIALIZED: "Add the EAS project ID in the project Info tab",
  ANDROID_SDK_MISSING: "The build worker has no Android SDK. Install it in Settings, or use EAS Cloud",
  GRADLE_OUT_OF_MEMORY: "Gradle ran out of memory",
  BUILD_TIMEOUT: "Build took longer than the time limit",
  BUILD_FAILED: "Build failed. Open the log for details",
} as const;

export type ErrorCode = keyof typeof ERROR_CODES;
