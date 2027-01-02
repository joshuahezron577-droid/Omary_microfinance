import Sidebar from '@/components/admin/SideBar';
import TopNav from '@/components/admin/TopNav';
import { FaWhatsapp } from 'react-icons/fa';

export default function AdminLayout({ children }) {
  return (
    <div className="flex min-h-screen bg-[#0c0f0e] text-white">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopNav />
        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
        <footer className="border-t border-neutral-800 py-6 text-center">
          <p className="text-sm font-bold text-neutral-300">
            &copy; {new Date().getFullYear()} Omar Microfinance. All rights reserved.
          </p>
        </footer>
      </div>

      {/* Floating WhatsApp button */}
      <a
        href="https://wa.me/255773753292"
        target="_blank"
        rel="noopener noreferrer"
        className="fixed bottom-6 right-6 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] shadow-lg shadow-[#25D366]/30 transition-all duration-300 hover:scale-110 hover:shadow-[#25D366]/50 hover:bg-[#20bd5a]"
        aria-label="Chat on WhatsApp"
      >
        <FaWhatsapp size={28} className="text-white" />
      </a>
    </div>
  );
}
