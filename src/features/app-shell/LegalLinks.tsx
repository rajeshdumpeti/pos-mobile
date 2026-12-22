import { useState } from 'react';
import { Linking } from 'react-native';
import { Banner, ListRow, type DaylightIconName } from '@/design-system/daylight';
import { useRegistrationPolicy } from '@/features/auth/integration/useRegistration';

/**
 * The Terms of Service and Privacy Policy links, from the server's registration policy. A link
 * that is missing hides only its own row. Shared by Profile and Privacy and data.
 */
export function useLegalLinks() {
  const policy = useRegistrationPolicy();
  const [failed, setFailed] = useState(false);
  const rows =
    policy.data?.mode === 'required'
      ? [
          { label: 'Terms of Service', url: policy.data.termsUrl, icon: 'doc' as DaylightIconName },
          {
            label: 'Privacy Policy',
            url: policy.data.privacyUrl,
            icon: 'lock' as DaylightIconName,
          },
        ].filter((row) => Boolean(row.url))
      : [];
  const open = async (url: string) => {
    setFailed(false);
    try {
      if (!(await Linking.canOpenURL(url))) throw new Error('Unavailable legal URL');
      await Linking.openURL(url);
    } catch {
      setFailed(true);
    }
  };
  return { rows, open, failed };
}

type Links = ReturnType<typeof useLegalLinks>;

/** The legal rows. `dividerAfterLast` is for a card where more rows follow them. */
export function LegalRows({
  links,
  dividerAfterLast = false,
}: {
  links: Links;
  dividerAfterLast?: boolean;
}) {
  return (
    <>
      {links.rows.map((row, index) => (
        <ListRow
          key={row.label}
          glass
          title={row.label}
          leadingIcon={row.icon}
          size="compact"
          trailing="chevron"
          divider={index < links.rows.length - 1 || dividerAfterLast}
          accessibilityHint={`Opens the ${row.label}`}
          onPress={() => void links.open(row.url)}
        />
      ))}
    </>
  );
}

export function LegalLinkFailure({ links }: { links: Links }) {
  return links.failed ? (
    <Banner variant="error" alert message="We couldn’t open that document. Try again." />
  ) : null;
}
