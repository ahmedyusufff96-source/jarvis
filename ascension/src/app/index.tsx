// Gate: routes to the first unfinished onboarding step, else Today.
import { Redirect } from 'expo-router';

import { useApp } from '../store';

export default function Gate() {
  const s = useApp();
  if (s.ageBlocked) return <Redirect href="/onboarding/age" />;
  if (!s.profile?.ageVerifiedAt) return <Redirect href="/onboarding/welcome" />;
  if (!s.profile.disclaimerAcceptedAt) return <Redirect href="/onboarding/disclaimer" />;
  if (!s.plan) return <Redirect href="/onboarding/assessment" />;
  if (s.profile.photoMode === null) return <Redirect href="/onboarding/consent" />;
  return <Redirect href="/today" />;
}
