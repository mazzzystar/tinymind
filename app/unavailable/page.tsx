export default function UnavailablePage() {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen px-4 text-center">
      <h1 className="mb-4 font-serif text-[30px] text-ink">Unsupported Region</h1>
      <p className="mb-8 max-w-md text-ink-soft">
        If you see this message, it means TinyMind is not supported in your
        region. Please use a VPN or proxy to access TinyMind.
      </p>
    </div>
  );
}
