export function getApiProxyTarget(processPort: string | undefined, filePort: string | undefined): string {
  return `http://localhost:${processPort ?? filePort ?? '3001'}`;
}
