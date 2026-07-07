/**
 * Email boundary. Production wiring (an actual provider) lands with a later
 * slice; in dev and tests the mail is logged so the reset flow is verifiable
 * end-to-end without sending anything.
 */

export interface OutgoingEmail {
  to: string;
  subject: string;
  text: string;
}

export async function sendEmail(email: OutgoingEmail): Promise<void> {
  if (process.env.NODE_ENV === "production" && process.env.EMAIL_PROVIDER) {
    throw new Error(
      `sendEmail: no email provider adapter implemented yet (to=${email.to}). ` +
        "Wire the configured provider before enabling production email.",
    );
  }
  console.info(
    `[mail:dev] to=${email.to} subject="${email.subject}"\n${email.text}`,
  );
}
