export function getApiErrorMessage(err: any, fallback: string): string {
  return err?.response?.data?.detail || err?.response?.data?.message || err?.message || fallback;
}
