import type { Metadata } from 'next';

import './globals.css';

export const metadata: Metadata = {
  title: 'SF AI Assistant',
  description: 'Chat with the San Francisco AI Assistant',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
