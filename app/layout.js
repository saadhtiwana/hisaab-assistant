import './globals.css';

export const metadata = {
  title: 'Hisaab Assistant',
  description: 'Keep your shop accounts by speaking. Test chat for the Hisaab WhatsApp assistant.',
};

export const viewport = { width: 'device-width', initialScale: 1, themeColor: '#00215F' };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Google+Sans+Flex:opsz,wght@6..144,400..700&display=swap"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
