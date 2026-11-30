declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    BUCKET?: R2Bucket;
    SESSION_SECRET?: string;
    RESEND_API_KEY?: string;
    OTP_FROM_EMAIL?: string;
    ADMIN_EMAILS?: string;
    ALLOWED_DOCTOR_EMAIL_DOMAIN?: string;
  }
}
