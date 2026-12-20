import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
export default function Navbar() {
  return (
    <Link className="wordmark" to="/" aria-label="PriceFlow home">
      <svg width="38" height="32" viewBox="0 0 38 32" fill="currentColor" aria-hidden="true">
        <path d="M0 21 12 1h7L7 21zm9 8L26 1h8L17 29zm11 0 8-13h8l-8 13z" />
      </svg>
      PriceFlow
      <ArrowUpRight className="brand-hover" size={16} />
    </Link>
  );
}
