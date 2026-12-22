import { createContext, useContext } from 'react';

/**
 * Lets a screen's header report where it ends, measured from the top of the screen's content, so
 * the header ornament can keep its rings below it at any text size. Outside a DayScreen it does
 * nothing.
 */
export const HeaderBottomContext = createContext<((bottom: number) => void) | undefined>(undefined);

export function useReportHeaderBottom() {
  return useContext(HeaderBottomContext);
}
