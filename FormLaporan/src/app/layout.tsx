import './globals.css';

export const metadata = {
  title: 'FormSAPA · Pelaporan Toko',
  description: 'Portal demo pelaporan operasional toko.',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="id"><body>{children}</body></html>;
}
