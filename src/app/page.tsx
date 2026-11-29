import { PLACEHOLDER_HOME } from '@config/ui_config';

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-2">
      <h1 className="text-3xl font-semibold">{PLACEHOLDER_HOME.heading}</h1>
      <p className="opacity-70">{PLACEHOLDER_HOME.subheading}</p>
    </main>
  );
}
