import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.ritual.tracker',
  appName: 'Ritual',
  webDir: 'dist',
  ios: {
    contentInset: 'never',
    backgroundColor: '#FAF7F2',
  },
  plugins: {
    LocalNotifications: {
      // Show reminders as a banner even if the app happens to be open.
      presentationOptions: ['banner', 'sound', 'list'],
    },
  },
};

export default config;
