import "./globals.css";

export const metadata = {
  title: 'Omar Microfinance Admin',
  description: 'Internal office administration dashboard',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="min-h-screen">
  {/* Header/nav */} 
        {children}
        
{/* Footer */}
{/* Third party scripts */}

      </body>
    </html>
  );
}