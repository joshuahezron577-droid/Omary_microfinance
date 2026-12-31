export default function HelpLayout({ children }) {
  return (
    <div className="min-h-screen bg-[#0c0f0e] text-white flex flex-col">
      <main className="flex-1 p-4 sm:p-8 lg:p-12">
        {children}
      </main>
      <footer className="border-t border-neutral-800 py-6 text-center">
        <p className="text-sm font-bold text-neutral-300">
          &copy; {new Date().getFullYear()} Omar Microfinance. All rights reserved.
        </p>
      </footer>
    </div>
  );
}
