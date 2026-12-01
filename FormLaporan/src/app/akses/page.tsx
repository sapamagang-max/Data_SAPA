import Link from 'next/link';
import { SignInForm } from '../../lib/access';

export const metadata = { title: 'Akses ruang kerja toko · FormSAPA' };

export default function AccessPage() {
  return (
    <main>
      <section>
        <h1>Akses ruang kerja toko</h1>
        <SignInForm />
        <Link className="entry-link" href="/">Kembali ke beranda</Link>
      </section>
    </main>
  );
}
