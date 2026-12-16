/**
 * The RepLog server (coach, reports, privacy page), inlined at build time from app/.env.
 * metro.config.js refuses to bundle without it, so it's always set here.
 */
export const API_URL = process.env.EXPO_PUBLIC_API_URL as string;
export const PRIVACY_URL = `${API_URL}/privacy`;
