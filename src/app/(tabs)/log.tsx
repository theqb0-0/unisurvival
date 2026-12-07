import { Redirect } from 'expo-router';
import { useEffect } from 'react';
import { useLogSheet } from '../../components/log-sheet';

/**
 * The centre + in the tab bar opens the Log sheet and never lands here.
 * This route only catches deep links to /log: it opens the sheet over Home.
 */
export default function LogRoute() {
  const { openLog } = useLogSheet();
  useEffect(() => {
    openLog();
  }, [openLog]);
  return <Redirect href="/" />;
}
