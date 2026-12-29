import { APP_NAME } from '@/config/appName';

/** A new mail to us. Nothing about the person is added, and nothing is sent before they tap Send. */
export function mailLink(address: string, topic: string, version: string, system: string): string {
  const subject = encodeURIComponent(`${APP_NAME}: ${topic}`);
  const body = encodeURIComponent(`\n\n\n${APP_NAME} ${version}, ${system}`);
  return `mailto:${address}?subject=${subject}&body=${body}`;
}
