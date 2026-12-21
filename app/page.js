import { connection } from 'next/server';
import Chat from './components/Chat';

export default async function Home() {
  // Render per request so every response gets its own CSP nonce.
  await connection();
  return <Chat />;
}
