import { Platform } from 'react-native';

const DEFAULT_PORT = 3000;

function resolveDevHost() {
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL.replace(/\/$/, '');
  }

  if (Platform.OS === 'android') {
    return `http://10.0.2.2:${DEFAULT_PORT}`;
  }

  return `http://localhost:${DEFAULT_PORT}`;
}

export const API_BASE_URL = resolveDevHost();

export function foodAnalyzeUrl() {
  return `${API_BASE_URL}/v1/food/analyze`;
}
