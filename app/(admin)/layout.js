import Sidebar from '@/components/admin/SideBar';
import TopNav from '@/components/admin/TopNav';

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
    </div>
  );
}
