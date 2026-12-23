// The adjacent status text or button label provides the accessible name.
export function LoadingRing() {
  return <span className='loading-ring' aria-hidden='true' />;
}

export function LoadingStatus({ children }: { children: string }) {
  return (
    <p role='status'>
      <LoadingRing /> {children}
    </p>
  );
}
