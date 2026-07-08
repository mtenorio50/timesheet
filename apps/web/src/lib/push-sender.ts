/**
 * Push delivery boundary. Production uses Expo's push service; tests inject a
 * recording stub. Keeping this behind an interface means the reminder job's
 * decisions are testable without sending anything.
 */

export interface PushMessage {
  token: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
}

export interface PushSender {
  send(messages: PushMessage[]): Promise<void>;
}

const EXPO_PUSH_ENDPOINT = "https://exp.host/--/api/v2/push/send";

/** Real sender: posts to Expo's push API. Not exercised in tests. */
export const expoPushSender: PushSender = {
  async send(messages: PushMessage[]): Promise<void> {
    if (messages.length === 0) return;
    const response = await fetch(EXPO_PUSH_ENDPOINT, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify(
        messages.map((message) => ({
          to: message.token,
          title: message.title,
          body: message.body,
          data: message.data,
        })),
      ),
    });
    if (!response.ok) {
      throw new Error(
        `Expo push send failed (${response.status}): ${await response.text()}`,
      );
    }
  },
};
