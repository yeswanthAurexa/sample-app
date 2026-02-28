"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect } from "react";

/**
 * Responsive Navbar — collapses into a hamburger menu on mobile.
 * 
 * Responsive Design with Tailwind:
 * - `md:hidden`   = show only on mobile (< 768px)
 * - `hidden md:flex` = hide on mobile, show on desktop
 * - `sm:`, `md:`, `lg:`, `xl:` = responsive breakpoints
 * 
 * Bootstrap equivalent:
 *   Tailwind `md:flex`       ≈ Bootstrap `d-md-flex`
 *   Tailwind `hidden`        ≈ Bootstrap `d-none`
 *   Tailwind `w-full md:w-auto` ≈ Bootstrap `w-100 w-md-auto`
 */
export default function Navbar() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const [username, setUsername] = useState("");

  // Check login status on mount and when localStorage changes
  useEffect(() => {
    const checkAuth = () => {
      const token = localStorage.getItem("jwt_token");
      const user = localStorage.getItem("jwt_username");
      setLoggedIn(!!token);
      setUsername(user || "");
    };

    checkAuth();
    // Listen for custom auth events (fired after login/logout)
    window.addEventListener("auth-change", checkAuth);
    return () => window.removeEventListener("auth-change", checkAuth);
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("jwt_token");
    localStorage.removeItem("jwt_username");
    localStorage.removeItem("jwt_expires");
    window.dispatchEvent(new Event("auth-change"));
  };

  const navLinks = [
    { href: "/", label: "Home" },
    { href: "/products", label: "Products" },
    { href: "/upload", label: "File Upload" },
  ];

  return (
    <nav className="bg-white shadow-sm border-b border-gray-200">
      <div className="max-w-6xl mx-auto px-4">
        <div className="flex items-center justify-between h-14">
          {/* Logo / Brand */}
          <Link href="/" className="text-lg font-bold text-blue-600">
            SampleApp
          </Link>

          {/* Desktop Navigation — hidden on mobile, flex on md+ */}
          <div className="hidden md:flex items-center gap-1">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                  pathname === link.href
                    ? "bg-blue-50 text-blue-700"
                    : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
                }`}
              >
                {link.label}
              </Link>
            ))}
          </div>

          {/* Auth Section — Desktop */}
          <div className="hidden md:flex items-center gap-2">
            {loggedIn ? (
              <>
                <span className="text-sm text-gray-600">Hi, {username}</span>
                <button
                  onClick={handleLogout}
                  className="px-3 py-1.5 text-sm border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
                >
                  Logout
                </button>
              </>
            ) : (
              <Link
                href="/login"
                className="px-4 py-1.5 text-sm bg-blue-600 text-white rounded-md font-medium hover:bg-blue-700"
              >
                Login
              </Link>
            )}
          </div>

          {/* Hamburger Menu Button — visible only on mobile */}
          <button
            onClick={() => setMenuOpen(!menuOpen)}
            className="md:hidden p-2 rounded-md text-gray-600 hover:bg-gray-100"
            aria-label="Toggle menu"
          >
            {/* Hamburger icon (3 lines) / X icon */}
            {menuOpen ? (
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            ) : (
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            )}
          </button>
        </div>

        {/* Mobile Menu — slides down when hamburger is clicked */}
        {menuOpen && (
          <div className="md:hidden pb-4 border-t border-gray-100 mt-2 pt-2">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className={`block px-3 py-2 rounded-md text-sm font-medium ${
                  pathname === link.href
                    ? "bg-blue-50 text-blue-700"
                    : "text-gray-600 hover:bg-gray-50"
                }`}
              >
                {link.label}
              </Link>
            ))}
            <div className="mt-2 px-3">
              {loggedIn ? (
                <button
                  onClick={() => { handleLogout(); setMenuOpen(false); }}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
                >
                  Logout ({username})
                </button>
              ) : (
                <Link
                  href="/login"
                  onClick={() => setMenuOpen(false)}
                  className="block w-full text-center px-4 py-2 text-sm bg-blue-600 text-white rounded-md font-medium hover:bg-blue-700"
                >
                  Login
                </Link>
              )}
            </div>
          </div>
        )}
      </div>
    </nav>
  );
}
