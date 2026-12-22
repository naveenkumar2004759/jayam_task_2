import './globals.css';
import { StoreProvider } from '../context/StoreContext';
import AosProvider from '../components/AosProvider';
import OtpLoginModal from '../components/OtpLoginModal';
import SideCartDrawer from '../components/SideCartDrawer';

export const metadata = {
  title: 'ROUND — Modern E-Commerce Store',
  description: 'MERN Full Stack E-Commerce Platform with Customer, User, and Admin Portals',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="antialiased">
        <StoreProvider>
          <AosProvider>
            {children}
            <OtpLoginModal />
            <SideCartDrawer />
          </AosProvider>
        </StoreProvider>
      </body>
    </html>
  );
}
