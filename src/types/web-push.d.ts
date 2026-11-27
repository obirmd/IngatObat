declare module 'web-push' {
  type PushSubscription = { endpoint: string; keys: { p256dh: string; auth: string } }
  type SendResult = { statusCode: number; body: string; headers: Record<string, string> }

  export function setVapidDetails(subject: string, publicKey: string, privateKey: string): void
  export function sendNotification(subscription: PushSubscription, payload?: string, options?: Record<string, unknown>): Promise<SendResult>
}
