import { useInboxBadge, useHasInboxScope } from '@/features/notifications/InboxProvider';
import { badgeText } from '@/features/notifications/state';
import type { ReactNode } from 'react';
import { ScreenHeader } from '@/design-system/daylight';
import { useSession } from '@/features/auth/session';
import { isProfileBuildEnabled } from '@/config/env';
import { profileRoutes } from '@/features/profile/routes';
import { routes } from '@/navigation';
import { useShellDestination } from './useShellDestination';
export function displayInitials(name?: string) {
  const words = name?.trim().split(/\s+/).filter(Boolean) ?? [];
  return words.length
    ? [words[0], ...(words.length > 1 ? [words[words.length - 1]] : [])]
        .map((word) => Array.from(word ?? '')[0] ?? '')
        .join('')
        .toLocaleUpperCase()
    : 'POS';
}
export function greeting(date: Date) {
  return date.getHours() < 12
    ? 'Good morning'
    : date.getHours() < 18
      ? 'Good afternoon'
      : 'Good evening';
}
/**
 * The top of every tab. Today shows the greeting and the date; the other tabs show their name.
 * The bell's spoken label always carries the unread count; on screen it is a dot.
 */
export function ShellHeader({
  title,
  glass = false,
  titleAccessory,
  hideTitle = false,
}: {
  title: string;
  glass?: boolean;
  titleAccessory?: ReactNode;
  hideTitle?: boolean;
}) {
  return useHasInboxScope() ? (
    <HeaderWithInbox
      title={title}
      glass={glass}
      titleAccessory={titleAccessory}
      hideTitle={hideTitle}
    />
  ) : (
    <Header title={title} glass={glass} titleAccessory={titleAccessory} hideTitle={hideTitle} />
  );
}
function HeaderWithInbox({
  title,
  glass,
  titleAccessory,
  hideTitle,
}: {
  title: string;
  glass: boolean;
  titleAccessory?: ReactNode;
  hideTitle: boolean;
}) {
  const badge = useInboxBadge();
  const count = badge?.data?.unread_count;
  const text = count === undefined ? undefined : badgeText(count);
  return (
    <Header
      title={title}
      glass={glass}
      titleAccessory={titleAccessory}
      hideTitle={hideTitle}
      bellLabel={
        count === undefined
          ? 'Open Notifications, unread count unavailable'
          : `Open Notifications, ${count} unread${badge?.stale ? ', count may be out of date' : ''}`
      }
      hasUnread={Boolean(text)}
    />
  );
}
function Header({
  title,
  bellLabel = 'Open Notifications',
  hasUnread = false,
  glass = false,
  titleAccessory,
  hideTitle = false,
}: {
  title: string;
  bellLabel?: string;
  hasUnread?: boolean;
  glass?: boolean;
  titleAccessory?: ReactNode;
  hideTitle?: boolean;
}) {
  const open = useShellDestination(),
    session = useSession();
  const name = session.status === 'signedIn' ? session.account.displayName : undefined;
  const now = new Date();
  const today = title === 'Today';
  return (
    <ScreenHeader
      testID="shell-header"
      glass={glass}
      titleAccessory={titleAccessory}
      hideTitle={hideTitle}
      greeting={today ? `${greeting(now)}${name?.trim() ? `, ${name.trim()}` : ''}` : title}
      dateText={
        today
          ? now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })
          : undefined
      }
      bellLabel={bellLabel}
      hasUnread={hasUnread}
      onBellPress={() => open(routes.app.notifications)}
      profileLabel="Open Profile"
      initial={displayInitials(name)}
      onProfilePress={() => open(isProfileBuildEnabled() ? profileRoutes.home : routes.app.profile)}
    />
  );
}
