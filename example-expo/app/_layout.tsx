import { Stack } from 'expo-router';

// Keeps the first screen, and its onLink listener, under a screen that a scheme URL opens.
export const unstable_settings = { anchor: 'index' };

export default function Layout() {
  return <Stack />;
}
