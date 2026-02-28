import Link from "next/link";

export default function Home() {
  return (
    <div className="min-h-[calc(100vh-56px)] flex items-center justify-center px-4">
      <main className="bg-white rounded-lg shadow-md p-6 sm:p-8 max-w-lg w-full text-center">
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-4">
          Sample App
        </h1>
        <p className="text-gray-600 mb-6 text-sm sm:text-base">
          A Next.js frontend connected to a .NET Web API backend.
          <br />
          <span className="text-xs text-gray-400">JWT Auth + File Upload + CRUD</span>
        </p>

        {/* Responsive grid: 1 column on mobile, 3 on md+ */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Link
            href="/products"
            className="block bg-blue-600 text-white px-4 py-3 rounded-md font-medium hover:bg-blue-700 transition-colors text-sm"
          >
            Products
          </Link>
          <Link
            href="/upload"
            className="block bg-green-600 text-white px-4 py-3 rounded-md font-medium hover:bg-green-700 transition-colors text-sm"
          >
            File Upload
          </Link>
          <Link
            href="/login"
            className="block bg-gray-800 text-white px-4 py-3 rounded-md font-medium hover:bg-gray-900 transition-colors text-sm"
          >
            Login
          </Link>
        </div>
      </main>
    </div>
  );
}
