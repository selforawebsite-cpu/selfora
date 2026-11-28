import Link from "next/link";
export default function NotFound() {
  return <section className="page"><h1>Page not found</h1><p>This page may have moved or the link may be outdated.</p><Link className="button" href="/">Return home</Link></section>;
}